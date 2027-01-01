# Local demo walkthrough

Start the backend and frontend using the [README](../README.md#quick-start). This walkthrough is for the single-user guest demo with no provider credentials configured.

1. Open the dashboard at http://localhost:5173.
2. Select **Data Upload** and upload [student-demo.csv](../examples/student-demo.csv).
3. Preview the records. This is an intentionally synthetic dataset with one exact duplicate and missing numerical values.
4. Open **Auto Cleaning**, select the dataset, fill missing values and remove duplicates. Compare the before/after counts.
5. Open **Analytics Engine**, select the cleaned dataset and explore summary statistics and charts. Generate the PDF report.
6. Optional: open **AutoML Studio** to try a regression or classification workflow. Results on this tiny demo dataset are illustrative, not evidence of generalization.
7. Optional: open **Document Summary** and use a non-sensitive sample PDF. The local fallback extracts text and summarizes it heuristically.

The student tools are reachable through **Student Mode**. The placement score is a rule-based example rather than a real probability; use invented inputs only.

The [sample chart image](../examples/sample-chart.png) is supplied as a potential image-analysis input. The image, chat, settings, login and registration components exist in source but are not individually routed in the current UI.

Do not expose this demo outside localhost. Do not add actual student records, resume files, provider keys, SQLite databases or model binaries to Git.
