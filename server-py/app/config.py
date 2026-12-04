import os
from dataclasses import dataclass


def _env(name: str, default: str = "") -> str:
    return os.getenv(name, default).strip()


@dataclass
class Settings:
    port: int = int(_env("PORT", "8000") or "8000")
    jwt_secret: str = _env("JWT_SECRET", "bz-virtual-lab-insecure-dev-secret-change-in-prod")
    jwt_expires_days: int = int(_env("JWT_EXPIRES_DAYS", "7") or "7")
    cors_origin: str = _env("CORS_ORIGIN", "*") or "*"
    database_url: str = _env("DATABASE_URL")
    data_file: str = _env("BZ_DATA_FILE")
    auto_migrate: bool = _env("AUTO_MIGRATE", "1").lower() in {"1", "true", "yes"}
    school_admin_api_key: str = _env("SCHOOL_ADMIN_API_KEY")
    trial_days: int = int(_env("TRIAL_DAYS", "30") or "30")
    mtn_momo_base_url: str = _env("MTN_MOMO_BASE_URL", "https://sandbox.momodeveloper.mtn.com")
    mtn_momo_target_environment: str = _env("MTN_MOMO_TARGET_ENVIRONMENT", "sandbox")
    mtn_momo_subscription_key: str = _env("MTN_MOMO_SUBSCRIPTION_KEY")
    mtn_momo_api_user: str = _env("MTN_MOMO_API_USER")
    mtn_momo_api_key: str = _env("MTN_MOMO_API_KEY")
    airtel_money_base_url: str = _env("AIRTEL_MONEY_BASE_URL", "https://openapiuat.airtel.africa")
    airtel_money_client_id: str = _env("AIRTEL_MONEY_CLIENT_ID")
    airtel_money_client_secret: str = _env("AIRTEL_MONEY_CLIENT_SECRET")
    payment_request_timeout_seconds: float = float(_env("PAYMENT_TIMEOUT_SECONDS", "15") or "15")

    @property
    def use_postgres(self) -> bool:
        return bool(self.database_url)


settings = Settings()
