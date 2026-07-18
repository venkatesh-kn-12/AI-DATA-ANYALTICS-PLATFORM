# AI-Powered Data Analytics Platform

An intelligent, production-style, full-stack data analytics platform that allows users to upload raw datasets, PDF documents, and images, automatically generating data cleaning, summary statistics, recommender charts, machine learning forecasting/predictions, document summaries, OCR, and PDF reports.

## Features Checklist

1. **User Authentication:** JWT tokens security, register, login, profile caching, and role-based permissions (Regular, Student, Admin).
2. **Data Upload:** Accepts CSV, Excel, JSON, PDF, and Images. Tracks active files and previews table contents dynamically.
3. **Data Cleaning Console:** side-by-side metrics changes showing missing values imputation, duplicates removal, IQR outlier clipping, and column data type conversions.
4. **Descriptive Analytics:** Generates summary tables (mean, std dev, range), Pearson correlation matrices, and time series trends.
5. **Interactive Charts:** Recommends appropriate plots (line, bar, pie, scatter, heatmaps) based on column profiles.
6. **AI Insight Engine:** Performs rule-based anomaly detection and grows correlations, supporting Gemini & OpenAI vision models if API credentials are saved in settings.
7. **Chat with Data:** Allows natural language dataframe aggregation questions translating queries to Pandas expressions.
8. **AutoML Modeling:** Trains and evaluates scikit-learn models (regression, classification, clustering, Holt-Winters forecasts) and supplies a real-time prediction inputs playground.
9. **Document summaries:** Parses PDF pages, extracts keywords, Q&As, and themes.
10. **Image OCR:** Transcribes image text and displays dominant color signatures.
11. **Student Mode:** GPA performance charting, ATS resume matching, and placement predictions.
12. **Real-time Telemetry:** WebSockets streaming server performance metrics and transaction growth.
13. **Admin Dashboard:** Tracks user rolls, auditable logs, database counts.

---

## Directory Structure

```
python-project/
├── backend/
│   ├── app/
│   │   ├── config.py            # Settings and env vars loading
│   │   ├── database.py          # Database sessions
│   │   ├── models.py            # SQLAlchemy database models
│   │   ├── schemas.py           # Request validation schemas
│   │   ├── auth.py              # Cryptography and login tokens
│   │   ├── services/            # Computing services
│   │   │   ├── cleaning.py      # Missing values and duplicates filter
│   │   │   ├── analysis.py      # Numerical distributions and trends
│   │   │   ├── visualization.py # Smart charts recommendations
│   │   │   ├── insights.py      # AI insight generator
│   │   │   ├── chat.py          # Natural language dataframe compiler
│   │   │   ├── ml.py            # AutoML classification/regression
│   │   │   ├── document.py      # PDF parsing and summarizations
│   │   │   ├── image.py         # OCR image analysis
│   │   │   ├── report.py        # PDF exports
│   │   │   └── student.py       # Placement calculator
│   │   └── routers/             # API Endpoints
│   │       ├── auth.py          # Login and settings routes
│   │       ├── data.py          # Data uploads and summaries routes
│   │       ├── ml.py            # Machine learning operations
│   │       ├── media.py         # Media processing routes
│   │       └── admin.py         # System auditing routes
│   ├── uploads/                 # Temporary files storage directory
│   ├── reports/                 # Saved PDF reports directory
│   ├── requirements.txt         # Backend python package dependencies
│   └── platform.db              # SQLite development database
└── frontend/
    ├── src/
    │   ├── components/          # Shared views components
    │   │   ├── Sidebar.jsx      # Navigation links
    │   │   ├── Navbar.jsx       # Header status indicator
    │   │   └── ProtectedRoute.jsx # Route guarding
    │   ├── pages/               # Functional routes
    │   │   ├── Login.jsx
    │   │   ├── Register.jsx
    │   │   ├── Dashboard.jsx     # Live charts telemetry
    │   │   ├── DataUpload.jsx    # File previews list
    │   │   ├── Cleaning.jsx      # Data cleaning consoling
    │   │   ├── Analysis.jsx      # Distributions grids
    │   │   ├── MachineLearning.jsx # AutoML leaderboards
    │   │   ├── DocAnalytics.jsx  # PDF summarizers
    │   │   ├── ImageAnalytics.jsx # OCR transcribers
    │   │   ├── StudentMode.jsx   # Placement predictors
    │   │   ├── AdminPanel.jsx    # Database auditing
    │   │   └── Settings.jsx      # API key configurations
    │   ├── App.jsx              # Routing configurations
    │   └── index.css            # Styling and animations
```

---

## Database Schemas

### 1. `User` (Table: `users`)
- `id`: Integer (Primary Key)
- `email`: String (Unique, Indexed)
- `hashed_password`: String
- `full_name`: String
- `role`: String (Admin, Student, Regular)
- `created_at`: DateTime

### 2. `UploadedFile` (Table: `uploaded_files`)
- `id`: Integer (Primary Key)
- `filename`: String
- `filepath`: String
- `clean_filepath`: String (Optional)
- `file_type`: String (csv, xlsx, json, pdf, image)
- `metadata_json`: Text (JSON string storing shape, columns, dtypes)
- `owner_id`: ForeignKey to `users.id`
- `created_at`: DateTime

### 3. `Report` (Table: `reports`)
- `id`: Integer (Primary Key)
- `title`: String
- `file_path`: String
- `insights_summary`: Text
- `owner_id`: ForeignKey to `users.id`
- `created_at`: DateTime

---

## Quick-Start Local Setup

### Backend Setup
1. Open a terminal in `backend/`
2. Create virtual environment:
   ```bash
   python -m venv .venv
   ```
3. Activate virtual environment:
   - Windows: `.venv\Scripts\activate`
   - Linux/Mac: `source .venv/bin/activate`
4. Install packages:
   ```bash
   pip install -r requirements.txt
   pip install httpx email-validator
   ```
5. Spin up development server:
   ```bash
   uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
   ```

### Frontend Setup
1. Open a terminal in `frontend/`
2. Install npm packages:
   ```bash
   npm install
   ```
3. Spin up development server:
   ```bash
   npm run dev
   ```
4. Access platform in browser: `http://localhost:5173`

---

## Primary API Endpoints

### Auth Routines
- `POST /api/v1/auth/register`: Signup user
- `POST /api/v1/auth/login`: Login user (OAuth2 password form)
- `GET /api/v1/auth/profile`: Get current logged-in profile
- `POST /api/v1/auth/settings`: Save system settings (API keys)

### Data Routines
- `POST /api/v1/data/upload`: Upload dataset (CSV/XLSX/JSON/PDF/Image)
- `GET /api/v1/data/files`: List user's files
- `POST /api/v1/data/clean`: Execute duplicate filtering and imputation
- `GET /api/v1/data/files/{id}/analyze`: Summary statistics & correlations
- `GET /api/v1/data/files/{id}/charts`: Visual recommendation data
- `POST /api/v1/data/files/{id}/report`: Generate PDF download

### Machine Learning Routines
- `POST /api/v1/ml/train`: Run AutoML regression, classification, clustering
- `POST /api/v1/ml/predict`: Runs predictions using saved `.joblib` model
- `POST /api/v1/ml/forecast`: Holt-Winters rolling forecasts
- `POST /api/v1/ml/student/placement`: Career likelihood percentages

---

## Future Improvements

1. **Cloud Storage Integrations:** Transition from local filesystem uploads storage to Amazon S3 or Google Cloud Storage buckets.
2. **Containerization:** Create Docker compose files to bind React frontend, FastAPI backend, and a production PostgreSQL database cleanly.
3. **Advanced LLM Agents:** Integrate LangChain/LlamaIndex SQL Agents to run complex queries directly on PostgreSQL datasets.
4. **Security Enhancements:** Add MFA, token rotation, and rate-limiting throttling middleware on FastAPIs.
