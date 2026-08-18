from datetime import datetime, timedelta, timezone
from typing import Optional
import jwt
from jwt.exceptions import PyJWTError
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
import models, database

import os

# Known placeholder values that must never be used as a signing key.
_INSECURE_SECRET_KEYS = {
    "yoursecretkeyhere",
    "fallback-insecure-key-use-env-variable",
    "changeme",
    "secret",
}
MIN_SECRET_KEY_LENGTH = 32

SECRET_KEY = (os.getenv("SECRET_KEY") or "").strip()
if (
    not SECRET_KEY
    or SECRET_KEY.lower() in _INSECURE_SECRET_KEYS
    or len(SECRET_KEY) < MIN_SECRET_KEY_LENGTH
):
    # Fail closed: booting with a guessable key would let anyone forge an admin JWT.
    raise RuntimeError(
        "SECRET_KEY is missing, a known placeholder, or shorter than "
        f"{MIN_SECRET_KEY_LENGTH} characters. Refusing to start. "
        "Generate one with `openssl rand -hex 32` and put it in .env."
    )

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7 # 1 week expiration for convenience

# Local username/password -> JWT is the only supported authentication method.
# Proxy-header auth (Remote-User / X-Forwarded-User) was removed on purpose: it trusted a
# client-supplied header with no trusted-proxy check, so anyone could impersonate the admin.
AUTH_METHOD = "local"

# Fix for bcrypt compatibility with passlib
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
# auto_error=False so a missing token raises our own 401 below instead of FastAPI's default.
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token", auto_error=False)

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

# Sync `def` on purpose (bcrypt + DB are blocking) — see the note at the top of main.py.
def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(database.get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    # Standard JWT Authentication (the only supported method)
    if not token:
        raise credentials_exception

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username = payload.get("sub")
        if username is None:
            raise credentials_exception
    except PyJWTError:
        raise credentials_exception

    user = db.query(models.User).filter(models.User.username == username).first()
    if user is None:
        raise credentials_exception
    return user

def get_admin_user(current_user: models.User = Depends(get_current_user)):
    if not current_user.is_admin and current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="The user doesn't have enough privileges"
        )
    return current_user

def get_parent_user(current_user: models.User = Depends(get_current_user)):
    if current_user.role != "parent" and current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User must be a parent or admin"
        )
    return current_user
