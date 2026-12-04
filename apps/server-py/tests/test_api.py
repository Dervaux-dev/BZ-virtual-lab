from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app
from app.services import payment_providers
from app.services.store import MemoryStore, get_store, set_store

client = TestClient(app)


def expire_trial(user_id):
    past = (datetime.now(timezone.utc) - timedelta(seconds=1)).isoformat()
    get_store().start_trial(user_id, past)


@pytest.fixture(autouse=True)
def fresh_store():
    set_store(MemoryStore())
    yield
    set_store(None)


def register(name="Rwanda Student", email="student@kigali.rw", password="strongPassword123", school_code=None):
    payload = {"name": name, "email": email, "password": password}
    if school_code:
        payload["schoolCode"] = school_code
    response = client.post("/api/auth/register", json=payload)
    assert response.status_code == 201
    return response.json()["data"]


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def school_user():
    code = get_store().create_school_code("Kigali Science Academy", "REB-2026-LAB")
    return register(school_code=code["code"]), code


def test_health_and_catalog():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["data"]["backend"] == "fastapi"

    subjects = client.get("/api/catalog/subjects")
    assert subjects.status_code == 200
    assert len(subjects.json()["data"]) == 3

    items = client.get("/api/catalog/items?subject=chemistry")
    assert items.status_code == 200
    assert len(items.json()["data"]) > 0
    assert all(item["subject"] == "chemistry" for item in items.json()["data"])

    invalid = client.get("/api/catalog/items?subject=geology")
    assert invalid.status_code == 400
    assert invalid.json()["error"]["code"] == "INVALID_SUBJECT"


def test_auth_flow():
    data = register()
    assert data["user"]["role"] == "student"
    assert data["user"]["createdAt"]

    duplicate = client.post(
        "/api/auth/register",
        json={"name": "Duplicate", "email": "student@kigali.rw", "password": "strongPassword123"},
    )
    assert duplicate.status_code == 409
    assert duplicate.json()["error"]["code"] == "EMAIL_TAKEN"

    logged_in = client.post(
        "/api/auth/login",
        json={"email": "student@kigali.rw", "password": "strongPassword123"},
    )
    assert logged_in.status_code == 200

    me = client.get("/api/auth/me", headers=auth_headers(data["token"]))
    assert me.status_code == 200
    assert me.json()["data"]["user"]["name"] == "Rwanda Student"

    unauthorized = client.get("/api/auth/me")
    assert unauthorized.status_code == 401

    bad_login = client.post(
        "/api/auth/login",
        json={"email": "student@kigali.rw", "password": "wrong-password"},
    )
    assert bad_login.status_code == 401


def test_school_access_and_science_experiment():
    data, code = school_user()
    headers = auth_headers(data["token"])

    status = client.get("/api/billing/status", headers=headers)
    assert status.json()["data"] == {
        "hasAccess": True,
        "method": "school",
        "schoolName": "Kigali Science Academy",
        "paidUntil": None,
        "trialEndsAt": None,
        "onTrial": False,
        "trialDaysRemaining": 0,
        "pendingPayment": None,
    }

    payload = {
        "name": "Titration Lab",
        "subject": "chemistry",
        "items": [
            {
                "id": "b1",
                "typeId": "beaker",
                "label": "Acid Beaker",
                "position": {"x": 100, "y": 100},
                "rotation": 0,
                "props": {"contents": "hydrochloric-acid", "volume": 50},
            },
            {
                "id": "b2",
                "typeId": "beaker",
                "label": "Base Beaker",
                "position": {"x": 200, "y": 100},
                "rotation": 0,
                "props": {"contents": "sodium-hydroxide", "volume": 50},
            },
        ],
        "connections": [],
    }
    created = client.post("/api/experiments", json=payload, headers=headers)
    assert created.status_code == 201
    experiment_id = created.json()["data"]["id"]

    run = client.post(f"/api/experiments/{experiment_id}/run", headers=headers)
    assert run.status_code == 200
    ph = next(r for r in run.json()["data"]["readings"] if r["label"] == "Mixture pH")
    assert ph["value"] == "7.00"

    renamed = client.patch(
        f"/api/experiments/{experiment_id}", json={"name": "Neutralisation"}, headers=headers
    )
    assert renamed.status_code == 200
    assert renamed.json()["data"]["name"] == "Neutralisation"

    listed = client.get("/api/experiments", headers=headers)
    assert len(listed.json()["data"]) == 1

    deleted = client.delete(f"/api/experiments/{experiment_id}", headers=headers)
    assert deleted.status_code == 204

    assert client.get(f"/api/experiments/{experiment_id}", headers=headers).status_code == 404

    get_store().deactivate_school_code(code["id"])
    assert client.get("/api/billing/status", headers=headers).json()["data"]["hasAccess"] is False


def test_experiments_require_access():
    data = register(email="unpaid@kigali.rw")
    headers = auth_headers(data["token"])

    trial = client.get("/api/billing/status", headers=headers).json()["data"]
    assert trial["onTrial"] is True
    assert trial["method"] == "trial"
    assert trial["trialDaysRemaining"] >= max(1, settings.trial_days - 1)

    assert client.get("/api/experiments", headers=headers).status_code == 200

    expire_trial(data["user"]["id"])
    response = client.get("/api/experiments", headers=headers)
    assert response.status_code == 402
    assert response.json()["error"]["code"] == "SUBSCRIPTION_REQUIRED"


def test_school_code_admin_and_redeem(monkeypatch):
    monkeypatch.setattr(settings, "school_admin_api_key", "test-admin-key")
    unauthorized = client.post("/api/billing/admin/school-codes", json={"schoolName": "Kigali School"})
    assert unauthorized.status_code == 401

    created = client.post(
        "/api/billing/admin/school-codes",
        json={"schoolName": "Kigali School"},
        headers={"X-School-Admin-Key": "test-admin-key"},
    )
    assert created.status_code == 201
    code = created.json()["data"]
    assert code["code"].startswith("BZ-")

    data = register(email="redeem@kigali.rw")
    headers = auth_headers(data["token"])
    expire_trial(data["user"]["id"])
    applied = client.post("/api/billing/school-code", json={"code": code["code"].lower()}, headers=headers)
    assert applied.status_code == 200
    assert applied.json()["data"]["schoolName"] == "Kigali School"

    deactivated = client.post(
        f"/api/billing/admin/school-codes/{code['id']}/deactivate",
        headers={"X-School-Admin-Key": "test-admin-key"},
    )
    assert deactivated.status_code == 200
    assert client.get("/api/billing/status", headers=headers).json()["data"]["hasAccess"] is False


def test_mobile_money_payment_flow(monkeypatch):
    monkeypatch.setattr(payment_providers, "provider_configured", lambda provider: True)
    monkeypatch.setattr(payment_providers, "initiate_payment", lambda payment: None)
    monkeypatch.setattr(payment_providers, "get_payment_status", lambda payment: "successful")

    data = register(email="momo@kigali.rw")
    headers = auth_headers(data["token"])
    expire_trial(data["user"]["id"])

    payment = client.post(
        "/api/billing/payments",
        json={"provider": "mtn", "phone": "078 123 4567"},
        headers=headers,
    )
    assert payment.status_code == 201
    result = payment.json()["data"]
    assert result["initiation"] == "submitted"
    assert result["payment"]["status"] == "pending"

    pending = client.get("/api/billing/status", headers=headers).json()["data"]
    assert pending["pendingPayment"]["id"] == result["payment"]["id"]

    checked = client.get(f"/api/billing/payments/{result['payment']['id']}", headers=headers)
    assert checked.status_code == 200
    assert checked.json()["data"]["payment"]["status"] == "successful"
    assert checked.json()["data"]["paidUntil"]

    status = client.get("/api/billing/status", headers=headers).json()["data"]
    assert status["hasAccess"] is True
    assert status["method"] == "subscription"

    second = client.post(
        "/api/billing/payments",
        json={"provider": "airtel", "phone": "+250781234567"},
        headers=headers,
    )
    assert second.status_code == 409


def test_phone_number_normalization():
    assert payment_providers.normalize_rwanda_phone("078 123 4567") == "250781234567"
    assert payment_providers.normalize_rwanda_phone("+250 78 123 4567") == "250781234567"
    for value in ("078123456", "+256 78 123 4567"):
        with pytest.raises(Exception, match="valid Rwandan mobile number"):
            payment_providers.normalize_rwanda_phone(value)
