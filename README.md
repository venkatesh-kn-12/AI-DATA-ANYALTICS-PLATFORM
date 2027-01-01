# AI Data Analytics Platform

**From raw datasets to interpretable analysis** · Full-stack Python + React prototype

An interactive analytics workspace for exploring uploaded files, cleaning tabular data, generating summaries and charts, and experimenting with machine learning models.

![Sample analytics chart](sample_chart_image.png)

## Product workflow

1. Upload a CSV, Excel or JSON dataset and preview its contents.
2. Inspect missing values, duplicates and column types; apply data-cleaning options.
3. Explore statistics, correlations and suggested charts.
4. Experiment with classification, regression, clustering or forecasting; export a report.
5. Explore document and image analysis and optional AI assistance.

## Architecture

```mermaid
flowchart LR
  A[React dashboard] --> B[FastAPI REST endpoints]
  B --> C[Parsing and cleaning]
  C --> D[Statistics and visualizations]
  C --> E[Scikit learn models]
  B --> F[(SQLite via SQLAlchemy)]
  D --> G[Report export]
  E --> G
```

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, Recharts, Tailwind CSS |
| API and persistence | FastAPI, SQLAlchemy, SQLite |
| Data and ML | pandas, NumPy, scikit-learn, XGBoost |
| Documents and reports | pypdf, Pillow, ReportLab |

## Run locally

Use a Python virtual environment and a supported Node.js version. Clone the repository first:

```bash
git clone https://github.com/venkatesh-kn-12/AI-DATA-ANYALTICS-PLATFORM.git
cd AI-DATA-ANYALTICS-PLATFORM
```

**Backend** (terminal 1):

```bash
cd backend
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
python -m pip install -r requirements.txt httpx email-validator
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

**Frontend** (terminal 2, from the repo root):

```bash
cd frontend
npm install
npm run dev
```

Open the Vite address (usually http://localhost:5173); FastAPI's interactive API documentation is at http://127.0.0.1:8000/docs. Configure your own API credentials only for optional provider features. Use non-sensitive sample files.

## Demo and source guide

- [Sample student dataset](sample_student_data.csv)
- [Backend analytics services](backend/app/services/)
- [Frontend pages](frontend/src/pages/)
- [Walkthrough guide](WALKTHROUGH_GUIDE.md)
- [Project details](PROJECT_DETAILS.md)

## Current scope

This is an academic analytics prototype, not a validated decision system. Report predictions as exploratory results with their evaluation setup and sample sizes; the experimental AutoML evaluation needs further holdout and leakage checks before production claims. The repository includes development tests, but no current test pass rate is asserted here.
