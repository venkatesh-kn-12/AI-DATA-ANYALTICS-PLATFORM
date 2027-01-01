import os
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from uuid import uuid4
from datetime import timedelta
from cryptography.fernet import Fernet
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
            'ALLOW_SHARED_PROVIDER_KEYS': 'false',
            'PROVIDER_ENCRYPTION_KEY': Fernet.generate_key().decode(),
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

    def account(self, client=None, role="Regular"):
        client = client or self.client
        email = f"{uuid4().hex}@example.com"
        password = "temporary-test-password"
        reg = client.post("/api/v1/auth/register", json={"email":email,"password":password,"role":role})
        self.assertEqual(reg.status_code,200,reg.text)
        login = client.post("/api/v1/auth/login",data={"username":email,"password":password})
        self.assertEqual(login.status_code,200,login.text)
        client.headers["Authorization"] = "Bearer " + login.json()["access_token"]
        return reg.json()["id"]

    def upload(self, client=None):
        client = client or self.client
        with open(self.test_csv_path,"rb") as f:
            result = client.post("/api/v1/data/upload",files={"file":("demo.csv",f,"text/csv")})
        self.assertEqual(result.status_code,200,result.text)
        return result.json()["id"]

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
        self.account()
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

    def test_auth_and_role_enforcement(self):
        from app.auth import create_access_token
        self.assertEqual(self.client.get("/api/v1/data/files").status_code,401)
        self.assertEqual(self.client.get("/api/v1/data/files",headers={"Authorization":"Bearer guest_token"}).status_code,401)
        result = self.client.post("/api/v1/auth/register",json={"email":"admin-test@example.com","password":"test-password-123","role":"Admin"})
        self.assertEqual(result.status_code,400)
        user_id = self.account()
        self.assertEqual(self.client.get("/api/v1/auth/profile").json()["role"],"Regular")
        self.assertEqual(self.client.post("/api/v1/ml/student/placement",data={"gpa":8,"projects":2,"internships":1,"backlogs":0,"aptitude":70,"communication":70}).status_code,403)
        expired = create_access_token({"sub":str(user_id)},timedelta(seconds=-1))
        self.assertEqual(self.client.get("/api/v1/auth/profile",headers={"Authorization":"Bearer "+expired}).status_code,401)
        preflight = self.client.options("/api/v1/data/files",headers={"Origin":"https://unapproved.example","Access-Control-Request-Method":"GET"})
        self.assertNotIn("access-control-allow-origin",preflight.headers)

    def test_auth_rate_limit_and_validation_redaction(self):
        from collections import OrderedDict
        # Simulated requests in the local test process only.
        bad_secret = "test-only-redaction-marker"
        invalid = self.client.post("/api/v1/auth/register",json={"email":"invalid","password":bad_secret,"role":"Regular"})
        self.assertEqual(invalid.status_code,422)
        self.assertNotIn(bad_secret,invalid.text)
        with patch("app.routers.auth._attempts", OrderedDict()):
            for _ in range(30):
                login = self.client.post("/api/v1/auth/login",data={"username":"no-such-user@example.com","password":"not-a-real-password"})
                self.assertEqual(login.status_code,401)
            self.assertEqual(self.client.post("/api/v1/auth/login",data={"username":"no-such-user@example.com","password":"not-a-real-password"}).status_code,429)

    def test_cross_user_file_model_isolation(self):
        self.account()
        file_id = self.upload()
        training = self.client.post("/api/v1/ml/train",json={"file_id":file_id,"task_type":"regression","target_column":"Salary","features":["Age"],"model_name":"linear_regression"})
        self.assertEqual(training.status_code,200,training.text)
        model_id = training.json()["model_id"]
        options = {"file_id":file_id,"model_id":model_id,"input_data":{"Age":35}}
        self.assertEqual(self.client.post("/api/v1/ml/predict",json=options).status_code,200)
        other = TestClient(self.app)
        self.addCleanup(other.close)
        self.account(other)
        other_file = self.upload(other)
        self.assertEqual(other.get(f"/api/v1/data/files/{file_id}").status_code,404)
        self.assertEqual(other.delete(f"/api/v1/data/files/{file_id}").status_code,404)
        self.assertEqual(other.post("/api/v1/ml/train",json={"file_id":file_id,"task_type":"regression","target_column":"Salary","features":["Age"]}).status_code,404)
        self.assertEqual(other.post("/api/v1/ml/predict",json={**options,"file_id":other_file}).status_code,400)
        self.assertEqual(other.post("/api/v1/ml/explain-model",json={"model_id":model_id}).status_code,404)
        self.assertEqual(self.client.post("/api/v1/ml/predict",json={**options,"model_id":"../invalid"}).status_code,400)
        self.assertEqual(self.client.get("/api/v1/auth/workspace-stats").json()["total_files"],1)
        self.assertEqual(other.get("/api/v1/auth/workspace-stats").json()["total_files"],1)

    def test_encrypted_provider_configuration(self):
        from app.database import SessionLocal
        from app.models import SystemSetting
        from app.routers.auth import get_user_api_keys
        uid = self.account()
        fake = "test-only-placeholder-not-a-real-key"
        response = self.client.post("/api/v1/auth/settings",json={"key":"gemini_api_key","value":fake})
        self.assertEqual(response.status_code,200,response.text)
        self.assertNotIn(fake,response.text)
        self.assertNotIn(fake,self.client.get("/api/v1/auth/settings").text)
        self.assertNotIn(fake,self.client.get("/api/v1/auth/keys-status").text)
        with SessionLocal() as db:
            stored = db.query(SystemSetting).filter_by(user_id=uid,key="gemini_api_key").one()
            self.assertTrue(stored.value.startswith("fernet:"))
            self.assertNotIn(fake,stored.value)
            self.assertEqual(get_user_api_keys(db,uid)["gemini_api_key"],fake)
        response = self.client.post("/api/v1/auth/settings",json={"key":"aimlapi_base_url","value":"https://unapproved.example"})
        self.assertEqual(response.status_code,400)
        self.assertEqual(self.client.post("/api/v1/auth/settings",json={"key":"gemini_api_key","value":""}).status_code,200)
        self.assertFalse(self.client.get("/api/v1/auth/keys-status").json()["gemini_active"])

    def test_query_is_local_even_with_provider_key(self):
        from app.services.chat import execute_chat_query
        fake = {"gemini_api_key":"not-a-real-key"}
        with patch("httpx.post") as post:
            result = execute_chat_query(self.test_csv_path,"csv","average Salary",fake)
            self.assertTrue(result["success"])
            self.assertAlmostEqual(result["result"],pd.read_csv(self.test_csv_path)["Salary"].mean())
            self.assertFalse(execute_chat_query(self.test_csv_path,"csv","run arbitrary Python",fake)["success"])
            post.assert_not_called()

    def test_upload_validation(self):
        self.account()
        from app.config import settings
        with patch.object(settings,"MAX_UPLOAD_BYTES",4):
            response = self.client.post("/api/v1/data/upload",files={"file":("data.csv",b"12345","text/csv")})
            self.assertEqual(response.status_code,413)
        self.assertEqual(self.client.post("/api/v1/data/upload",files={"file":("data.joblib",b"unsafe","application/octet-stream")}).status_code,400)

    def test_training_preprocessor_does_not_see_holdout(self):
        import joblib
        from sklearn.model_selection import train_test_split
        data = pd.DataFrame({"x":np.arange(40,dtype=float),"target":np.arange(40,dtype=float)*3})
        train, holdout = train_test_split(data, test_size=.2,random_state=42)
        data.loc[holdout.index,"x"] += 10000
        data.to_csv(self.test_csv_path,index=False)
        result = self.ml.train_automl(self.test_csv_path,"csv","target","regression",["x"],selected_model="linear_regression")
        self.assertTrue(result["success"],result)
        pack=joblib.load(self.ml.model_path(result["model_id"]))
        scaler=pack["model"].named_steps["preprocess"].named_transformers_["num"].named_steps["scale"]
        self.assertAlmostEqual(float(scaler.mean_[0]),float(train["x"].mean()))
        self.assertEqual(result["evaluation"]["holdout_rows"],8)
        self.assertEqual(result["evaluation"]["training_rows"],32)
        self.assertNotEqual(result["metrics"][0]["mae"],result["holdout_metrics"]["mae"])
        self.assertFalse(self.ml.train_automl(self.test_csv_path,"csv","target","regression",["target"])["success"])

    def test_classification_and_clustering(self):
        data=pd.DataFrame({"x":np.arange(60),"cat":["a","b","c"]*20,"label":["low"]*30+["high"]*30})
        data.to_csv(self.test_csv_path,index=False)
        result=self.ml.train_automl(self.test_csv_path,"csv","label","classification",["x","cat"],selected_model="logistic_regression")
        self.assertTrue(result["success"],result)
        self.assertIn("f1_score",result["holdout_metrics"])
        prediction=self.ml.run_predictions(result["model_id"],{"x":40,"cat":"unseen"})
        self.assertTrue(prediction["success"],prediction)
        cluster=self.ml.train_automl(self.test_csv_path,"csv","","clustering",["x"])
        self.assertTrue(cluster["success"],cluster)
        self.assertEqual(cluster["best_model"],max(cluster["metrics"],key=lambda m:m["silhouette"])["model_name"])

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
