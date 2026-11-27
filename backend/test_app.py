import math
import os
import tempfile
import unittest
from unittest.mock import patch

TEST_DATABASE_DIR = tempfile.TemporaryDirectory(prefix="bankwise-tests-")
os.environ["FLASK_SECRET_KEY"] = "test-only-secret-key-with-at-least-32-characters"
os.environ["ADMIN_USERNAME"] = "test-admin"
os.environ["ADMIN_PASSWORD"] = "test-only-password-123"
os.environ["BANKWISE_DATABASE_PATH"] = os.path.join(
    TEST_DATABASE_DIR.name, "predictions.sqlite3"
)

from admin import database_connection
import app


SAMPLE_CUSTOMER = {
    "age": 45,
    "job": "technician",
    "marital": "married",
    "education": "tertiary",
    "default": "no",
    "balance": 1200,
    "housing": "yes",
    "loan": "no",
    "contact": "cellular",
    "day": 15,
    "month": "may",
    "pdays": 999,
    "previous": 0,
    "poutcome": "unknown",
}


class PredictionApiTests(unittest.TestCase):
    def setUp(self):
        self.client = app.app.test_client()
        with database_connection(app.app.config["DATABASE_PATH"]) as connection:
            connection.execute("DELETE FROM predictions")

    def login_admin(self):
        return self.client.post(
            "/admin/login",
            json={"username": "test-admin", "password": "test-only-password-123"},
        )

    def test_health_reports_loaded_artifacts(self):
        response = self.client.get("/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"status": "ok", "model_loaded": True})

    def test_prediction_uses_engineered_feature_and_fitted_column_order(self):
        model_input = app.build_model_input(SAMPLE_CUSTOMER)

        self.assertEqual(list(model_input.columns), list(app.FEATURE_COLUMNS))
        self.assertEqual(model_input.loc[0, "previously_contacted"], 0)
        self.assertTrue(math.isnan(model_input.loc[0, "pdays"]))

    def test_prediction_endpoint_uses_saved_artifacts(self):
        self.login_admin()
        response = self.client.post("/predict", json=SAMPLE_CUSTOMER)

        self.assertEqual(response.status_code, 200)
        result = response.get_json()
        self.assertIn(result["prediction"], {"Yes", "No"})
        self.assertTrue(result["explanation"])

    def test_admin_dashboard_requires_login(self):
        response = self.client.get("/admin/dashboard")

        self.assertEqual(response.status_code, 401)

    def test_admin_login_rejects_invalid_password(self):
        response = self.client.post(
            "/admin/login",
            json={"username": "test-admin", "password": "wrong-password"},
        )

        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.get_json()["error"], "Username or password is incorrect.")

    def test_admin_can_view_full_saved_prediction_history(self):
        self.login_admin()
        self.client.post("/predict", json=SAMPLE_CUSTOMER)
        response = self.client.get("/admin/dashboard")

        self.assertEqual(response.status_code, 200)
        dashboard = response.get_json()
        self.assertEqual(dashboard["total_predictions"], 1)
        self.assertEqual(dashboard["no_predictions"], 1)
        self.assertEqual(dashboard["history"][0]["customer_data"], SAMPLE_CUSTOMER)

    def test_admin_logout_removes_access(self):
        self.client.post(
            "/admin/login",
            json={"username": "test-admin", "password": "test-only-password-123"},
        )

        logout = self.client.post("/admin/logout")
        dashboard = self.client.get("/admin/dashboard")

        self.assertEqual(logout.status_code, 200)
        self.assertEqual(dashboard.status_code, 401)

    def test_admin_cors_allows_credentials_for_vite(self):
        response = self.client.options(
            "/admin/login",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            },
        )

        self.assertEqual(
            response.headers["Access-Control-Allow-Origin"],
            "http://localhost:5173",
        )
        self.assertEqual(response.headers["Access-Control-Allow-Credentials"], "true")

    def test_prediction_endpoint_allows_vite_origin(self):
        response = self.client.post(
            "/predict",
            json=SAMPLE_CUSTOMER,
            headers={"Origin": "http://localhost:5173"},
        )

        self.assertEqual(
            response.headers["Access-Control-Allow-Origin"],
            "http://localhost:5173",
        )

    def test_prediction_rejects_missing_fields(self):
        self.login_admin()
        customer = dict(SAMPLE_CUSTOMER)
        del customer["job"]

        response = self.client.post("/predict", json=customer)

        self.assertEqual(response.status_code, 400)
        self.assertIn("job", response.get_json()["details"]["missing_fields"])

    def test_prediction_requires_admin_login(self):
        response = self.client.post("/predict", json=SAMPLE_CUSTOMER)

        self.assertEqual(response.status_code, 401)

    def test_admin_session_endpoint_reports_authenticated_username(self):
        self.login_admin()

        response = self.client.get("/admin/session")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"username": "test-admin"})

    def test_prediction_rejects_invalid_numeric_type(self):
        self.login_admin()
        customer = dict(SAMPLE_CUSTOMER, age="45")

        response = self.client.post("/predict", json=customer)

        self.assertEqual(response.status_code, 400)
        self.assertIn("age", response.get_json()["details"])

    def test_prediction_does_not_accept_excluded_training_fields(self):
        self.login_admin()
        customer = dict(SAMPLE_CUSTOMER, duration=120)

        response = self.client.post("/predict", json=customer)

        self.assertEqual(response.status_code, 400)
        self.assertIn("duration", response.get_json()["details"]["unexpected_fields"])

    def test_prediction_hides_internal_error_details(self):
        self.login_admin()
        with patch.object(app.preprocessor, "transform", side_effect=RuntimeError("private")):
            response = self.client.post("/predict", json=SAMPLE_CUSTOMER)

        self.assertEqual(response.status_code, 500)
        self.assertEqual(
            response.get_json(),
            {"error": "Prediction could not be completed. Please try again."},
        )


if __name__ == "__main__":
    unittest.main()
