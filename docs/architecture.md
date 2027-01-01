# Technical architecture

## Layers and trust boundaries

- [React routes](../frontend/src/App.jsx) and [API client](../frontend/src/lib/api.js): sign-in, verified-session routes, short-lived bearer token in session storage, logout clears local session.
- [FastAPI](../backend/app/main.py): explicit CORS allowlist, JWT checks with issuer, audience and expiry, database role and ownership checks.
- [SQLAlchemy models](../backend/app/models.py): local SQLite records, account-owned upload/report metadata; generated models are stored by owner and random ID, not user-controlled filenames.
- [Storage](../backend/app/services/storage.py): extension allowlist, bounded upload copy, unique storage paths. The original display name is metadata only.
- [Provider settings](../backend/app/routers/auth.py): keys encrypted with an operator-provided Fernet key; only configured status is returned; provider endpoints fixed; shared server credentials disabled by default. Legacy plaintext entries are ignored, not automatically deleted.
- [Dataset query service](../backend/app/services/chat.py): deterministic allowlisted row count, missing count, mean, sum, min and max. No Python expressions, imports, or provider calls.
- [Analytics](../backend/app/services/analysis.py): exploratory descriptive analysis, charts and PDF reports. The dashboard polls its own workspace statistics, not system-wide telemetry.

## Machine learning protocol

```mermaid
flowchart LR
    A[Raw distinct observations] --> B[Train / final holdout split]
    B --> C[Training pool]
    B --> D[Unseen holdout]
    C --> E[CV: fit preprocessing and model inside each fold]
    E --> F[Select by weighted F1 or MAE]
    F --> G[Refit selected pipeline on training pool]
    G --> H[Evaluate once on holdout]
    D --> H
    G --> I[Owner-bound model artifact]
```

Drop missing targets and exact repeated observations; never use the target as a feature. Fit numeric imputation/scaling and categorical imputation/one-hot encoding independently inside each validation fold. Classifications use stratified splits, train-only target encoding and weighted F1 for selection. Regressions select by mean validation MAE. Report unmodified metrics, fold count, seed, train/holdout sizes and failed candidates. The final fixed-seed holdout is not part of the leaderboard; repeated human tuning against it can still bias results. The inference pipeline accepts validated features and unknown categories without inventing category codes or clipping predictions.

| Method | Scope |
| --- | --- |
| Classification | Logistic regression, tree ensembles and optional XGBoost |
| Regression | Linear regression, ensembles and optional XGBoost |
| Clustering | Silhouette-based K-means selection; inertia reported descriptively; fitted-sample scores are exploratory |
| Forecast | Monthly linear trend across actual month offsets; exploratory, no accuracy claim |
| Student tools | Resume keyword matching and illustrative readiness score, not a probability |

## Remaining production considerations

- This local academic app is not independently penetration-tested. Use HTTPS, secure deployment secrets and storage permissions, server-side token/session revocation, account recovery, shared request throttling, quotas and isolation for expensive processing, upstream request-size limits, file scanning and backups before exposing it publicly.
- Login and registration have a bounded in-memory throttle; it is not a distributed rate limiter. Browser bearer tokens are short-lived and session-scoped, not immune to XSS. Logout clears the browser token; server-side token revocation is not implemented.
- Provider configuration is optional. Provider-backed summaries may share input text or aggregate data with the selected provider; synthetic/non-sensitive inputs are recommended. Real providers are not needed for local tests.
- Use a new randomly generated signing secret. If an older database contains guest records or plaintext credentials, back it up, rotate credentials if they were used, and configure a fresh demo database. No database or original report is deleted by this repository change.
- Independent data collection, domain-specific leakage/identifier checks, group-aware or temporal splits when appropriate, and an external test dataset are necessary for a credible empirical performance claim. Synthetic results do not establish generalizability. Clustering and forecasting require further validation.
- Frontend dependencies are locked; Python dependency locking, browser end-to-end automation and independent production review remain future work.

## Verification

Run `python -m unittest discover -s tests -p test_platform.py -v` from `backend/` in a fresh process. Tests use a temporary SQLite database, upload/model directories and synthetic accounts only, with provider network calls disabled. See [README](../README.md#local-verification) for the latest verified result.
