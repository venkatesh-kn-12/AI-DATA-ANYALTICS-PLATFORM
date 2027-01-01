# AI Data Analytics Platform

**From raw data to interpretable analysis.**

A full-stack academic prototype for exploring tabular datasets, cleaning data, generating statistics and visualizations, and experimenting with machine learning.

Built with **React · FastAPI · pandas · scikit-learn · SQLite**.

> Local academic demonstration with account authentication and isolated datasets/models. Use synthetic data and keep it on localhost. This is not a production security certification or a validated ML product.

## What you can do

| Workflow | Capability |
| --- | --- |
| Upload | CSV, Excel and JSON previews |
| Clean | Missing value handling, duplicate removal, IQR clipping and type detection |
| Explore | Summary statistics, correlations and suggested charts |
| Export | Generate PDF analytics reports |
| Experiment | Train/validation/holdout separation, regression, classification, silhouette-based K-means and exploratory forecasting |
| Query | Deterministic local row counts, missing values and numeric aggregates |
| Access | JWT login, role checks, account-scoped files/models and encrypted optional provider credentials |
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
    API --> ML[Raw dataset → CV pipeline → holdout]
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
python -c "import secrets; print(secrets.token_hex(32))"
# Copy .env.example to .env; paste generated value as SECRET_KEY.
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**Frontend** (terminal 2, from repository root)

```bash
cd frontend
npm ci
npm run dev
```

Open [the dashboard](http://localhost:5173) and [API docs](http://127.0.0.1:8000/docs). Register a Regular or Student account and sign in. The local demo uses SQLite and needs no paid provider. Optional encrypted provider configuration is documented in [backend/.env.example](backend/.env.example); leave provider keys unset for a fully local demo. For an older guest-demo checkout, use a fresh local database path and retain the old database separately; legacy guest access and plaintext provider credentials are deliberately not used.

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

- JWT sessions expire after 60 minutes by default, role checks run server-side, and test fixtures confirm cross-account file and model isolation. No arbitrary expression evaluation is used for dataset queries.
- ML training starts from raw uploaded observations rather than globally imputed/clipped data. Every validation fold fits preprocessing independently; only the selected model is evaluated on the held-out set. Candidate scores and test scores are labeled separately. Small synthetic experiments are not evidence of real-world accuracy.
- The student readiness score is a rule-based heuristic, not a probability or hiring decision.
- For public deployment, add HTTPS, shared rate limiting and resource controls, managed secrets, persistent storage controls and an independent security review. See [technical reference](docs/architecture.md) for the remaining limitations.

## Local verification

Run the isolated backend test suite in a fresh Python process:

```bash
cd backend
python -m unittest discover -s tests -p test_platform.py -v
```

**January 1, 2027:** 13 backend tests passed (including authentication, authorization, cross-user isolation, key encryption, throttling, safe query handling, CSV-to-PDF, ML preprocessing and holdout integrity). Frontend production build succeeded; lint completes with warnings. Provider requests and browser interactions were not verified against live services. No hosted deployment or performance claim is made.
