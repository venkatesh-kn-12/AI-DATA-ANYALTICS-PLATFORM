# Technical architecture

## Layers

- **Frontend**: [React routes](../frontend/src/App.jsx), Recharts and Tailwind CSS.
- **API**: [FastAPI entry point](../backend/app/main.py) and [routers](../backend/app/routers/).
- **Persistence**: [SQLAlchemy models](../backend/app/models.py), SQLite and locally stored uploads, report files and trained model artifacts.
- **Analytics**: [cleaning](../backend/app/services/cleaning.py), [statistics](../backend/app/services/analysis.py), [visualization](../backend/app/services/visualization.py), and [PDF reporting](../backend/app/services/report.py).
- **Experiments**: [ML service](../backend/app/services/ml.py), [document processing](../backend/app/services/document.py), and [student tools](../backend/app/services/student.py).

## Data workflow

The upload API records file metadata and a local path. Cleaning writes a separate cleaned file, allowing downstream statistics and chart generation to use the cleaned dataset. The ML service trains models and writes generated joblib packages to the runtime models directory. The frontend fetches results and renders tables and charts.

| Method | Purpose |
| --- | --- |
| Classification | Compare logistic regression, tree ensembles and optional XGBoost on categorical targets |
| Regression | Compare linear regression and ensembles on continuous targets |
| Clustering | K-means experiments using scaled features |
| Forecast | Monthly aggregates and a fitted linear trend |
| Student mode | Resume keyword matching and a rule-based student score |

## Interface boundaries

Current UI routes: dashboard, upload, cleaning, analysis, AutoML, document analytics and student mode. Additional UI components and API routes exist but are not all connected through navigation. The API documentation is available through FastAPI at `/docs` when running locally.

## Current engineering limitations

- **Access control:** this revision is a local guest demo, not a secure multi-user application. Restore enforced identity, ownership, safe credential handling and restrictive origins before exposing it to other users.
- **AI execution:** the optional dataframe question pipeline constructs and evaluates expressions. A filtering approach is not a security sandbox; replace this with a constrained query mechanism before deployment.
- **Evaluation:** fit data-dependent transformations only on training data, keep model selection separate from final evaluation, report sample sizes and the measured metrics, and use a justified clustering criterion. A previous small-sample score adjustment has been removed; the comparison scores are still exploratory, not independently validated.
- **Telemetry:** the dashboard uses local system and database metrics, with a fallback simulated CPU value. It is not production monitoring.
- **Reproducibility:** use a disposable virtual environment and local data paths. Frontend dependencies are locked; Python dependency locking and automated verification are follow-up work.
- **Testing:** run the local smoke tests in a fresh Python process using temporary paths. From `backend/`, run `python -m unittest discover -s tests -p test_platform.py` after installing dependencies. The test fixture creates an isolated SQLite database and temporary model paths. No provider credentials or real data should be present. Do not treat the exploratory AutoML test as performance validation. The regression test checks that an actually perfect score on a controlled synthetic fixture is not altered.

This is an academic prototype. The next technical milestone is a reproducible, tested, safe local-demo path rather than additional features.
