# Walkthrough Guide: AI-Powered Data Analytics Platform

Welcome to your **AI-Powered Data Analytics Platform**! This guide provides step-by-step instructions on how to run, navigate, and experience the full capabilities of your application using the sample files provided.

---

## 📂 Sample Files Created for You
To help you test the application, the following files have been created in your workspace root:
1. **[sample_student_data.csv](file:///c:/Users/vamsh/OneDrive/Desktop/python-project/sample_student_data.csv)**: A dataset containing student academic details, GPA, projects, internships, backlogs, scores, placement status, monthly expenses, and dates. It is preloaded with:
   - **1 Duplicate Row** (Zachary Gray is repeated).
   - **1 Missing Value Row** (Empty fields for GPA, name, etc.).
   - This is designed to showcase the platform's **Data Cleaning Console** and **AutoML** features.
2. **[sample_chart_image.png](file:///c:/Users/vamsh/OneDrive/Desktop/python-project/sample_chart_image.png)**: A modern analytics visualization image (neon-colored line graph with high-contrast text) to test **Image OCR & Dominant Color Analysis**.

---

## 🚀 Step 1: Start the Applications
*(Note: The agent has already started these servers for you, but here is how to run them manually in the future)*

### 1. Backend API Server
* Open a terminal in `backend/`
* Activate the virtual environment: `.venv\Scripts\activate`
* Run: `uvicorn app.main:app --reload --host 127.0.0.1 --port 8000`
* API documentation is available at: [http://localhost:8000/docs](http://localhost:8000/docs)

### 2. Frontend React Web App
* Open a terminal in `frontend/`
* Run: `npm run dev`
* Open your browser and navigate to: [http://localhost:5173/](http://localhost:5173/)

---

## 🧑‍💻 Step 2: Register & Create an Account
1. Open [http://localhost:5173/](http://localhost:5173/) in your web browser.
2. Click on **Sign Up** (or go to `/register`).
3. Fill out the registration form:
   * **Full Name**: `Jane Doe`
   * **Email**: `analyst@example.com`
   * **Password**: `Password123`
   * **Workspace Role**: Select **Student (Unlock Placement Prep)**.
     * *Important: Selecting the Student role is required to unlock the Student Mode dashboard.*
4. Click **Sign Up** and wait to be redirected to the login page (or go to `/login`).
5. Log in with your new email (`analyst@example.com`) and password (`Password123`).

---

## 🛠️ Step 3: Run the Feature Walkthrough

### Feature 1: Live Telemetry Dashboard
* Once logged in, you will be on the main **Dashboard**.
* Watch the live charts! They stream simulated server performance telemetry (Active Users, CPU Load, Sales, Memory Usage) in real time over WebSockets.

### Feature 2: Data Upload & Table Preview
1. Click **Data Upload** in the sidebar.
2. Drag and drop or browse to select **`sample_student_data.csv`** from your project root.
3. Click **Upload File**.
4. The file will appear in your **Uploaded Files** list. Click **Preview** to view the table dynamically.

### Feature 3: Data Cleaning Console
1. Click **Data Cleaning** in the sidebar.
2. Select your uploaded `sample_student_data.csv` file from the dropdown.
3. Inspect the cleaning parameters (e.g., Fill missing values, Remove duplicates, Clip outliers).
4. Click **Apply Cleaning**.
5. Observe the side-by-side metrics:
   * It will show **1 duplicate row removed** and **missing values imputed**.
   * It generates a cleaned file that you can now analyze and feed into ML models!

### Feature 4: Descriptive Analytics & Smart Charts
1. Click **Descriptive Analytics** in the sidebar.
2. Select the cleaned dataset.
3. View the summary statistics table (Mean, Std Dev, Min, Max values for numeric columns).
4. Scroll down to see the **Pearson Correlation Matrix** heatmap showing how GPA, study hours, and exam scores correlate.
5. In the **Recommended Charts** section, the platform automatically generates suitable visualizations (like line charts for enrollment date trends and scatter plots for GPA vs. Aptitude).

### Feature 5: Chat with Data (Natural Language Querying)
1. In the Analytics screen, find the **Chat with Data** interface.
2. Type natural language questions, such as:
   * *`What is the average GPA of students?`*
   * *`How many students have a GPA greater than 3.5?`*
3. The backend will compile the query into a Pandas expression, run it on the dataframe, and display the result.

### Feature 6: AutoML Modeling (Train, Predict & Forecast)
1. Click **Machine Learning** in the sidebar.
2. Choose a task type:
   * **Classification**: Select target column `placement_status` and select features (`gpa`, `projects_count`, `internships_count`, `aptitude_score`, `communication_score`). Click **Train Models**. The platform runs AutoML (Logistic Regression, Random Forest, XGBoost) and displays a leaderboard with Accuracy, Precision, and Recall metrics.
   * **Regression**: Select target column `monthly_expenses` and train models to predict student spending.
   * **Time-Series Forecasting**: Select the Date column `enrollment_date` and Value column `monthly_expenses`. Click **Run Forecast** to project future student spending trends utilizing Holt-Winters rolling projections on a Recharts line graph.
3. Once a model is trained, use the **Real-Time Prediction Playground** at the bottom of the page to input custom inputs (e.g., GPA = `3.8`, Projects = `3`, Internships = `2`) and watch the model predict whether the student will be "Placed" or "Not Placed" instantly!

### Feature 7: Student Mode (Career Prep & Placement Predictor)
1. Click **Student Mode** in the sidebar.
2. **Career Likelihood Calculator**: Use the sliders to input student parameters (GPA, Projects, Internships, Backlogs, Soft Skill Scores) and click **Calculate Placement Chance** to view a placement probability score and custom guidance tips.
3. **Resume Matching (ATS Screen)**: Upload a standard resume PDF or copy resume text, choose your target role (e.g., *Software Engineer* or *Data Scientist*), and click **Analyze Resume**. It scans for matching technical keywords, rates your section coverage, and gives actionable recommendations.

### Feature 8: Image OCR & Color Signatures
1. Click **Image OCR** in the sidebar.
2. Upload **`sample_chart_image.png`** from your project root.
3. The platform parses the image to extract:
   * **Image Properties**: Format, Resolution, Mode.
   * **Dominant Color**: Displays the exact Hex color palette matching the background (e.g., sleek dark mode palette).
   * **Neural OCR**: *(Requires Gemini/OpenAI API Keys)* If you have configured an API key in **Settings** (in the sidebar), the AI Vision model will perform OCR to extract text (e.g., "Analytics Platform Peak Performance 2026") and generate visual insights.

### Feature 9: Admin Dashboard & System Audits
1. Click **Admin Panel** in the sidebar.
2. View system telemetry logs.
3. Monitor registered users, system event counts, and database records.

---

## ⚙️ Configuration (Optional)
If you want to test **AI Insights**, **Vision OCR**, or **Resume PDF Summarization**:
1. Navigate to the **Settings** page in the sidebar.
2. Paste your **Gemini API Key** or **OpenAI API Key**.
3. Click **Save Settings**. (Keys are stored securely in local app configuration).
