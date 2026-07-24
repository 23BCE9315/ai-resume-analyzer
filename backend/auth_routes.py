"""
auth_routes.py

Authentication endpoints: signup, login, get-current-user,
forgot-password, reset-password. Mounted onto the main FastAPI app
without altering any existing routes.

NOTE on forgot-password: this project has no email-sending service
configured (no SMTP/SendGrid/etc.), so the reset endpoint returns
the reset link directly in the API response rather than emailing it
- clearly marked as a development stand-in. Wiring real email
delivery later only requires replacing the dev_reset_link field's
usage in forgot_password() with an actual send-email call; nothing
else in this file needs to change.
"""

from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session

from database import get_db
from models import User
from auth_service import (
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token,
    generate_reset_token,
)

router = APIRouter(prefix="/auth", tags=["auth"])

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)


class SignupRequest(BaseModel):
    name: str
    email: EmailStr
    password: str
    confirm_password: str
    college: Optional[str] = None
    branch: Optional[str] = None
    year: Optional[str] = None
    phone: Optional[str] = None
    linkedin: Optional[str] = None
    github: Optional[str] = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str
    remember_me: bool = False


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str
    confirm_password: str


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    college: Optional[str] = None
    branch: Optional[str] = None
    year: Optional[str] = None
    phone: Optional[str] = None
    linkedin: Optional[str] = None
    github: Optional[str] = None
    theme: str
    accent_color: str

    class Config:
        from_attributes = True


class UpdateSettingsRequest(BaseModel):
    theme: Optional[str] = None
    accent_color: Optional[str] = None


class UpdateProfileRequest(BaseModel):
    name: Optional[str] = None
    college: Optional[str] = None
    branch: Optional[str] = None
    year: Optional[str] = None
    phone: Optional[str] = None
    linkedin: Optional[str] = None
    github: Optional[str] = None


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str
    confirm_password: str


def get_current_user(
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    credentials_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if not token:
        raise credentials_error

    payload = decode_access_token(token)
    if not payload:
        raise credentials_error

    user_id = payload.get("sub")
    if user_id is None:
        raise credentials_error

    user = db.query(User).filter(User.id == int(user_id)).first()
    if not user:
        raise credentials_error

    return user


def get_optional_current_user(
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> Optional[User]:
    if not token:
        return None
    payload = decode_access_token(token)
    if not payload:
        return None
    user_id = payload.get("sub")
    if user_id is None:
        return None
    return db.query(User).filter(User.id == int(user_id)).first()


@router.post("/signup")
def signup(payload: SignupRequest, db: Session = Depends(get_db)):
    if payload.password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match")

    if len(payload.password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")

    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="An account with this email already exists")

    user = User(
        name=payload.name,
        email=payload.email,
        hashed_password=hash_password(payload.password),
        college=payload.college,
        branch=payload.branch,
        year=payload.year,
        phone=payload.phone,
        linkedin=payload.linkedin,
        github=payload.github,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token({"sub": str(user.id)})

    return {
        "success": True,
        "access_token": token,
        "token_type": "bearer",
        "user": UserOut.model_validate(user),
    }


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()

    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Incorrect email or password")

    token = create_access_token({"sub": str(user.id)}, remember_me=payload.remember_me)

    return {
        "success": True,
        "access_token": token,
        "token_type": "bearer",
        "user": UserOut.model_validate(user),
    }


@router.get("/me")
def me(current_user: User = Depends(get_current_user)):
    return {
        "success": True,
        "user": UserOut.model_validate(current_user),
    }


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()

    if not user:
        return {
            "success": True,
            "message": "If an account with that email exists, a reset link has been generated.",
        }

    reset_token = generate_reset_token()
    user.reset_token = reset_token
    user.reset_token_expires = datetime.utcnow() + timedelta(hours=1)
    db.commit()

    return {
        "success": True,
        "message": "If an account with that email exists, a reset link has been generated.",
        "dev_reset_link": f"/reset-password?token={reset_token}",
    }


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    if payload.new_password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match")

    if len(payload.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")

    user = db.query(User).filter(User.reset_token == payload.token).first()

    if not user or not user.reset_token_expires or user.reset_token_expires < datetime.utcnow():
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")

    user.hashed_password = hash_password(payload.new_password)
    user.reset_token = None
    user.reset_token_expires = None
    db.commit()

    return {"success": True, "message": "Password has been reset successfully"}


@router.patch("/settings")
def update_settings(
    payload: UpdateSettingsRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.theme is not None:
        current_user.theme = payload.theme
    if payload.accent_color is not None:
        current_user.accent_color = payload.accent_color
    db.commit()
    db.refresh(current_user)

    return {
        "success": True,
        "user": UserOut.model_validate(current_user),
    }


@router.patch("/profile")
def update_profile(
    payload: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Edits the profile fields collected at signup (name, college,
    branch, year, phone, linkedin, github) — previously there was no
    way to change any of these after account creation. Only fields
    actually present in the request are updated; anything omitted
    (None) is left untouched.
    """
    if payload.name is not None:
        if not payload.name.strip():
            raise HTTPException(status_code=400, detail="Name cannot be empty")
        current_user.name = payload.name.strip()
    if payload.college is not None:
        current_user.college = payload.college.strip() or None
    if payload.branch is not None:
        current_user.branch = payload.branch.strip() or None
    if payload.year is not None:
        current_user.year = payload.year.strip() or None
    if payload.phone is not None:
        current_user.phone = payload.phone.strip() or None
    if payload.linkedin is not None:
        current_user.linkedin = payload.linkedin.strip() or None
    if payload.github is not None:
        current_user.github = payload.github.strip() or None

    db.commit()
    db.refresh(current_user)

    return {
        "success": True,
        "user": UserOut.model_validate(current_user),
    }


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Lets a logged-in user change their password by confirming the
    current one first — distinct from /forgot-password's token-based
    reset flow, which is for when they're locked out entirely.
    """
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")

    if payload.new_password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="New passwords do not match")

    if len(payload.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")

    if verify_password(payload.new_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="New password must be different from your current password")

    current_user.hashed_password = hash_password(payload.new_password)
    db.commit()

    return {"success": True, "message": "Password changed successfully"}


@router.delete("/delete-account")
def delete_account(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.delete(current_user)
    db.commit()
    return {"success": True, "message": "Account deleted"}