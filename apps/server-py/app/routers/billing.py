from typing import Any

from fastapi import APIRouter, Depends, Response

from ..errors import ApiError
from ..models.schemas import (
    AirtelPaymentRequest,
    MoMoPaymentRequest,
    PaymentCreateRequest,
    SchoolCodeCreateRequest,
    SchoolCodeRequest,
)
from ..services import billing_service
from .auth import get_current_user

router = APIRouter(prefix="/billing", tags=["billing"])


def require_school_admin(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    if current_user.get("role") != "admin" or not current_user.get("schoolName"):
        raise ApiError(403, "School administrator access required", "FORBIDDEN")
    return current_user


@router.get("/status")
def billing_status(current_user: dict[str, Any] = Depends(get_current_user)):
    return {"data": billing_service.get_billing_status(current_user["id"])}


@router.post("/school-code")
def redeem_school_code(
    payload: SchoolCodeRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    return {"data": billing_service.apply_school_code(current_user["id"], payload.code)}


@router.post("/payments")
def create_payment(
    payload: PaymentCreateRequest,
    response: Response,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    result = billing_service.create_monthly_payment(
        current_user["id"], payload.provider, payload.phone
    )
    if result["initiation"] == "submitted":
        response.status_code = 201
    return {"data": result}


@router.get("/payments/{payment_id}")
def check_payment(
    payment_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    return {"data": billing_service.refresh_monthly_payment(current_user["id"], payment_id)}


@router.post("/admin/school-codes", status_code=201)
def create_school_code(
    payload: SchoolCodeCreateRequest,
    current_user: dict[str, Any] = Depends(require_school_admin),
):
    return {
        "data": billing_service.create_school_code(
            current_user["schoolName"],
            payload.expiresAt,
            payload.maxUses,
        )
    }


@router.get("/admin/school-codes")
def list_school_codes(current_user: dict[str, Any] = Depends(require_school_admin)):
    return {"data": billing_service.list_school_codes(current_user["schoolName"])}


@router.post("/admin/school-codes/{code_id}/deactivate")
def deactivate_school_code(
    code_id: str,
    current_user: dict[str, Any] = Depends(require_school_admin),
):
    return {"data": billing_service.deactivate_school_code(code_id, current_user["schoolName"])}


@router.post("/momo/pay")
def pay_momo(
    payload: MoMoPaymentRequest,
    response: Response,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    result = billing_service.create_monthly_payment(current_user["id"], "mtn", payload.phone)
    if result["initiation"] == "submitted":
        response.status_code = 201
    return {"data": result}


@router.post("/airtel/pay")
def pay_airtel(
    payload: AirtelPaymentRequest,
    response: Response,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    result = billing_service.create_monthly_payment(current_user["id"], "airtel", payload.phone)
    if result["initiation"] == "submitted":
        response.status_code = 201
    return {"data": result}


@router.post("/school-code/redeem")
def redeem_school_code_alias(
    payload: SchoolCodeRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    return {"data": billing_service.apply_school_code(current_user["id"], payload.code)}
