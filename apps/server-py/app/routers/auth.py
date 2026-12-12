from typing import Any

from fastapi import APIRouter, Depends, Header

from ..errors import ApiError
from ..services.auth_service import (
    get_user_from_token,
    login_user,
    provision_school_admin,
    register_user,
    to_public_user,
)
from ..models.schemas import LoginRequest, RegisterRequest, SchoolAdminCreateRequest
from ..services.billing_service import verify_school_admin_key

router = APIRouter(prefix="/auth", tags=["auth"])


def get_current_user(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    if not authorization or not authorization.startswith("Bearer "):
        raise ApiError(401, "Missing or invalid token", "UNAUTHORIZED")
    return get_user_from_token(authorization.split(" ", 1)[1].strip())


@router.post("/register", status_code=201)
def register(payload: RegisterRequest):
    return {"data": register_user(payload)}


@router.post("/login")
def login(payload: LoginRequest):
    return {"data": login_user(payload)}


@router.get("/me")
def me(current_user: dict[str, Any] = Depends(get_current_user)):
    return {"data": {"user": to_public_user(current_user)}}


@router.post("/admin/school", status_code=201)
def provision_school(
    payload: SchoolAdminCreateRequest,
    x_school_admin_key: str | None = Header(default=None),
):
    verify_school_admin_key(x_school_admin_key)
    return {"data": provision_school_admin(payload)}
