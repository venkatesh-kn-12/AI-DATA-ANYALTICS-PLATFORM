from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from app.database import get_db
from app import models, schemas, auth

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/register", response_model=schemas.UserOut)
def register(user_in: schemas.UserCreate, db: Session = Depends(get_db)):
    # Check if user already exists
    existing_user = db.query(models.User).filter(models.User.email == user_in.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email already exists."
        )
        
    # Check if this is the first user (if so, make them Admin for testing purposes)
    total_users = db.query(models.User).count()
    role = "Admin" if total_users == 0 else user_in.role
    
    hashed_password = auth.get_password_hash(user_in.password)
    db_user = models.User(
        email=user_in.email,
        hashed_password=hashed_password,
        full_name=user_in.full_name,
        role=role
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    
    auth.log_activity(db, db_user.id, "register")
    return db_user

@router.post("/login", response_model=schemas.Token)
def login(db: Session = Depends(get_db), form_data: OAuth2PasswordRequestForm = Depends()):
    user = db.query(models.User).filter(models.User.email == form_data.username).first()
    if not user or not auth.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    access_token = auth.create_access_token(data={"sub": user.email, "role": user.role})
    auth.log_activity(db, user.id, "login")
    return {"access_token": access_token, "token_type": "bearer"}

@router.post("/forgot-password")
def forgot_password(email: str, db: Session = Depends(get_db)):
    # Simply simulate password reset for demo stability
    user = db.query(models.User).filter(models.User.email == email).first()
    return {"detail": "Password reset email link simulated successfully."}

@router.get("/profile", response_model=schemas.UserOut)
def get_profile(current_user: models.User = Depends(auth.get_current_user)):
    return current_user

@router.get("/settings", response_model=list[schemas.SystemSettingOut])
def get_user_settings(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    settings = db.query(models.SystemSetting).filter(models.SystemSetting.user_id == current_user.id).all()
    return settings

@router.post("/settings", response_model=schemas.SystemSettingOut)
def save_user_setting(
    setting_in: schemas.SystemSettingCreate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    # Check if setting already exists
    existing = db.query(models.SystemSetting).filter(
        models.SystemSetting.key == setting_in.key,
        models.SystemSetting.user_id == current_user.id
    ).first()
    
    if existing:
        existing.value = setting_in.value
        db.commit()
        db.refresh(existing)
        return existing
    else:
        new_setting = models.SystemSetting(
            key=setting_in.key,
            value=setting_in.value,
            user_id=current_user.id
        )
        db.add(new_setting)
        db.commit()
        db.refresh(new_setting)
        return new_setting

def get_user_api_keys(db: Session, user_id: int) -> dict:
    settings_list = db.query(models.SystemSetting).filter(models.SystemSetting.user_id == user_id).all()
    keys = {s.key: s.value for s in settings_list}
    from app.config import settings
    if not keys.get("gemini_api_key") and settings.GEMINI_API_KEY:
        keys["gemini_api_key"] = settings.GEMINI_API_KEY
    if not keys.get("openai_api_key") and settings.OPENAI_API_KEY:
        keys["openai_api_key"] = settings.OPENAI_API_KEY
    # AIML API — OpenAI-compatible; treat as openai_api_key with a custom base URL
    if not keys.get("aimlapi_key") and settings.AIMLAPI_KEY:
        keys["aimlapi_key"] = settings.AIMLAPI_KEY
    if not keys.get("aimlapi_base_url"):
        keys["aimlapi_base_url"] = settings.AIMLAPI_BASE_URL
    return keys

def mask_key(key: str | None) -> str | None:
    if not key:
        return None
    if len(key) <= 8:
        return "****"
    return f"{key[:6]}...{key[-4:]}"

@router.get("/keys-status")
def get_keys_status(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    from app.config import settings
    user_keys = get_user_api_keys(db, current_user.id)
    
    # Check database settings specifically
    db_settings = db.query(models.SystemSetting).filter(models.SystemSetting.user_id == current_user.id).all()
    db_keys = {s.key: s.value for s in db_settings}
    
    gemini_source = None
    if db_keys.get("gemini_api_key"):
        gemini_source = "database"
    elif settings.GEMINI_API_KEY:
        gemini_source = "environment"
        
    openai_source = None
    if db_keys.get("openai_api_key"):
        openai_source = "database"
    elif settings.OPENAI_API_KEY:
        openai_source = "environment"
        
    return {
        "gemini_active": "gemini_api_key" in user_keys and bool(user_keys["gemini_api_key"]),
        "gemini_source": gemini_source,
        "gemini_masked": mask_key(user_keys.get("gemini_api_key")),
        "openai_active": "openai_api_key" in user_keys and bool(user_keys["openai_api_key"]),
        "openai_source": openai_source,
        "openai_masked": mask_key(user_keys.get("openai_api_key")),
        "aimlapi_active": bool(user_keys.get("aimlapi_key")),
        "aimlapi_masked": mask_key(user_keys.get("aimlapi_key"))
    }
