# Project Technical Reference: AI-Powered Data Analytics Platform

An intelligent, full-stack data analytics and prediction platform built to ingest raw datasets, analyze documents, transcribe images, run AutoML modeling, stream live metrics, and generate PDF business reports.

This document details the system architecture, technology stack, underlying machine learning concepts, algorithms, LLM integrations, and core features.

---

## 🛠️ Technology Stack

The platform is designed around a modular full-stack architecture separating the client-side telemetry interface from the stateful analytics execution server.

### 1. Frontend Client
- **Framework:** **React.js** (built with **Vite** for fast compiling and hot-module replacement).
- **Styling:** Custom **Vanilla CSS** implementing sleek dark modes, interactive glassmorphism, responsive grid containers, and UI micro-animations.
- **Data Visualization:** **Recharts** (SVG-based reactive charting library) for correlation heatmaps, numerical distribution plots, line trends, and model predictions.
- **Real-Time Client:** HTML5 **WebSockets** API for bi-directional live telemetry streaming.
- **Routing:** **React Router DOM** for client-side routing, protected auth-guarded dashboards, and role management.

### 2. Backend Service
- **Framework:** **FastAPI** (Python), using asynchronous controllers to handle concurrent file processing, ML training, and network calls.
- **WSGI/ASGI Server:** **Uvicorn** local development runner.
- **Database ORM:** **SQLAlchemy** for mapping schemas to SQL tables.
- **Real-Time Server:** FastAPI **WebSocket** routers streaming JSON hardware metrics (CPU, Memory, Active Sessions) directly from host systems using `psutil`.

### 3. Database Layer
- **Engine:** **SQLite** (stored locally as [platform.db](file:///c:/Users/vamsh/OneDrive/Desktop/python-project/platform.db)).
- **Connection pooling:** Handles thread safety dynamically using SQLite `check_same_thread=False` adapters.
- **ORM Schema mapping:** Declared inside [models.py](file:///c:/Users/vamsh/OneDrive/Desktop/python-project/backend/app/models.py). See table details below.

### 4. Utilities and Helper Libraries
- **PDF Extraction:** `pypdf` for parsing binary streams of multipage resumes and documents.
- **PDF Generation:** `reportlab` for compiling summary reports containing tabular summaries, layout canvases, and visual styling.
- **Image Processing:** `Pillow` (PIL) for resolving pixels, image scaling, metadata extraction, and dominant color calculation.
- **HTTP Client:** `httpx` for handling async requests to OpenAI and Gemini REST gateways.

---

## 💾 Database Schema

The database [platform.db](file:///c:/Users/vamsh/OneDrive/Desktop/python-project/platform.db) stores core application states across the following tables:

| Table Name | Model Name | Primary Columns / Types | Description |
| :--- | :--- | :--- | :--- |
| **`users`** | [User](file:///c:/Users/vamsh/OneDrive/Desktop/python-project/backend/app/models.py#L6) | `id` (Int), `email` (Str, Unique), `hashed_password` (Str), `role` (Str: Regular, Student, Admin) | Stores user records with role-based access rights. |
| **`uploaded_files`** | [UploadedFile](file:///c:/Users/vamsh/OneDrive/Desktop/python-project/backend/app/models.py#L21) | `id` (Int), `filename` (Str), `filepath` (Str), `clean_filepath` (Str), `file_type` (Str), `metadata_json` (Text) | Tracks files loaded by users (CSV/XLSX/JSON/PDF/Image) along with profile matrices. |
| **`reports`** | [Report](file:///c:/Users/vamsh/OneDrive/Desktop/python-project/backend/app/models.py#L36) | `id` (Int), `title` (Str), `file_path` (Str), `insights_summary` (Text), `owner_id` (Int) | Saves generated analytics reports for download. |
| **`activity_logs`** | [ActivityLog](file:///c:/Users/vamsh/OneDrive/Desktop/python-project/backend/app/models.py#L49) | `id` (Int), `user_id` (Int), `action` (Str), `timestamp` (DateTime) | System audit trails tracking login, uploads, cleans, and ML training sessions. |
| **`system_settings`** | [SystemSetting](file:///c:/Users/vamsh/OneDrive/Desktop/python-project/backend/app/models.py#L58) | `id` (Int), `key` (Str), `value` (Str), `user_id` (Int) | Stores user API keys (Gemini, OpenAI) securely in local database records. |

---

## 🤖 Algorithms & Machine Learning Concepts

The platform implements automated machine learning (AutoML) pipelines, numerical clustering, and mathematical heuristics. The calculations are written inside [ml.py](file:///c:/Users/vamsh/OneDrive/Desktop/python-project/backend/app/services/ml.py).

```mermaid
flowchart TD
    A[Raw Dataset] --> B[Drop Missing Feature Rows]
    B --> C[Label Encode Categorical Features]
    C --> D[StandardScale Numerical Features]
    D --> E{Determine ML Task}
    
    E -->|Clustering| F[Run K-Means k=2,3,4,5]
    F --> G[Rank by Inertia Score]
    
    E -->|Classification| H[Evaluate LogisticRegression, RandomForest, GradientBoosting, XGBoost]
    H --> I[Rank by Test Accuracy]
    
    E -->|Regression| J[Evaluate LinearRegression, RandomForest, GradientBoosting, XGBoost]
    J --> K[Rank by R2 Score]
    
    G --> L[Dump Best Model to .joblib Pack]
    I --> L
    K --> L
```

### 1. Classification (AutoML)
- **Concept:** Predict discrete target values (e.g., `placement_status`).
- **Algorithms Evaluated:**
  - **Logistic Regression:** Linear decision boundaries mapping variables to sigmoid probabilities.
  - **Random Forest Classifier:** Ensemble bootstrap bagging algorithm aggregating results from multiple randomized decision trees.
  - **Gradient Boosting Classifier:** Sequential boosting trees optimization to minimize loss residual weights.
  - **XGBoost Classifier:** Optimized distributed gradient boosting library (utilized if `xgboost` package is initialized).
- **Ranking Metric:** **Test Accuracy** (`accuracy_score`). The platform computes precision, recall, and F1 metrics and saves the highest-accuracy model structure to `models/` as a joblib file.

### 2. Regression (AutoML)
- **Concept:** Predict continuous numerical target values (e.g., `monthly_expenses`).
- **Algorithms Evaluated:**
  - **Linear Regression:** Standard least-squares linear coefficient calculation.
  - **Random Forest Regressor:** Multi-tree bagging model returning averaged numeric outputs.
  - **Gradient Boosting Regressor:** Sequential regression trees optimizing squared error.
  - **XGBoost Regressor:** Advanced boosting regression trees with regularization.
- **Ranking Metric:** **R-squared ($R^2$) Score** (`r2_score`). It evaluates and returns Mean Squared Error (MSE) and Mean Absolute Error (MAE), saving the best regressor model.

### 3. Clustering (Unsupervised Learning)
- **Concept:** Group datasets without pre-labeled targets into homogenous classes.
- **Algorithm:** **K-Means Clustering** (`KMeans` with $k = [2, 3, 4, 5]$).
- **Pre-processing:** All inputs are passed through `StandardScaler` to bring feature parameters to zero mean and unit variance.
- **Ranking Metric:** **Inertia** (Within-Cluster Sum-of-Squares). The model with the lowest inertia is used to write cluster predictions to the file database.

### 4. Time Series Forecasting
- **Concept:** Predict future numerical values by extrapolating temporal dates.
- **Algorithm:** **Linear Trend Projection & Extrapolation**.
- **Implementation:** Groups input data temporal variables by month, computes means, and fits a linear polynomial model using `np.polyfit(x, values, 1)`. The resulting coefficients calculate future periods, ensuring no negative outputs are returned if historical values are positive.

### 5. Rule-Based Predictive Heuristics
- **Placement Chance Calculator:** Mimics a logistic model weight system in [student.py](file:///c:/Users/vamsh/OneDrive/Desktop/python-project/backend/app/services/student.py#L96):
  $$\text{Score} = (12 \times \text{GPA}) + (5 \times \text{Projects}) + (10 \times \text{Internships}) - (20 \times \text{Backlogs}) + (0.25 \times \text{Aptitude}) + (0.25 \times \text{Comm})$$
  This score is normalized to a percentage likelihood between 5% and 99%.

---

## 🧠 Large Language Models & AI Vision Pipelines

The system supports hybrid executions: **Local Heuristics Mode** (when API keys are absent) and **AI-Agent Mode** (utilizing Gemini or OpenAI endpoints).

```
                            ┌────────────────────────┐
                            │ User Request Submitted │
                            └───────────┬────────────┘
                                        │
                         ┌──────────────┴──────────────┐
                         ▼                             ▼
              [API Keys Configured?]          [API Keys Missing?]
                         │                             │
            ┌────────────┴────────────┐   ┌────────────┴────────────┐
            ▼                         ▼   ▼                         ▼
      [Conversational]          [Quantitative]             [Local Heuristic Engine]
    - Natural Language        - AI generates code        - Regex query parsing
    - Embedded system prompt  - Safe sandbox eval()      - Section coverage scoring
    - Context summary sent    - Text explanation back    - Basic statistics fallback
```

### 1. The Dynamic Insight Engine ([insights.py](file:///c:/Users/vamsh/OneDrive/Desktop/python-project/backend/app/services/insights.py))
- **Local Fallback:** Computes standard-deviation outliers ($Mean \pm 3\sigma$), evaluates trends via percentage changes, computes Pearson correlation vectors, and logs dominant categories.
- **AI Mode:** Compiles metadata analysis into a text prompt and requests a detailed markdown review from **Gemini 1.5 Flash** or **GPT-4o Mini**.

### 2. Conversational Chat with Data ([chat.py](file:///c:/Users/vamsh/OneDrive/Desktop/python-project/backend/app/services/chat.py))
This pipeline processes user questions in two ways:
- **Mode A: Conversational Querying**
  Used for open-ended questions. Gemini evaluates the user prompt inside a system context enclosing the dataset's types, shapes, missing rows count, and statistical bounds.
- **Mode B: Quantitative Compilation**
  If quantitative keywords (e.g. *mean*, *average*, *highest*) are detected, the system:
  1. Requests the LLM to output a single-line Python Pandas expression (e.g. `df[df['gpa'] > 3.5]['gpa'].mean()`).
  2. Runs security filters to block imports (`import`), shell operations (`subprocess`), module inspections (`sys`, `os`), built-ins (`__`), or disk actions (`open`, `eval`).
  3. Evaluates the expression using a restricted local sandbox scope:
     ```python
     eval(code_expr, {"__builtins__": None}, allowed_names)
     ```
  4. Returns the structured table or text alongside an AI explanation.
- **Local Fallback:** Regex parsers match columns against keywords to compute sums, averages, totals, and counts.

### 3. Resume Screener & ATS Parser ([student.py](file:///c:/Users/vamsh/OneDrive/Desktop/python-project/backend/app/services/student.py#L14))
- **Local matching:** Scans resume texts using word boundaries ($r'\b{skill}\b'$) against a local `SKILLS_BANK` containing developer tools, languages, databases, and frameworks.
- Evaluates structural section presence (Education, Experience, Projects, Skills) and scores keywords matching selected role presets (Software Engineer, Data Scientist, Data Analyst, Web Developer).

### 4. PDF Summary Pipeline ([document.py](file:///c:/Users/vamsh/OneDrive/Desktop/python-project/backend/app/services/document.py))
- **Local Fallback:** Calculates word frequencies excluding standard grammatical stopwords. Scores sentences by density of top terms, selecting the top 4 sentences to construct a summary.
- **AI Mode:** Sends the first 6,000 characters of parsed PDF text to Gemini/OpenAI, instructing the model to return a structured JSON container detailing summaries, keywords, topics, and Q&As.

### 5. Multimodal Image OCR & Color Analyst ([image.py](file:///c:/Users/vamsh/OneDrive/Desktop/python-project/backend/app/services/image.py))
- **Metadata and Color:** Extracts dimensions and format via PIL. Dominant color is extracted by bilinearly resizing the image to a $1 \times 1$ pixel representation and converting it to HEX values.
- **AI Mode:** Decodes the image stream to base64 and passes the image data alongside a text instruction to **Gemini 1.5 Flash** or **GPT-4o Mini** to extract OCR text blocks, recognize UI objects, and return visual layout explanations.

---

## 📈 Core Platform Features

1. **User Authentication:** Login security powered by JWT credentials caching and role levels (`Admin`, `Student`, `Regular`).
2. **Data Cleaning Console:** Real-time side-by-side comparative views of datasets. Removes duplicate lines, fills empty rows (using mean for numerical and mode for categorical values), clips extreme numerical outliers via Interquartile Range (IQR), and cleans datatypes.
3. **Descriptive Analytics:** Generates numeric distributions, temporal trend charts, correlation vectors, and automated plot recommendations.
4. **AutoML Playground:** Features leaderboards comparing multiple regression/classification algorithms. Offers sliders for real-time predictions using the selected `.joblib` model pack.
5. **Real-time System Telemetry:** Runs background WebSocket threads streaming live CPU, memory consumption, active user counters, and audit transaction volumes to the frontend dashboard.
6. **Career Student Mode:** Contains placement scoring calculations, keyword ATS resume reviews, and learning suggestions.
7. **Report Compilation:** Compiles clean analytical reports into printable PDF documents containing summary lists, metric grids, and visual headers.
