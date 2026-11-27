import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from functools import wraps
from hmac import compare_digest
from pathlib import Path

from flask import Blueprint, current_app, jsonify, request, session
from werkzeug.security import check_password_hash


admin_blueprint = Blueprint("admin", __name__, url_prefix="/admin")


@contextmanager
def database_connection(database_path):
    path = Path(database_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path, timeout=10)
    connection.row_factory = sqlite3.Row
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def initialize_database(database_path):
    with database_connection(database_path) as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS predictions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                prediction TEXT NOT NULL CHECK (prediction IN ('Yes', 'No')),
                customer_data TEXT NOT NULL
            )
            """
        )
        connection.execute(
            "CREATE INDEX IF NOT EXISTS idx_predictions_created_at "
            "ON predictions (created_at DESC)"
        )


def save_prediction(database_path, customer_data, prediction):
    created_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with database_connection(database_path) as connection:
        cursor = connection.execute(
            """
            INSERT INTO predictions (created_at, prediction, customer_data)
            VALUES (?, ?, ?)
            """,
            (
                created_at,
                prediction,
                json.dumps(customer_data, allow_nan=False),
            ),
        )
        return cursor.lastrowid


def require_admin(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if not session.get("is_admin"):
            return jsonify(error="Admin login is required."), 401
        return view(*args, **kwargs)

    return wrapped


@admin_blueprint.post("/login")
def login():
    if not request.is_json:
        return jsonify(error="Request body must be a JSON object."), 400

    credentials = request.get_json(silent=True)
    if not isinstance(credentials, dict):
        return jsonify(error="Request body must be a valid JSON object."), 400

    username = credentials.get("username")
    password = credentials.get("password")
    if (
        not isinstance(username, str)
        or not isinstance(password, str)
        or not username
        or not password
        or len(username) > 100
        or len(password) > 256
    ):
        return jsonify(error="Enter a valid username and password."), 400

    username_matches = compare_digest(
        username, current_app.config["ADMIN_USERNAME"]
    )
    password_matches = check_password_hash(
        current_app.config["ADMIN_PASSWORD_HASH"], password
    )
    if not (username_matches and password_matches):
        return jsonify(error="Username or password is incorrect."), 401

    session.clear()
    session["is_admin"] = True
    session["username"] = username
    session.permanent = True
    return jsonify(username=username)


@admin_blueprint.post("/logout")
@require_admin
def logout():
    session.clear()
    return jsonify(status="logged_out")


@admin_blueprint.get("/session")
@require_admin
def admin_session():
    return jsonify(username=session["username"])


@admin_blueprint.get("/dashboard")
@require_admin
def dashboard():
    try:
        limit = int(request.args.get("limit", "15"))
        offset = int(request.args.get("offset", "0"))
    except ValueError:
        return jsonify(error="Pagination values must be whole numbers."), 400

    if not 1 <= limit <= 50 or offset < 0:
        return jsonify(error="Pagination values are outside the allowed range."), 400

    search = request.args.get("search", "").strip()
    if len(search) > 100:
        return jsonify(error="Search must be 100 characters or fewer."), 400

    prediction_filter = request.args.get("prediction", "").strip().lower()
    if prediction_filter not in {"", "yes", "no"}:
        return jsonify(error="Prediction filter must be Yes or No."), 400

    history_conditions = []
    history_params = []
    if search:
        history_conditions.append(
            "instr(lower(created_at || ' ' || prediction || ' ' || customer_data), lower(?)) > 0"
        )
        history_params.append(search)
    if prediction_filter:
        history_conditions.append("lower(prediction) = ?")
        history_params.append(prediction_filter)
    history_where = (
        f"WHERE {' AND '.join(history_conditions)}" if history_conditions else ""
    )

    database_path = current_app.config["DATABASE_PATH"]
    with database_connection(database_path) as connection:
        counts = connection.execute(
            """
            SELECT
                COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN prediction = 'Yes' THEN 1 ELSE 0 END), 0) AS yes_count,
                COALESCE(SUM(CASE WHEN prediction = 'No' THEN 1 ELSE 0 END), 0) AS no_count
            FROM predictions
            """
        ).fetchone()
        history_total = connection.execute(
            f"SELECT COUNT(*) AS total FROM predictions {history_where}",
            history_params,
        ).fetchone()["total"]
        rows = connection.execute(
            f"""
            SELECT id, created_at, prediction, customer_data
            FROM predictions {history_where}
            ORDER BY id DESC
            LIMIT ? OFFSET ?
            """,
            (*history_params, limit, offset),
        ).fetchall()

    history = [
        {
            "id": row["id"],
            "created_at": row["created_at"],
            "prediction": row["prediction"],
            "customer_data": json.loads(row["customer_data"]),
        }
        for row in rows
    ]
    return jsonify(
        total_predictions=counts["total"],
        yes_predictions=counts["yes_count"],
        no_predictions=counts["no_count"],
        history_total=history_total,
        offset=offset,
        limit=limit,
        history=history,
    )
