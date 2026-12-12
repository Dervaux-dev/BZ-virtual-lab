import hmac
import math
import secrets
from datetime import datetime, timezone
from typing import Any

from ..config import settings
from ..errors import (
    ApiError,
    GatewayRejectedError,
    GatewayUnavailableError,
    PendingPaymentExistsError,
)
from . import payment_providers
from .store import get_store


def to_public_payment(payment: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": payment["id"],
        "provider": payment["provider"],
        "status": payment["status"],
        "createdAt": payment["createdAt"],
    }


def _active_paid_until(value: str | None) -> str | None:
    if not value:
        return None
    try:
        expires = datetime.fromisoformat(value)
    except ValueError:
        return None
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    return value if expires > datetime.now(timezone.utc) else None


def get_billing_status(user_id: str) -> dict[str, Any]:
    store = get_store()
    access = store.get_access_status(user_id)
    paid_until = _active_paid_until(access.get("paidUntil"))
    trial_ends_at = _active_paid_until(access.get("trialEndsAt"))
    trial_days_remaining = 0
    if trial_ends_at:
        expires = datetime.fromisoformat(trial_ends_at)
        if expires.tzinfo is None:
            expires = expires.replace(tzinfo=timezone.utc)
        seconds_left = (expires - datetime.now(timezone.utc)).total_seconds()
        trial_days_remaining = max(1, math.ceil(seconds_left / 86400))
    on_trial = bool(trial_ends_at)
    pending_payment = store.find_pending_payment(user_id)
    return {
        "hasAccess": bool(access.get("schoolName") or paid_until or on_trial),
        "method": (
            "school"
            if access.get("schoolName")
            else "subscription"
            if paid_until
            else "trial"
            if on_trial
            else None
        ),
        "schoolName": access.get("schoolName"),
        "paidUntil": paid_until,
        "trialEndsAt": trial_ends_at,
        "onTrial": on_trial,
        "trialDaysRemaining": trial_days_remaining,
        "pendingPayment": to_public_payment(pending_payment) if pending_payment else None,
    }


def create_school_code(
    school_name: str,
    expires_at: str | None = None,
    max_uses: int | None = None,
) -> dict[str, Any]:
    return get_store().create_school_code(
        school_name.strip(),
        f"BZ-{secrets.token_hex(12).upper()}",
        expires_at,
        max_uses,
    )


def list_school_codes(school_name: str) -> list[dict[str, Any]]:
    return get_store().list_school_codes(school_name)


def deactivate_school_code(code_id: str, school_name: str) -> dict[str, Any]:
    code = get_store().deactivate_school_code(code_id)
    if not code:
        raise ApiError(404, "School access code not found", "NOT_FOUND")
    if code["schoolName"] != school_name:
        raise ApiError(403, "You cannot manage another school’s access code", "FORBIDDEN")
    return code


def apply_school_code(user_id: str, value: str) -> dict[str, Any]:
    store = get_store()
    if store.find_pending_payment(user_id):
        raise ApiError(
            409,
            "Check or resolve the pending payment before applying a school access code",
            "PAYMENT_PENDING",
        )
    code = store.find_active_school_code(value.strip().upper())
    if not code:
        raise ApiError(400, "The school access code is invalid or inactive", "INVALID_SCHOOL_CODE")
    store.assign_school_code(user_id, code["id"])
    return get_billing_status(user_id)


def verify_school_admin_key(supplied_key: str | None) -> None:
    if not settings.school_admin_api_key:
        raise ApiError(503, "School code administration is not configured", "ADMIN_API_UNAVAILABLE")
    if not supplied_key:
        raise ApiError(401, "Missing school administrator key", "UNAUTHORIZED")
    if not hmac.compare_digest(settings.school_admin_api_key, supplied_key):
        raise ApiError(401, "Invalid school administrator key", "UNAUTHORIZED")


def create_monthly_payment(user_id: str, provider: str, phone: str) -> dict[str, Any]:
    store = get_store()
    status = get_billing_status(user_id)
    if status["hasAccess"]:
        raise ApiError(409, "Your account already has access", "ACCESS_ALREADY_ACTIVE")
    if status["pendingPayment"]:
        return {
            "payment": status["pendingPayment"],
            "initiation": "existing",
            "message": "A payment request is already pending. Check its status before starting another.",
        }

    payment_providers.assert_provider_configured(provider)
    normalized_phone = payment_providers.normalize_rwanda_phone(phone)
    try:
        payment = store.create_payment(user_id, provider, normalized_phone)
    except PendingPaymentExistsError as error:
        pending = store.find_pending_payment(user_id)
        if not pending:
            raise error
        return {
            "payment": to_public_payment(pending),
            "initiation": "existing",
            "message": "A payment request is already pending. Check its status before starting another.",
        }

    try:
        payment_providers.initiate_payment(payment)
        return {
            "payment": to_public_payment(payment),
            "initiation": "submitted",
            "message": "Approve the payment request on your phone, then check its status here.",
        }
    except GatewayRejectedError as error:
        store.mark_payment_failed(payment["id"])
        return {
            "payment": {**to_public_payment(payment), "status": "failed"},
            "initiation": "rejected",
            "message": str(error),
        }
    except GatewayUnavailableError as error:
        return {
            "payment": to_public_payment(payment),
            "initiation": "unknown",
            "message": "The request could not be confirmed. Check this payment status before trying again.",
        }


def refresh_monthly_payment(user_id: str, payment_id: str) -> dict[str, Any]:
    store = get_store()
    payment = store.find_payment_by_id(payment_id, user_id)
    if not payment:
        raise ApiError(404, "Payment not found", "NOT_FOUND")
    if payment["status"] != "pending":
        return {"payment": to_public_payment(payment), "paidUntil": None}

    try:
        provider_status = payment_providers.get_payment_status(payment)
    except (GatewayUnavailableError, GatewayRejectedError) as error:
        raise ApiError(503, str(error), "PAYMENT_STATUS_UNAVAILABLE") from error

    if provider_status == "failed":
        store.mark_payment_failed(payment_id)
        return {"payment": {**to_public_payment(payment), "status": "failed"}, "paidUntil": None}
    if provider_status == "successful":
        completion = store.complete_payment(payment_id)
        if not completion:
            raise ApiError(409, "Payment can no longer be completed", "PAYMENT_NOT_COMPLETABLE")
        return {
            "payment": to_public_payment(completion["payment"]),
            "paidUntil": completion["paidUntil"],
        }
    return {"payment": to_public_payment(payment), "paidUntil": None}
