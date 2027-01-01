# AI Data Analytics Platform

**From raw data to interpretable analysis.**

A full-stack academic prototype for exploring tabular datasets, cleaning data, generating statistics and visualizations, and experimenting with machine learning.

Built with **React · FastAPI · pandas · scikit-learn · SQLite**.

> Local, single-user demonstration only. It currently uses a shared guest session rather than enforced authentication. Use synthetic data and no real credentials; do not deploy publicly in its current state.

## What you can do

| Workflow | Capability |
| --- | --- |
| Upload | CSV, Excel and JSON previews |
| Clean | Missing value handling, duplicate removal, IQR clipping and type detection |
| Explore | Summary statistics, correlations and suggested charts |
| Export | Generate PDF analytics reports |
| Experiment | Regression, classification, K-means and linear trend forecasting |
| Documents | PDF text extraction and summarization; optional provider-backed features |
| Student tools | Resume keyword matching and an illustrative placement score, not a validated predictor |

## Verified demo output

![Synthetic dataset cleaning and chart outputs](docs/assets/demo-results.svg)

Rendered from actual local service results, not a UI screenshot. The synthetic example goes from 25 to 24 rows, two missing cells to zero, and one duplicate to zero.

## Architecture

```mermaid
flowchart LR
    UI[React + Recharts] --> API[FastAPI REST API]
    API --> Clean[Parsing and cleaning]
    Clean --> Stats[Statistics and charts]
    Clean --> ML[Exploratory ML]
    Stats --> PDF[PDF export]
    API --> DB[(SQLite + SQLAlchemy)]
    API --> FS[Local files]
```

## Quick start

Use Python 3.11 or 3.12 and Node.js compatible with the Vite version in the lockfile (Node 22.12+ or 24 LTS recommended). Clone the repository:

```bash
git clone https://github.com/venkatesh-kn-12/AI-DATA-ANYALTICS-PLATFORM.git
cd AI-DATA-ANYALTICS-PLATFORM
```

**Backend** (terminal 1)

```bash
cd backend
python -m venv .venv
```

Activate the environment: Windows PowerShell `.venv\Scripts\Activate.ps1`, or macOS/Linux `source .venv/bin/activate`.

```bash
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**Frontend** (terminal 2, from repository root)

```bash
cd frontend
npm ci
npm run dev
```

Open [the dashboard](http://localhost:5173) and [API docs](http://127.0.0.1:8000/docs). The local demo uses SQLite and does not need any paid provider. Optional environment settings are documented in [backend/.env.example](backend/.env.example); leave provider keys unset.

## Try the demo

Upload [synthetic student records](examples/student-demo.csv), clean missing values and duplicates, explore the charts and export a report. Follow the [walkthrough](docs/demo.md). The [sample chart image](examples/sample-chart.png) is an image-analysis input, not an application screenshot.

## Project structure

```text
backend/
  app/             API routers, schemas, database and analytics services
  tests/           Local development tests
  requirements.txt Python dependencies
frontend/
  src/             React pages, components and styles
  package-lock.json Frontend lockfile
docs/
  academic/        Original academic report and generator (not runtime)
  architecture.md  Technical architecture and current limitations
  demo.md          Reproducible demo instructions
examples/          Synthetic inputs for local exploration
```

## Quality and limitations

- Local guest mode, not a secure multi-user service; real authentication and isolation are future work.
- Experimental ML results are not validated performance claims. Model evaluation needs a leakage-free split and an independent holdout.
- The student placement score is a rule-based heuristic. No real placement outcomes or accuracy claims are made.
- Five isolated backend tests passed on January 1, 2027 (health, cleaning, AutoML smoke, metric integrity and upload-to-PDF workflow). The frontend production build succeeded; lint completed with warnings. No browser screenshot, hosted deployment, or model performance claim is made. See the [technical reference](docs/architecture.md) for details.

