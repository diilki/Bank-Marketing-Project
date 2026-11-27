import logging
import math
import os
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from sklearn.preprocessing import OneHotEncoder
from werkzeug.exceptions import HTTPException
from werkzeug.security import generate_password_hash

from admin import (
    admin_blueprint,
    initialize_database,
    require_admin,
    save_prediction,
)

BACKEND_DIR = Path(__file__).resolve().parent
ARTIFACT_DIR = BACKEND_DIR / "model_artifacts"
ENGINEERED_FEATURE = "previously_contacted"

load_dotenv(BACKEND_DIR / ".env")
SECRET_KEY = os.environ.get("FLASK_SECRET_KEY", "")
ADMIN_USERNAME = os.environ.get("ADMIN_USERNAME", "")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "")
if (
    len(SECRET_KEY) < 32
    or SECRET_KEY.startswith("replace_")
    or not ADMIN_USERNAME
    or len(ADMIN_PASSWORD) < 12
    or ADMIN_PASSWORD.startswith("replace_")
):
    raise RuntimeError(
        "Admin login is not configured. Copy backend\\.env.example to backend\\.env "
        "and set a secret key, admin username, and password of at least 12 characters."
    )

model = joblib.load(ARTIFACT_DIR / "bank_marketing_model.pkl")
preprocessor = joblib.load(ARTIFACT_DIR / "bank_marketing_preprocessor.pkl")

FEATURE_COLUMNS = tuple(preprocessor.feature_names_in_)
if ENGINEERED_FEATURE not in FEATURE_COLUMNS or "pdays" not in FEATURE_COLUMNS:
    raise RuntimeError("The fitted preprocessor does not contain the expected engineered features.")

CATEGORICAL_COLUMNS = set()
for _, transformer, columns in preprocessor.transformers_:
    if hasattr(transformer, "named_steps") and any(
        isinstance(step, OneHotEncoder) for step in transformer.named_steps.values()
    ):
        CATEGORICAL_COLUMNS.update(columns)

INPUT_FIELDS = tuple(
    column for column in FEATURE_COLUMNS if column != ENGINEERED_FEATURE
)
INTEGER_FIELDS = {"age", "day", "pdays", "previous"}
CLASS_LABELS = {0: "No", 1: "Yes"}

if set(model.classes_) != set(CLASS_LABELS):
    raise RuntimeError("The saved model classes do not match the confirmed target-label mapping.")

app = Flask(__name__)
database_path = Path(
    os.environ.get(
        "BANKWISE_DATABASE_PATH",
        str(BACKEND_DIR / "data" / "predictions.sqlite3"),
    )
)
if not database_path.is_absolute():
    database_path = BACKEND_DIR / database_path

app.config.update(
    SECRET_KEY=SECRET_KEY,
    ADMIN_USERNAME=ADMIN_USERNAME,
    ADMIN_PASSWORD_HASH=generate_password_hash(ADMIN_PASSWORD),
    DATABASE_PATH=str(database_path),
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.environ.get(
        "SESSION_COOKIE_SECURE", "false"
    ).lower()
    == "true",
    PERMANENT_SESSION_LIFETIME=3600,
)

CORS(
    app,
    resources={
        r"/predict": {
            "origins": [
                "http://localhost:5173",
                "http://127.0.0.1:5173",
            ],
            "supports_credentials": True,
        },
        r"/health": {
            "origins": [
                "http://localhost:5173",
                "http://127.0.0.1:5173",
            ]
        },
        r"/admin/.*": {
            "origins": [
                "http://localhost:5173",
                "http://127.0.0.1:5173",
            ],
            "supports_credentials": True,
        },
    },
)
initialize_database(app.config["DATABASE_PATH"])
app.register_blueprint(admin_blueprint)


def validate_payload(payload):
    """Return field-specific validation errors for one customer record."""
    errors = {}
    missing_fields = [field for field in INPUT_FIELDS if field not in payload]
    unexpected_fields = [field for field in payload if field not in INPUT_FIELDS]

    if missing_fields:
        errors["missing_fields"] = missing_fields
    if unexpected_fields:
        errors["unexpected_fields"] = unexpected_fields
    if errors:
        return errors

    for field in INPUT_FIELDS:
        value = payload[field]
        if field in CATEGORICAL_COLUMNS:
            if not isinstance(value, str) or not value.strip():
                errors[field] = "Must be a non-empty string."
            continue

        if isinstance(value, bool) or not isinstance(value, (int, float)):
            errors[field] = "Must be a number."
            continue
        try:
            is_finite = math.isfinite(value)
        except OverflowError:
            is_finite = False
        if not is_finite:
            errors[field] = "Must be a finite number."
            continue
        if field in INTEGER_FIELDS and not isinstance(value, int):
            errors[field] = "Must be a whole number."
            continue
        if field == "age" and value <= 0:
            errors[field] = "Must be greater than zero."
        elif field == "day" and not 1 <= value <= 31:
            errors[field] = "Must be between 1 and 31."
        elif field == "previous" and value < 0:
            errors[field] = "Must not be negative."

    return errors


def build_model_input(payload):
    """Apply the training-time feature engineering in fitted column order."""
    row = dict(payload)
    row[ENGINEERED_FEATURE] = int(payload["pdays"] != 999)
    if payload["pdays"] == 999:
        row["pdays"] = np.nan
    return pd.DataFrame([row], columns=FEATURE_COLUMNS)


@app.get("/health")
def health():
    return jsonify(status="ok", model_loaded=True)


@app.post("/predict")
@require_admin
def predict():
    if not request.is_json:
        return jsonify(error="Request body must be a JSON object."), 400

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify(error="Request body must be a valid JSON object."), 400

    errors = validate_payload(payload)
    if errors:
        return jsonify(error="Input validation failed.", details=errors), 400

    try:
        model_input = build_model_input(payload)
        transformed_input = preprocessor.transform(model_input)
        predicted_class = int(model.predict(transformed_input)[0])
        prediction = CLASS_LABELS[predicted_class]
        save_prediction(app.config["DATABASE_PATH"], payload, prediction)
    except Exception:
        app.logger.exception("Prediction failed.")
        return jsonify(error="Prediction could not be completed. Please try again."), 500

    if prediction == "Yes":
        explanation = (
            "The model estimates that this customer is more likely to subscribe "
            "to a term deposit based on the information provided. This is a "
            "decision-support prediction, not a guarantee."
        )
    else:
        explanation = (
            "The model estimates that this customer is less likely to subscribe "
            "to a term deposit based on the information provided. This is a "
            "decision-support prediction, not a guarantee."
        )

    return jsonify(prediction=prediction, explanation=explanation)


@app.errorhandler(HTTPException)
def handle_http_exception(error):
    return jsonify(error="The requested endpoint or method is not supported."), error.code


@app.errorhandler(Exception)
def handle_unexpected_exception(error):
    app.logger.exception("Unhandled API error.")
    return jsonify(error="An unexpected server error occurred."), 500


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    app.run(
        host="127.0.0.1",
        port=int(os.environ.get("PORT", "5000")),
        debug=False,
    )
