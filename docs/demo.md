# Local demo walkthrough

Start the backend and frontend using the [README](../README.md#quick-start). This walkthrough is for the authenticated local demo with no provider credentials configured.

1. Open http://localhost:5173, register a Regular or Student account, and sign in. Provider keys are not needed.
2. Select **Data Upload** and upload [student-demo.csv](../examples/student-demo.csv).
3. Preview the records. This is an intentionally synthetic dataset with one exact duplicate and missing numerical values.
4. Open **Auto Cleaning**, select the dataset, fill missing values and remove duplicates. Compare the before/after counts.
5. Open **Analytics Engine**, select the cleaned dataset and explore summary statistics and charts. Generate the PDF report.
6. Optional: open **AutoML Studio** to try a regression or classification workflow. Choose a target and predictors (exclude identifiers and outcome-derived fields), choose a final holdout ratio, train, then inspect the cross-validation leaderboard and independent holdout metrics. ML trains from the raw file so cleaning on the entire dataset cannot affect holdout statistics. Results on this tiny demo dataset are illustrative, not evidence of generalization.
7. Optional: open **Document Summary** and use a non-sensitive sample PDF. The local fallback extracts text and summarizes it heuristically.

The student tools are reachable through **Student Mode** after registering as a Student. The placement score is a rule-based example rather than a real probability; use invented inputs only.

The [sample chart image](../examples/sample-chart.png) is supplied as a potential image-analysis input. Use **Image Analytics** for offline image metadata, and **Dataset Queries** for questions such as “mean gpa” or “count rows”. Provider Settings are optional; external provider-backed summaries may share input text or summary statistics with the selected provider.

Do not expose this demo outside localhost. Do not add actual student records, resume files, provider keys, SQLite databases or model binaries to Git.
