from fastapi import APIRouter, Depends, HTTPException, Request
from collections import OrderedDict, deque
from threading import Lock
from time import monotonic
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from cryptography.fernet import Fernet, InvalidToken
from app.database import get_db
from app import models, schemas, auth
from app.config import settings

router = APIRouter(prefix="/auth", tags=["Authentication"])
PROVIDER_KEYS = {"gemini_api_key", "openai_api_key", "aimlapi_key"}

# Local single-process throttle. Public deployment needs a shared rate limiter.
_attempts = OrderedDict()
_attempt_lock = Lock()
def _limit(request: Request, action: str, max_attempts: int):
    key = (action, request.client.host if request.client else "unknown")
    now = monotonic()
    with _attempt_lock:
        queue = _attempts.setdefault(key, deque())
        while queue and queue[0] <= now - 300:
            queue.popleft()
        if len(queue) >= max_attempts:
            raise HTTPException(429, "Too many attempts. Try again later.", headers={"Retry-After": "300"})
        queue.append(now)
        _attempts.move_to_end(key)
        while len(_attempts) > 5000:
            _attempts.popitem(last=False)

@router.post("/register", response_model=schemas.UserOut)
def register(user_in: schemas.UserCreate, request: Request, db: Session = Depends(get_db)):
    _limit(request, "register", 20)
    email = str(user_in.email).strip().lower()
    if email == "guest@example.com" or user_in.role not in {"Regular", "Student"}:
        raise HTTPException(400, "Invalid account role or address")
    if not 8 <= len(user_in.password.encode("utf-8")) <= 72:
        raise HTTPException(400, "Password must contain 8–72 UTF-8 bytes")
    user = models.User(email=email, hashed_password=auth.get_password_hash(user_in.password),
                       full_name=user_in.full_name, role=user_in.role)
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(400, "Account could not be registered")
    db.refresh(user)
    auth.log_activity(db, user.id, "register")
    return user

@router.post("/login", response_model=schemas.Token)
def login(request: Request, db: Session = Depends(get_db), form_data: OAuth2PasswordRequestForm = Depends()):
    _limit(request, "login", 30)
    email = form_data.username.strip().lower()
    user = db.query(models.User).filter(models.User.email == email).first()
    if not user or email == "guest@example.com" or not auth.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(401, "Incorrect email or password", headers={"WWW-Authenticate": "Bearer"})
    access_token = auth.create_access_token({"sub": str(user.id)})
    auth.log_activity(db, user.id, "login")
    return {"access_token": access_token, "token_type": "bearer"}

@router.get("/profile", response_model=schemas.UserOut)
def get_profile(current_user: models.User = Depends(auth.get_current_user)):
    return current_user

@router.get("/workspace-stats")
def workspace_stats(current_user: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    return {
        "registered_users": 1,
        "total_files": db.query(models.UploadedFile).filter_by(owner_id=current_user.id).count(),
        "total_reports": db.query(models.Report).filter_by(owner_id=current_user.id).count(),
    }

def _cipher():
    if not settings.PROVIDER_ENCRYPTION_KEY:
        return None
    try:
        return Fernet(settings.PROVIDER_ENCRYPTION_KEY.encode())
    except ValueError:
        return None

def _private_keys(db, user_id):
    cipher = _cipher()
    if cipher is None:
        return {}
    keys = {}
    for row in db.query(models.SystemSetting).filter_by(user_id=user_id).all():
        if row.key not in PROVIDER_KEYS or not row.value.startswith("fernet:"):
            continue  # Legacy plaintext is deliberately never used.
        try:
            keys[row.key] = cipher.decrypt(row.value[len("fernet:"):].encode()).decode()
        except (InvalidToken, UnicodeError):
            continue
    return keys

def get_user_api_keys(db: Session, user_id: int) -> dict:
    keys = _private_keys(db, user_id)
    if settings.ALLOW_SHARED_PROVIDER_KEYS:
        for name, value in (("gemini_api_key", settings.GEMINI_API_KEY),
                            ("openai_api_key", settings.OPENAI_API_KEY),
                            ("aimlapi_key", settings.AIMLAPI_KEY)):
            if value and name not in keys:
                keys[name] = value
    # No user-controlled upstream URL.
    return keys

@router.get("/settings")
def get_user_settings(current_user: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    return [{"key": name, "configured": bool(value)} for name, value in _private_keys(db, current_user.id).items()]

@router.post("/settings")
def save_user_setting(setting_in: schemas.SystemSettingCreate, current_user: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    if setting_in.key not in PROVIDER_KEYS:
        raise HTTPException(400, "Unknown credential setting")
    value = setting_in.value.strip()
    if not value:
        db.query(models.SystemSetting).filter_by(key=setting_in.key, user_id=current_user.id).delete()
        db.commit()
        return {"key": setting_in.key, "configured": False}
    cipher = _cipher()
    if not cipher:
        raise HTTPException(503, "Configure PROVIDER_ENCRYPTION_KEY on the server before saving credentials")
    if len(value) > 4096 or any(c.isspace() for c in value):
        raise HTTPException(400, "Invalid credential value")
    ciphertext = "fernet:" + cipher.encrypt(value.encode()).decode()
    existing = db.query(models.SystemSetting).filter_by(key=setting_in.key, user_id=current_user.id).first()
    if existing:
        existing.value = ciphertext
    else:
        db.add(models.SystemSetting(key=setting_in.key, value=ciphertext, user_id=current_user.id))
    db.commit()
    return {"key": setting_in.key, "configured": True}

@router.get("/keys-status")
def get_keys_status(current_user: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    private = _private_keys(db, current_user.id)
    effective = get_user_api_keys(db, current_user.id)
    result = {"can_save_keys": _cipher() is not None}
    for name in ("gemini", "openai", "aimlapi"):
        key = name + "_api_key" if name != "aimlapi" else "aimlapi_key"
        result[name + "_active"] = bool(effective.get(key))
        result[name + "_masked"] = "••••••••" if effective.get(key) else None
        result[name + "_source"] = "database" if key in private else "environment" if key in effective else None
    return result
