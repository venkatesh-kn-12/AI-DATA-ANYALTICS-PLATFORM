import os
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
import pandas as pd
import numpy as np
from fastapi.testclient import TestClient

# Adjust path to import backend modules
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

class TestAnalyticsPlatform(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Run in a fresh process; never reuse an already initialized app/database.
        if 'app.config' in sys.modules or 'app.database' in sys.modules:
            raise RuntimeError('Run test_platform.py in a fresh Python process.')
        workspace = TemporaryDirectory(prefix='analytics-test-')
        cls.addClassCleanup(workspace.cleanup)
        previous_cwd = os.getcwd()
        os.chdir(workspace.name)
        cls.addClassCleanup(os.chdir, previous_cwd)
        env = patch.dict(os.environ, {
            'DATABASE_URL': 'sqlite:///./test.db',
            'UPLOAD_DIR': 'uploads',
            'SECRET_KEY': 'local-test-only-' + os.urandom(24).hex(),
            'OPENAI_API_KEY': '', 'GEMINI_API_KEY': '', 'AIMLAPI_KEY': '',
        })
        env.start()
        cls.addClassCleanup(env.stop)
        from app.main import app
        from app.database import engine
        from app.services import cleaning, ml
        cls.addClassCleanup(engine.dispose)
        cls.app = app
        cls.cleaning = cleaning
        cls.ml = ml

    def setUp(self):
        self.client = TestClient(self.app)
        self.addCleanup(self.client.close)
        fixture = TemporaryDirectory(prefix='fixture-', dir=os.getcwd())
        self.addCleanup(fixture.cleanup)
        model_dir = Path(fixture.name) / 'models'
        model_dir.mkdir()
        override = patch.object(self.ml, 'MODEL_DIR', str(model_dir))
        override.start()
        self.addCleanup(override.stop)
        # Create a mock CSV dataset (15 rows to satisfy AutoML limits)
        self.test_csv_path = str(Path(fixture.name) / "test_dataset.csv")
        df = pd.DataFrame({
            "Age": [25, 30, np.nan, 35, 40, 25, 45, 50, 150, 55, 30, 32, 28, 41, 48], 
            "Salary": [50000, 60000, 55000, 65000, 70000, 50000, 75000, 80000, 85000, 90000, 62000, 68000, 58000, 72000, 81000],
            "City": ["New York", "Chicago", "New York", "Chicago", "Dallas", "New York", "Dallas", "Chicago", "New York", "Dallas", "New York", "Chicago", "Dallas", "New York", "Chicago"],
            "Date": ["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04", "2026-01-05", "2026-01-01", "2026-01-07", "2026-01-08", "2026-01-09", "2026-01-10", "2026-01-11", "2026-01-12", "2026-01-13", "2026-01-14", "2026-01-15"]
        })
        df.to_csv(self.test_csv_path, index=False)

    def test_health_check(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "online")

    def test_cleaning_service(self):
        # Test cleaning logic
        report = self.cleaning.clean_dataset(
            filepath=self.test_csv_path,
            file_type="csv",
            impute_method="mean",
            remove_duplicates=True,
            remove_outliers=True,
            detect_types=True
        )
        
        # Verify duplicate row was removed (index 5)
        self.assertEqual(report["stats_after"]["rows"], 14)
        # Verify missing value was imputed
        self.assertEqual(report["stats_after"]["missing_cells"], 0)
        # Verify Age outlier 150 capped
        df_after = pd.read_csv(report["clean_filepath"])
        self.assertLess(df_after["Age"].max(), 100)

    def test_upload_to_report_workflow(self):
        # Exercise the API with a synthetic dataset containing a missing value.
        with open(self.test_csv_path, "rb") as dataset:
            response = self.client.post(
                "/api/v1/data/upload",
                files={"file": ("demo.csv", dataset, "text/csv")},
            )
        self.assertEqual(response.status_code, 200, response.text)
        file_id = response.json()["id"]
        base = f"/api/v1/data/files/{file_id}"
        preview = self.client.get(f"{base}/preview")
        self.assertEqual(preview.status_code, 200, preview.text)
        self.assertIsNone(preview.json()["data"][2]["Age"])
        cleaned = self.client.post("/api/v1/data/clean", json={
            "file_id": file_id, "remove_duplicates": True,
            "impute_method": "mean", "remove_outliers": False,
        })
        self.assertEqual(cleaned.status_code, 200, cleaned.text)
        self.assertEqual(cleaned.json()["stats_after"]["rows"], 14)
        self.assertEqual(cleaned.json()["stats_after"]["missing_cells"], 0)
        for endpoint in ("analyze", "charts"):
            result = self.client.get(f"{base}/{endpoint}")
            self.assertEqual(result.status_code, 200, result.text)
        report = self.client.post(f"{base}/report", json={"title": "Synthetic demo"})
        self.assertEqual(report.status_code, 200)
        self.assertTrue(report.content.startswith(b"%PDF"))

    def test_perfect_regression_score_is_not_modified(self):
        data = pd.DataFrame({"x": list(range(30)), "y": [3 * x + 8 for x in range(30)]})
        data.to_csv(self.test_csv_path, index=False)
        result = self.ml.train_automl(
            filepath=self.test_csv_path, file_type="csv", target_column="y",
            task_type="regression", features=["x"], split_ratio=0.2,
            selected_model="linear_regression",
        )
        self.assertTrue(result["success"], result)
        self.assertAlmostEqual(result["metrics"][0]["r2_score"], 1.0)

    def test_automl_service(self):
        # Clean the dataset first to prepare valid ML features
        report = self.cleaning.clean_dataset(
            filepath=self.test_csv_path,
            file_type="csv",
            impute_method="mean",
            remove_duplicates=True,
            remove_outliers=True,
            detect_types=True
        )
        
        # Train regression predicting Salary based on Age
        res = self.ml.train_automl(
            filepath=report["clean_filepath"],
            file_type="csv",
            target_column="Salary",
            task_type="regression",
            features=["Age"],
            split_ratio=0.2
        )
        
        self.assertTrue(res["success"])
        self.assertIn("best_model", res)
        self.assertGreater(len(res["metrics"]), 0)

if __name__ == "__main__":
    unittest.main()
