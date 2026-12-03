import base64
import re
import time
from typing import Any

import httpx

from ..config import settings
from ..errors import ApiError, GatewayRejectedError, GatewayUnavailableError


_token_cache: dict[str, dict[str, Any]] = {}


def provider_configured(provider: str) -> bool:
    if provider == "mtn":
        return bool(
            settings.mtn_momo_subscription_key
            and settings.mtn_momo_api_user
            and settings.mtn_momo_api_key
        )
    return bool(settings.airtel_money_client_id and settings.airtel_money_client_secret)


def assert_provider_configured(provider: str) -> None:
    if not provider_configured(provider):
        label = "MTN MoMo" if provider == "mtn" else "Airtel Money"
        raise ApiError(503, f"{label} is not configured", "PAYMENT_PROVIDER_UNAVAILABLE")


def normalize_rwanda_phone(phone: str) -> str:
    digits = re.sub(r"[\s()+-]", "", phone)
    if digits.startswith("00"):
        digits = digits[2:]
    international = f"250{digits[1:]}" if digits.startswith("0") else digits
    if not re.fullmatch(r"2507\d{8}", international):
        raise ApiError(400, "Enter a valid Rwandan mobile number", "INVALID_PHONE_NUMBER")
    return international


def _base_url(provider: str) -> str:
    url = (
        settings.mtn_momo_base_url
        if provider == "mtn"
        else settings.airtel_money_base_url
    )
    return url.rstrip("/")


def _provider_request(
    method: str,
    url: str,
    headers: dict[str, str],
    body: dict[str, Any] | None = None,
    operation: str = "initiate",
) -> dict[str, Any]:
    try:
        response = httpx.request(
            method,
            url,
            headers=headers,
            json=body,
            timeout=settings.payment_request_timeout_seconds,
        )
    except httpx.RequestError as error:
        raise GatewayUnavailableError("Could not reach the payment provider") from error

    if not response.is_success:
        if operation == "initiate" and 400 <= response.status_code < 500:
            raise GatewayRejectedError("The payment provider rejected the payment request")
        raise GatewayUnavailableError("The payment provider could not process the request")
    if response.status_code in (202, 204) or not response.content:
        return {}
    try:
        payload = response.json()
    except ValueError as error:
        raise GatewayUnavailableError("The payment provider returned an unreadable response") from error
    if not isinstance(payload, dict):
        raise GatewayUnavailableError("The payment provider returned an unreadable response")
    return payload


def _bearer_token(provider: str) -> str:
    cached = _token_cache.get(provider)
    if cached and cached["expiresAt"] > time.time() + 30:
        return str(cached["value"])

    if provider == "mtn":
        credentials = base64.b64encode(
            f"{settings.mtn_momo_api_user}:{settings.mtn_momo_api_key}".encode("utf-8")
        ).decode("ascii")
        response = _provider_request(
            "POST",
            f"{_base_url(provider)}/collection/token/",
            {
                "Authorization": f"Basic {credentials}",
                "Ocp-Apim-Subscription-Key": settings.mtn_momo_subscription_key,
                "Content-Type": "application/json",
            },
            {},
        )
    else:
        response = _provider_request(
            "POST",
            f"{_base_url(provider)}/auth/oauth2/token",
            {"Content-Type": "application/json", "Accept": "application/json"},
            {
                "client_id": settings.airtel_money_client_id,
                "client_secret": settings.airtel_money_client_secret,
                "grant_type": "client_credentials",
                "scope": "payments",
                "country": "RW",
                "currency": "RWF",
            },
        )

    token = response.get("access_token")
    if not isinstance(token, str) or not token:
        raise GatewayUnavailableError("The payment provider did not return an access token")
    expires_in = response.get("expires_in", 300)
    if not isinstance(expires_in, (int, float)):
        expires_in = 300
    _token_cache[provider] = {"value": token, "expiresAt": time.time() + expires_in}
    return token


def initiate_payment(payment: dict[str, Any]) -> None:
    assert_provider_configured(payment["provider"])
    phone = normalize_rwanda_phone(payment["phone"])
    token = _bearer_token(payment["provider"])
    payment_id = payment["id"]

    if payment["provider"] == "mtn":
        _provider_request(
            "POST",
            f"{_base_url('mtn')}/collection/v1_0/requesttopay",
            {
                "Authorization": f"Bearer {token}",
                "X-Reference-Id": payment_id,
                "X-Target-Environment": settings.mtn_momo_target_environment,
                "Ocp-Apim-Subscription-Key": settings.mtn_momo_subscription_key,
                "Content-Type": "application/json",
            },
            {
                "amount": "1000",
                "currency": "RWF",
                "externalId": payment_id,
                "payer": {"partyIdType": "MSISDN", "partyId": phone},
                "payerMessage": "BZ Virtual Lab monthly subscription",
                "payeeNote": "BZ Virtual Lab monthly subscription",
            },
        )
        return

    _provider_request(
        "POST",
        f"{_base_url('airtel')}/merchant/v1/payments/",
        {
            "Authorization": f"Bearer {token}",
            "X-Country": "RW",
            "X-Currency": "RWF",
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        {
            "reference": "BZ Virtual Lab monthly subscription",
            "subscriber": {"country": "RW", "currency": "RWF", "msisdn": phone},
            "transaction": {"amount": 1000, "country": "RW", "currency": "RWF", "id": payment_id},
        },
    )


def _parse_status(value: Any) -> str:
    if not isinstance(value, str):
        return "pending"
    status = value.upper()
    if status in {"SUCCESSFUL", "TS"}:
        return "successful"
    if status in {"FAILED", "TF"}:
        return "failed"
    return "pending"


def get_payment_status(payment: dict[str, Any]) -> str:
    assert_provider_configured(payment["provider"])
    token = _bearer_token(payment["provider"])

    if payment["provider"] == "mtn":
        response = _provider_request(
            "GET",
            f"{_base_url('mtn')}/collection/v1_0/requesttopay/{payment['id']}",
            {
                "Authorization": f"Bearer {token}",
                "X-Target-Environment": settings.mtn_momo_target_environment,
                "Ocp-Apim-Subscription-Key": settings.mtn_momo_subscription_key,
            },
            operation="status",
        )
        return _parse_status(response.get("status"))

    response = _provider_request(
        "GET",
        f"{_base_url('airtel')}/standard/v1/payments/{payment['id']}",
        {
            "Authorization": f"Bearer {token}",
            "X-Country": "RW",
            "X-Currency": "RWF",
            "Accept": "application/json",
        },
        operation="status",
    )
    data = response.get("data")
    if not isinstance(data, dict):
        return "pending"
    transaction = data.get("transaction")
    if not isinstance(transaction, dict):
        return "pending"
    return _parse_status(transaction.get("status"))
