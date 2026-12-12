from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
from jose import JWTError, jwt

from ..config import settings
from ..errors import ApiError
from .store import get_store


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password[:72].encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password[:72].encode("utf-8"), hashed_password.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def create_access_token(data: dict[str, Any]) -> str:
    payload = data.copy()
    payload["exp"] = datetime.now(timezone.utc) + timedelta(days=settings.jwt_expires_days)
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")


def decode_token(token: str) -> dict[str, Any] | None:
    try:
        return jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
    except JWTError:
        return None


def to_public_user(user: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "role": user["role"],
        "subjects": user.get("subjects", []),
        "schoolName": user.get("schoolName"),
        "createdAt": user["createdAt"],
    }


def register_user(payload: Any) -> dict[str, Any]:
    store = get_store()
    email = payload.email.lower().strip()
    if store.find_user_by_email(email):
        raise ApiError(409, "An account with this email already exists", "EMAIL_TAKEN")

    school_code_id = None
    if payload.schoolCode:
        school_code = store.find_active_school_code(payload.schoolCode)
        if not school_code:
            raise ApiError(400, "The school access code is invalid or inactive", "INVALID_SCHOOL_CODE")
        school_code_id = school_code["id"]

    user = store.create_user(
        name=payload.name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        role="student",
        subjects=[],
        school_name=None,
        school_code_id=school_code_id,
    )
    if not school_code_id and settings.trial_days > 0:
        trial_ends_at = (datetime.now(timezone.utc) + timedelta(days=settings.trial_days)).isoformat()
        store.start_trial(user["id"], trial_ends_at)
    return {"user": to_public_user(user), "token": create_access_token({"sub": user["id"]})}


def provision_school_admin(payload: Any) -> dict[str, Any]:
    store = get_store()
    email = payload.email.lower().strip()
    if store.find_user_by_email(email):
        raise ApiError(409, "An account with this email already exists", "EMAIL_TAKEN")
    user = store.create_user(
        name=payload.name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        role="admin",
        subjects=[],
        school_name=payload.schoolName.strip(),
    )
    return {"user": to_public_user(user), "token": create_access_token({"sub": user["id"]})}


def login_user(payload: Any) -> dict[str, Any]:
    store = get_store()
    user = store.find_user_by_email(payload.email.lower().strip())
    if not user or not verify_password(payload.password, user["passwordHash"]):
        raise ApiError(401, "Invalid email or password", "INVALID_CREDENTIALS")
    return {"user": to_public_user(user), "token": create_access_token({"sub": user["id"]})}


def get_user_from_token(token: str) -> dict[str, Any]:
    payload = decode_token(token)
    if not payload or not payload.get("sub"):
        raise ApiError(401, "Invalid token", "UNAUTHORIZED")
    user = get_store().find_user_by_id(str(payload["sub"]))
    if not user:
        raise ApiError(401, "User not found", "UNAUTHORIZED")
    return user
