from datetime import datetime, timedelta, timezone
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from app.database import get_db
from app import models
from app.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_V1_STR}/auth/login", auto_error=False)
ISSUER = "analytics-platform"
AUDIENCE = "analytics-api"

def verify_password(plain_password: str, hashed_password: str) -> bool:
    if len(plain_password.encode("utf-8")) > 72:
        return False
    try:
        return pwd_context.verify(plain_password, hashed_password)
    except (ValueError, TypeError):
        return False

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: timedelta | None = None) -> str:
    now = datetime.now(timezone.utc)
    payload = {**data, "iat": now, "exp": now + (
        expires_delta if expires_delta is not None else timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    ), "iss": ISSUER, "aud": AUDIENCE}
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

def get_current_user(db: Session = Depends(get_db), token: str | None = Depends(oauth2_scheme)) -> models.User:
    failure = HTTPException(status_code=401, detail="Invalid or expired session",
                            headers={"WWW-Authenticate": "Bearer"})
    if not token:
        raise failure
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM],
                             issuer=ISSUER, audience=AUDIENCE,
                             options={"require_exp": True, "require_iat": True, "require_sub": True})
        user_id = int(payload["sub"])
    except (JWTError, ValueError, TypeError, KeyError):
        raise failure
    user = db.get(models.User, user_id)
    if not user or user.email.lower() == "guest@example.com":
        raise failure
    return user

def get_current_admin(current_user: models.User = Depends(get_current_user)) -> models.User:
    if current_user.role != "Admin":
        raise HTTPException(status_code=403, detail="Insufficient privileges")
    return current_user

def get_current_student(current_user: models.User = Depends(get_current_user)) -> models.User:
    if current_user.role not in {"Student", "Admin"}:
        raise HTTPException(status_code=403, detail="Student workspace required")
    return current_user

def log_activity(db: Session, user_id: int | None, action: str, ip_address: str | None = None):
    db.add(models.ActivityLog(user_id=user_id, action=action, ip_address=ip_address))
    db.commit()
