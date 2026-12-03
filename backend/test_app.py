#!/usr/bin/env python3
"""
Backend Unit and Integration Test Suite
Validates Flask endpoints, Spark model prediction, input validation, and analytics.
"""

import unittest
import json
from app import app

class BackendApiTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        app.config["TESTING"] = True
        cls.client = app.test_client()

    def test_01_health_endpoint(self):
        resp = self.client.get("/health")
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertEqual(data["status"], "ok")
        self.assertTrue(data["model_loaded"])
        self.assertIn("services", data)
        print("PASS: /health endpoint passed")

    def test_02_predict_valid_patient(self):
        patient = {
            "Age": 25,
            "SystolicBP": 120,
            "DiastolicBP": 80,
            "BS": 7.0,
            "BodyTemp": 98.6,
            "HeartRate": 78
        }
        resp = self.client.post("/predict", json=patient)
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertIn("predicted_category", data)
        self.assertIn("probabilities", data)
        self.assertIn("disclaimer", data)
        self.assertIn(data["predicted_category"], ["low risk", "mid risk", "high risk"])
        print(f"PASS: /predict valid patient -> {data['predicted_category']} (probs: {data['probabilities']})")

    def test_03_predict_missing_feature(self):
        invalid_patient = {
            "Age": 25,
            "SystolicBP": 120
        }
        resp = self.client.post("/predict", json=invalid_patient)
        self.assertEqual(resp.status_code, 400)
        data = resp.get_json()
        self.assertIn("error", data)
        print(f"PASS: /predict rejected missing features -> {data['error']}")

    def test_04_predict_out_of_range(self):
        invalid_patient = {
            "Age": 150,  # Invalid
            "SystolicBP": 120,
            "DiastolicBP": 80,
            "BS": 7.0,
            "BodyTemp": 98.6,
            "HeartRate": 78
        }
        resp = self.client.post("/predict", json=invalid_patient)
        self.assertEqual(resp.status_code, 400)
        data = resp.get_json()
        self.assertIn("error", data)
        print(f"PASS: /predict rejected out-of-range Age -> {data['error']}")

    def test_05_analytics_endpoint(self):
        resp = self.client.get("/analytics")
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertEqual(data["total_records"], 1014)
        self.assertEqual(len(data["risk_distribution"]), 3)
        self.assertEqual(len(data["averages_by_risk"]), 3)
        self.assertEqual(len(data["age_groups"]), 3)
        self.assertEqual(len(data["feature_statistics"]), 6)
        print("PASS: /analytics endpoint passed with all 1014 dataset statistics")

    def test_06_benchmarks_endpoint(self):
        resp = self.client.get("/benchmarks")
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertIn("engines", data)
        self.assertEqual(len(data["engines"]), 3)
        for eng in data["engines"]:
            self.assertIn(eng["engine"], ["Apache Spark", "Apache Hive", "Apache Pig"])
            self.assertEqual(eng["status"], "SUCCESS")
        print("PASS: /benchmarks endpoint passed with Spark, Hive, and Pig data")

    def test_07_system_info_endpoint(self):
        resp = self.client.get("/system-info")
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertIn("environment", data)
        self.assertIn("model_metrics", data)
        self.assertAlmostEqual(data["model_metrics"]["test_accuracy"], 0.6786, places=4)
        print("PASS: /system-info endpoint passed")

    def test_08_evaluate_live_endpoint(self):
        patient = {
            "Age": 25,
            "SystolicBP": 110,
            "DiastolicBP": 70,
            "BS": 6.5,
            "BodyTemp": 98.4,
            "HeartRate": 72
        }
        resp = self.client.post("/evaluate-live", json=patient)
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertTrue(data.get("success"))
        self.assertIn("engines", data)
        self.assertEqual(len(data["engines"]), 3)
        self.assertIn("speedup_vs_hive", data)
        self.assertIn("speedup_vs_pig", data)
        print("PASS: /evaluate-live endpoint executed multi-engine live benchmark successfully")

if __name__ == "__main__":
    unittest.main()

