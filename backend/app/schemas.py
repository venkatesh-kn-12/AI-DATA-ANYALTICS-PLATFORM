import datetime
from pydantic import BaseModel, EmailStr
from typing import Any

# Token Schemas
class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: str | None = None
    role: str | None = None

# User Schemas
class UserBase(BaseModel):
    email: EmailStr
    full_name: str | None = None
    role: str = "Regular"

class UserCreate(UserBase):
    password: str

class UserUpdate(BaseModel):
    full_name: str | None = None
    password: str | None = None
    role: str | None = None

class UserOut(UserBase):
    id: int
    created_at: datetime.datetime

    class Config:
        from_attributes = True

# Settings Schemas
class SystemSettingCreate(BaseModel):
    key: str
    value: str

class SystemSettingOut(BaseModel):
    id: int
    key: str
    value: str

    class Config:
        from_attributes = True

# UploadedFile Schemas
class UploadedFileOut(BaseModel):
    id: int
    filename: str
    file_type: str
    metadata_json: str | None = None
    clean_filepath: str | None = None
    created_at: datetime.datetime
    owner_id: int

    class Config:
        from_attributes = True

# Report Schemas
class ReportCreate(BaseModel):
    title: str
    insights_summary: str | None = None

class ReportOut(BaseModel):
    id: int
    title: str
    file_path: str
    insights_summary: str | None = None
    created_at: datetime.datetime
    owner_id: int

    class Config:
        from_attributes = True

# ActivityLog Schema
class ActivityLogOut(BaseModel):
    id: int
    user_id: int | None
    action: str
    timestamp: datetime.datetime
    ip_address: str | None

    class Config:
        from_attributes = True

# Data operations Pydantic objects
class CleanDataOptions(BaseModel):
    file_id: int
    impute_method: str = "mean"  # mean, median, mode, drop
    remove_duplicates: bool = True
    remove_outliers: bool = False
    outlier_method: str = "iqr"  # iqr or zscore
    detect_types: bool = True

class MLTrainOptions(BaseModel):
    file_id: int
    target_column: str
    task_type: str  # classification, regression, clustering, forecasting
    features: list[str]
    split_ratio: float = 0.2
    model_name: str = "auto"  # auto, random_forest, xgboost, linear, logistic, kmeans

class PredictOptions(BaseModel):
    file_id: int
    model_id: str  # Unique string referencing the model file/run
    input_data: dict[str, Any]

class ForecastOptions(BaseModel):
    file_id: int
    date_column: str
    value_column: str
    periods: int = 12

class ChatMessage(BaseModel):
    role: str   # "user" or "model"
    parts: list[dict]  # [{"text": "..."}]

class ChatQuery(BaseModel):
    file_id: int
    query: str
    history: list[ChatMessage] = []

class ModelExplainOptions(BaseModel):
    model_id: str
