from __future__ import annotations

import calendar
import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from ..config import settings
from ..errors import PendingPaymentExistsError


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def add_one_month(value: str | None) -> str:
    now = datetime.now(timezone.utc)
    current = datetime.fromisoformat(value) if value else now
    if current.tzinfo is None:
        current = current.replace(tzinfo=timezone.utc)
    if value and current > now:
        start = current
    else:
        start = now
    total_months = start.year * 12 + start.month
    year, month_index = divmod(total_months, 12)
    month = month_index + 1
    last_day = calendar.monthrange(year, month)[1]
    return start.replace(year=year, month=month, day=min(start.day, last_day)).isoformat()


class DataStore:
    def find_user_by_email(self, email: str) -> dict[str, Any] | None:
        raise NotImplementedError

    def find_user_by_id(self, user_id: str) -> dict[str, Any] | None:
        raise NotImplementedError

    def create_user(self, **fields: Any) -> dict[str, Any]:
        raise NotImplementedError

    def find_active_school_code(self, code: str) -> dict[str, Any] | None:
        raise NotImplementedError

    def create_school_code(
        self,
        school_name: str,
        code: str,
        expires_at: str | None = None,
        max_uses: int | None = None,
    ) -> dict[str, Any]:
        raise NotImplementedError

    def list_school_codes(self, school_name: str) -> list[dict[str, Any]]:
        raise NotImplementedError

    def deactivate_school_code(self, code_id: str) -> dict[str, Any] | None:
        raise NotImplementedError

    def get_access_status(self, user_id: str) -> dict[str, Any]:
        raise NotImplementedError

    def assign_school_code(self, user_id: str, code_id: str) -> None:
        raise NotImplementedError

    def start_trial(self, user_id: str, trial_ends_at: str) -> None:
        raise NotImplementedError

    def create_payment(self, user_id: str, provider: str, phone: str) -> dict[str, Any]:
        raise NotImplementedError

    def find_payment_by_id(self, payment_id: str, user_id: str) -> dict[str, Any] | None:
        raise NotImplementedError

    def find_pending_payment(self, user_id: str) -> dict[str, Any] | None:
        raise NotImplementedError

    def mark_payment_failed(self, payment_id: str) -> None:
        raise NotImplementedError

    def complete_payment(self, payment_id: str) -> dict[str, Any] | None:
        raise NotImplementedError

    def list_experiments(self, owner_id: str) -> list[dict[str, Any]]:
        raise NotImplementedError

    def find_experiment(self, experiment_id: str, owner_id: str) -> dict[str, Any] | None:
        raise NotImplementedError

    def create_experiment(self, owner_id: str, fields: dict[str, Any]) -> dict[str, Any]:
        raise NotImplementedError

    def update_experiment(
        self, experiment_id: str, owner_id: str, patch: dict[str, Any]
    ) -> dict[str, Any] | None:
        raise NotImplementedError

    def delete_experiment(self, experiment_id: str, owner_id: str) -> bool:
        raise NotImplementedError


class MemoryStore(DataStore):
    def __init__(self, data_file: str | None = None):
        self.data_file = Path(data_file) if data_file else None
        self.users: dict[str, dict[str, Any]] = {}
        self.school_codes: dict[str, dict[str, Any]] = {}
        self.school_codes_by_code: dict[str, str] = {}
        self.access: dict[str, dict[str, Any]] = {}
        self.payments: dict[str, dict[str, Any]] = {}
        self.experiments: dict[str, dict[str, Any]] = {}
        self.paid_payments: set[str] = set()
        self._load()

    def _load(self) -> None:
        if not self.data_file or not self.data_file.exists():
            return
        try:
            data = json.loads(self.data_file.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return
        self.users = data.get("users", {})
        self.school_codes = data.get("school_codes", {})
        self.school_codes_by_code = data.get("school_codes_by_code", {})
        self.access = data.get("access", {})
        self.payments = data.get("payments", {})
        self.experiments = data.get("experiments", {})
        self.paid_payments = set(data.get("paid_payments", []))

    def _save(self) -> None:
        if not self.data_file:
            return
        payload = {
            "users": self.users,
            "school_codes": self.school_codes,
            "school_codes_by_code": self.school_codes_by_code,
            "access": self.access,
            "payments": self.payments,
            "experiments": self.experiments,
            "paid_payments": sorted(self.paid_payments),
        }
        self.data_file.parent.mkdir(parents=True, exist_ok=True)
        self.data_file.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    def find_user_by_email(self, email: str) -> dict[str, Any] | None:
        normalized = email.lower()
        return next((user for user in self.users.values() if user["email"] == normalized), None)

    def find_user_by_id(self, user_id: str) -> dict[str, Any] | None:
        return self.users.get(user_id)

    def create_user(self, **fields: Any) -> dict[str, Any]:
        user = {
            "id": str(uuid.uuid4()),
            "name": fields["name"],
            "email": fields["email"].lower(),
            "passwordHash": fields["password_hash"],
            "role": fields.get("role", "student"),
            "subjects": fields.get("subjects", []),
            "schoolName": fields.get("school_name"),
            "schoolCodeId": fields.get("school_code_id"),
            "createdAt": now_iso(),
        }
        self.users[user["id"]] = user
        self.access[user["id"]] = {
            "schoolCodeId": user["schoolCodeId"],
            "paidUntil": None,
            "trialEndsAt": None,
        }
        self._save()
        return user

    def find_active_school_code(self, code: str) -> dict[str, Any] | None:
        code_id = self.school_codes_by_code.get(code.strip().upper())
        school_code = self.school_codes.get(code_id) if code_id else None
        if not school_code or not school_code["active"]:
            return None
        if school_code["expiresAt"] and datetime.fromisoformat(school_code["expiresAt"]) <= datetime.now(timezone.utc):
            return None
        used_count = sum(
            1 for access in self.access.values() if access.get("schoolCodeId") == school_code["id"]
        )
        if school_code["maxUses"] is not None and used_count >= school_code["maxUses"]:
            return None
        return {**school_code, "usedCount": used_count}

    def create_school_code(
        self,
        school_name: str,
        code: str,
        expires_at: str | None = None,
        max_uses: int | None = None,
    ) -> dict[str, Any]:
        school_code = {
            "id": str(uuid.uuid4()),
            "code": code.upper(),
            "schoolName": school_name,
            "active": True,
            "expiresAt": expires_at,
            "maxUses": max_uses,
            "usedCount": 0,
            "createdAt": now_iso(),
        }
        self.school_codes[school_code["id"]] = school_code
        self.school_codes_by_code[school_code["code"]] = school_code["id"]
        self._save()
        return school_code

    def list_school_codes(self, school_name: str) -> list[dict[str, Any]]:
        return sorted(
            (
                {
                    **code,
                    "usedCount": sum(
                        1
                        for access in self.access.values()
                        if access.get("schoolCodeId") == code["id"]
                    ),
                }
                for code in self.school_codes.values()
                if code["schoolName"] == school_name
            ),
            key=lambda code: code["createdAt"],
            reverse=True,
        )

    def deactivate_school_code(self, code_id: str) -> dict[str, Any] | None:
        school_code = self.school_codes.get(code_id)
        if not school_code:
            return None
        updated = {**school_code, "active": False}
        self.school_codes[code_id] = updated
        self._save()
        return updated

    def get_access_status(self, user_id: str) -> dict[str, Any]:
        access = self.access.get(user_id, {})
        school_code = self.school_codes.get(access.get("schoolCodeId"))
        valid_school_code = bool(
            school_code
            and school_code["active"]
            and (
                not school_code["expiresAt"]
                or datetime.fromisoformat(school_code["expiresAt"]) > datetime.now(timezone.utc)
            )
        )
        return {
            "schoolName": school_code["schoolName"] if valid_school_code else None,
            "paidUntil": access.get("paidUntil"),
            "trialEndsAt": access.get("trialEndsAt"),
        }

    def assign_school_code(self, user_id: str, code_id: str) -> None:
        access = self.access.get(user_id)
        if access is None:
            raise ValueError("Cannot assign school access to an unknown user")
        access["schoolCodeId"] = code_id
        self._save()

    def start_trial(self, user_id: str, trial_ends_at: str) -> None:
        access = self.access.get(user_id)
        if access is None:
            raise ValueError("Cannot start a trial for an unknown user")
        access["trialEndsAt"] = trial_ends_at
        self._save()

    def create_payment(self, user_id: str, provider: str, phone: str) -> dict[str, Any]:
        if self.find_pending_payment(user_id):
            raise PendingPaymentExistsError()
        payment = {
            "id": str(uuid.uuid4()),
            "userId": user_id,
            "provider": provider,
            "phone": phone,
            "status": "pending",
            "createdAt": now_iso(),
        }
        self.payments[payment["id"]] = payment
        self._save()
        return payment

    def find_payment_by_id(self, payment_id: str, user_id: str) -> dict[str, Any] | None:
        payment = self.payments.get(payment_id)
        return payment if payment and payment["userId"] == user_id else None

    def find_pending_payment(self, user_id: str) -> dict[str, Any] | None:
        pending = [
            payment
            for payment in self.payments.values()
            if payment["userId"] == user_id and payment["status"] == "pending"
        ]
        return sorted(pending, key=lambda payment: payment["createdAt"], reverse=True)[0] if pending else None

    def mark_payment_failed(self, payment_id: str) -> None:
        payment = self.payments.get(payment_id)
        if payment and payment["status"] == "pending":
            self.payments[payment_id] = {**payment, "status": "failed"}
            self._save()

    def complete_payment(self, payment_id: str) -> dict[str, Any] | None:
        payment = self.payments.get(payment_id)
        if not payment or payment["status"] == "failed":
            return None
        if payment_id not in self.paid_payments:
            access = self.access.get(payment["userId"])
            if access is None:
                raise ValueError("Cannot activate subscription for an unknown user")
            access["paidUntil"] = add_one_month(access.get("paidUntil"))
            self.paid_payments.add(payment_id)
            self.payments[payment_id] = {**payment, "status": "successful"}
            self._save()
        access = self.access.get(payment["userId"])
        return {
            "payment": self.payments[payment_id],
            "paidUntil": access["paidUntil"] if access else None,
        }

    def list_experiments(self, owner_id: str) -> list[dict[str, Any]]:
        experiments = [item for item in self.experiments.values() if item["ownerId"] == owner_id]
        return sorted(experiments, key=lambda item: item["updatedAt"], reverse=True)

    def find_experiment(self, experiment_id: str, owner_id: str) -> dict[str, Any] | None:
        experiment = self.experiments.get(experiment_id)
        return experiment if experiment and experiment["ownerId"] == owner_id else None

    def create_experiment(self, owner_id: str, fields: dict[str, Any]) -> dict[str, Any]:
        timestamp = now_iso()
        experiment = {
            "id": str(uuid.uuid4()),
            "ownerId": owner_id,
            "name": fields["name"],
            "subject": fields["subject"],
            "items": fields.get("items", []),
            "connections": fields.get("connections", []),
            "createdAt": timestamp,
            "updatedAt": timestamp,
        }
        self.experiments[experiment["id"]] = experiment
        self._save()
        return experiment

    def update_experiment(
        self, experiment_id: str, owner_id: str, patch: dict[str, Any]
    ) -> dict[str, Any] | None:
        existing = self.find_experiment(experiment_id, owner_id)
        if not existing:
            return None
        updated = {
            **existing,
            "name": patch.get("name", existing["name"]),
            "subject": patch.get("subject", existing["subject"]),
            "items": patch.get("items", existing["items"]),
            "connections": patch.get("connections", existing["connections"]),
            "updatedAt": now_iso(),
        }
        self.experiments[experiment_id] = updated
        self._save()
        return updated

    def delete_experiment(self, experiment_id: str, owner_id: str) -> bool:
        experiment = self.find_experiment(experiment_id, owner_id)
        if not experiment:
            return False
        del self.experiments[experiment_id]
        self._save()
        return True


class PostgresStore(DataStore):
    def __init__(self, database_url: str):
        self.database_url = database_url

    def _connect(self):
        try:
            import psycopg
            from psycopg.rows import dict_row
        except ImportError as error:
            raise RuntimeError(
                "DATABASE_URL is set but psycopg is not installed; install the Python requirements"
            ) from error
        return psycopg.connect(self.database_url, row_factory=dict_row)

    @staticmethod
    def _iso(value: Any) -> str | None:
        if value is None:
            return None
        if isinstance(value, str):
            return value
        return value.isoformat()

    @staticmethod
    def _user(row: dict[str, Any]) -> dict[str, Any]:
        return {
            "id": str(row["id"]),
            "name": row["name"],
            "email": row["email"],
            "passwordHash": row["password_hash"],
            "role": row["role"],
            "subjects": row["subjects"] or [],
            "schoolName": row.get("school_name"),
            "schoolCodeId": str(row["school_code_id"]) if row["school_code_id"] else None,
            "createdAt": PostgresStore._iso(row["created_at"]) or "",
        }

    @staticmethod
    def _school_code(row: dict[str, Any]) -> dict[str, Any]:
        return {
            "id": str(row["id"]),
            "code": row["code"],
            "schoolName": row["school_name"],
            "active": row["active"],
            "expiresAt": PostgresStore._iso(row["expires_at"]),
            "maxUses": row["max_uses"],
            "usedCount": 0,
            "createdAt": PostgresStore._iso(row["created_at"]) or "",
        }

    @staticmethod
    def _payment(row: dict[str, Any]) -> dict[str, Any]:
        return {
            "id": str(row["id"]),
            "userId": str(row["user_id"]),
            "provider": row["provider"],
            "phone": row["phone"],
            "status": row["status"],
            "createdAt": PostgresStore._iso(row["created_at"]) or "",
        }

    @staticmethod
    def _experiment(row: dict[str, Any]) -> dict[str, Any]:
        return {
            "id": str(row["id"]),
            "ownerId": str(row["owner_id"]),
            "name": row["name"],
            "subject": row["subject"],
            "items": row["items"] or [],
            "connections": row["connections"] or [],
            "createdAt": PostgresStore._iso(row["created_at"]) or "",
            "updatedAt": PostgresStore._iso(row["updated_at"]) or "",
        }

    def init_schema(self) -> None:
        schema = Path(__file__).resolve().parents[1] / "db" / "schema.sql"
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute(schema.read_text(encoding="utf-8"))

    def find_user_by_email(self, email: str) -> dict[str, Any] | None:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute("SELECT * FROM users WHERE email = %s", (email.lower(),))
            row = cursor.fetchone()
            return self._user(row) if row else None

    def find_user_by_id(self, user_id: str) -> dict[str, Any] | None:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute("SELECT * FROM users WHERE id = %s", (user_id,))
            row = cursor.fetchone()
            return self._user(row) if row else None

    def create_user(self, **fields: Any) -> dict[str, Any]:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO users (name, email, password_hash, role, subjects, school_name, school_code_id)
                VALUES (%s, %s, %s, %s, %s::jsonb, %s, %s)
                RETURNING *
                """,
                (
                    fields["name"],
                    fields["email"].lower(),
                    fields["password_hash"],
                    fields.get("role", "student"),
                    json.dumps(fields.get("subjects", [])),
                    fields.get("school_name"),
                    fields.get("school_code_id"),
                ),
            )
            return self._user(cursor.fetchone())

    def find_active_school_code(self, code: str) -> dict[str, Any] | None:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT sc.*, COUNT(u.id)::int AS used_count
                FROM school_codes sc
                LEFT JOIN users u ON u.school_code_id = sc.id
                WHERE sc.code = %s AND sc.active = TRUE
                GROUP BY sc.id
                """,
                (code.strip().upper(),),
            )
            row = cursor.fetchone()
            if not row:
                return None
            if row["expires_at"] and row["expires_at"] <= datetime.now(timezone.utc):
                return None
            if row["max_uses"] is not None and row["used_count"] >= row["max_uses"]:
                return None
            return {**self._school_code(row), "usedCount": row["used_count"]}

    def create_school_code(
        self,
        school_name: str,
        code: str,
        expires_at: str | None = None,
        max_uses: int | None = None,
    ) -> dict[str, Any]:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO school_codes (school_name, code, expires_at, max_uses)
                VALUES (%s, %s, %s, %s)
                RETURNING *
                """,
                (school_name, code.upper(), expires_at, max_uses),
            )
            return self._school_code(cursor.fetchone())

    def list_school_codes(self, school_name: str) -> list[dict[str, Any]]:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT sc.*, COUNT(u.id)::int AS used_count
                FROM school_codes sc
                LEFT JOIN users u ON u.school_code_id = sc.id
                WHERE sc.school_name = %s
                GROUP BY sc.id
                ORDER BY sc.created_at DESC
                """,
                (school_name,),
            )
            return [
                {**self._school_code(row), "usedCount": row["used_count"]}
                for row in cursor.fetchall()
            ]

    def deactivate_school_code(self, code_id: str) -> dict[str, Any] | None:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute(
                "UPDATE school_codes SET active = FALSE WHERE id = %s RETURNING *",
                (code_id,),
            )
            row = cursor.fetchone()
            return self._school_code(row) if row else None

    def get_access_status(self, user_id: str) -> dict[str, Any]:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT u.paid_until, u.trial_ends_at, sc.school_name
                FROM users u
                LEFT JOIN school_codes sc ON sc.id = u.school_code_id
                    AND sc.active = TRUE
                    AND (sc.expires_at IS NULL OR sc.expires_at > NOW())
                WHERE u.id = %s
                """,
                (user_id,),
            )
            row = cursor.fetchone()
            if not row:
                return {"schoolName": None, "paidUntil": None, "trialEndsAt": None}
            return {
                "schoolName": row["school_name"],
                "paidUntil": self._iso(row["paid_until"]),
                "trialEndsAt": self._iso(row["trial_ends_at"]),
            }

    def assign_school_code(self, user_id: str, code_id: str) -> None:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute(
                "UPDATE users SET school_code_id = %s WHERE id = %s",
                (code_id, user_id),
            )

    def start_trial(self, user_id: str, trial_ends_at: str) -> None:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute(
                "UPDATE users SET trial_ends_at = %s WHERE id = %s",
                (trial_ends_at, user_id),
            )

    def create_payment(self, user_id: str, provider: str, phone: str) -> dict[str, Any]:
        with self._connect() as connection, connection.cursor() as cursor:
            try:
                cursor.execute(
                    """
                    INSERT INTO payments (user_id, provider, phone)
                    VALUES (%s, %s, %s)
                    RETURNING *
                    """,
                    (user_id, provider, phone),
                )
            except Exception as error:
                if getattr(error, "sqlstate", None) == "23505":
                    raise PendingPaymentExistsError() from error
                raise
            return self._payment(cursor.fetchone())

    def find_payment_by_id(self, payment_id: str, user_id: str) -> dict[str, Any] | None:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute(
                "SELECT * FROM payments WHERE id = %s AND user_id = %s",
                (payment_id, user_id),
            )
            row = cursor.fetchone()
            return self._payment(row) if row else None

    def find_pending_payment(self, user_id: str) -> dict[str, Any] | None:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT * FROM payments
                WHERE user_id = %s AND status = 'pending'
                ORDER BY created_at DESC
                LIMIT 1
                """,
                (user_id,),
            )
            row = cursor.fetchone()
            return self._payment(row) if row else None

    def mark_payment_failed(self, payment_id: str) -> None:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute(
                "UPDATE payments SET status = 'failed' WHERE id = %s AND status = 'pending'",
                (payment_id,),
            )

    def complete_payment(self, payment_id: str) -> dict[str, Any] | None:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute(
                "SELECT * FROM payments WHERE id = %s FOR UPDATE",
                (payment_id,),
            )
            payment = cursor.fetchone()
            if not payment or payment["status"] == "failed":
                return None
            if payment["status"] != "successful":
                cursor.execute(
                    "SELECT paid_until FROM users WHERE id = %s",
                    (payment["user_id"],),
                )
                profile = cursor.fetchone()
                paid_until = add_one_month(self._iso(profile["paid_until"]))
                cursor.execute(
                    "UPDATE users SET paid_until = %s WHERE id = %s",
                    (paid_until, payment["user_id"]),
                )
                cursor.execute(
                    "UPDATE payments SET status = 'successful' WHERE id = %s",
                    (payment_id,),
                )
            cursor.execute("SELECT * FROM payments WHERE id = %s", (payment_id,))
            updated_payment = self._payment(cursor.fetchone())
            cursor.execute(
                "SELECT paid_until FROM users WHERE id = %s",
                (updated_payment["userId"],),
            )
            profile = cursor.fetchone()
            return {
                "payment": updated_payment,
                "paidUntil": self._iso(profile["paid_until"]),
            }

    def list_experiments(self, owner_id: str) -> list[dict[str, Any]]:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute(
                "SELECT * FROM experiments WHERE owner_id = %s ORDER BY updated_at DESC",
                (owner_id,),
            )
            return [self._experiment(row) for row in cursor.fetchall()]

    def find_experiment(self, experiment_id: str, owner_id: str) -> dict[str, Any] | None:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute(
                "SELECT * FROM experiments WHERE id = %s AND owner_id = %s",
                (experiment_id, owner_id),
            )
            row = cursor.fetchone()
            return self._experiment(row) if row else None

    def create_experiment(self, owner_id: str, fields: dict[str, Any]) -> dict[str, Any]:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO experiments (owner_id, name, subject, items, connections)
                VALUES (%s, %s, %s, %s::jsonb, %s::jsonb)
                RETURNING *
                """,
                (
                    owner_id,
                    fields["name"],
                    fields["subject"],
                    json.dumps(fields.get("items", [])),
                    json.dumps(fields.get("connections", [])),
                ),
            )
            return self._experiment(cursor.fetchone())

    def update_experiment(
        self, experiment_id: str, owner_id: str, patch: dict[str, Any]
    ) -> dict[str, Any] | None:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute(
                """
                UPDATE experiments
                SET name = COALESCE(%s, name),
                    subject = COALESCE(%s, subject),
                    items = COALESCE(%s::jsonb, items),
                    connections = COALESCE(%s::jsonb, connections),
                    updated_at = now()
                WHERE id = %s AND owner_id = %s
                RETURNING *
                """,
                (
                    patch.get("name"),
                    patch.get("subject"),
                    json.dumps(patch["items"]) if "items" in patch else None,
                    json.dumps(patch["connections"]) if "connections" in patch else None,
                    experiment_id,
                    owner_id,
                ),
            )
            row = cursor.fetchone()
            return self._experiment(row) if row else None

    def delete_experiment(self, experiment_id: str, owner_id: str) -> bool:
        with self._connect() as connection, connection.cursor() as cursor:
            cursor.execute(
                "DELETE FROM experiments WHERE id = %s AND owner_id = %s",
                (experiment_id, owner_id),
            )
            return cursor.rowcount > 0


_store: DataStore | None = None


def get_store() -> DataStore:
    global _store
    if _store is None:
        if settings.use_postgres:
            _store = PostgresStore(settings.database_url)
        else:
            _store = MemoryStore(settings.data_file or None)
    return _store


def set_store(store: DataStore | None) -> None:
    global _store
    _store = store
