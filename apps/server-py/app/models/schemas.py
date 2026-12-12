from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    role: str
    subjects: list[str]
    schoolName: str | None = None
    createdAt: str


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(max_length=160)
    password: str = Field(min_length=6, max_length=128)
    schoolCode: str | None = Field(default=None, max_length=40)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        if "@" not in value or "." not in value.split("@")[-1]:
            raise ValueError("Enter a valid email address")
        return value


class LoginRequest(BaseModel):
    email: str = Field(max_length=160)
    password: str = Field(min_length=1, max_length=128)


class ItemPosition(BaseModel):
    x: float
    y: float


class ItemModel(BaseModel):
    id: str = Field(min_length=1)
    typeId: str = Field(min_length=1)
    label: str = Field(default="", max_length=120)
    position: ItemPosition
    rotation: float = 0.0
    props: dict[str, Any] = Field(default_factory=dict)


class EndpointModel(BaseModel):
    itemId: str = Field(min_length=1)
    portId: str = Field(min_length=1)


class ConnectionModel(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str = Field(min_length=1)
    source: EndpointModel = Field(alias="from")
    to: EndpointModel
    kind: str = Field(min_length=1)


class ExperimentCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    subject: Literal["chemistry", "biology", "physics"]
    items: list[ItemModel] = Field(default_factory=list, max_length=500)
    connections: list[ConnectionModel] = Field(default_factory=list, max_length=500)


class ExperimentUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    subject: Literal["chemistry", "biology", "physics"] | None = None
    items: list[ItemModel] | None = Field(default=None, max_length=500)
    connections: list[ConnectionModel] | None = Field(default=None, max_length=500)


class PaymentCreateRequest(BaseModel):
    provider: Literal["mtn", "airtel"]
    phone: str = Field(min_length=9, max_length=16)


class MoMoPaymentRequest(BaseModel):
    phone: str = Field(min_length=9, max_length=16)
    amount: float = 1000.0


class AirtelPaymentRequest(BaseModel):
    phone: str = Field(min_length=9, max_length=16)
    amount: float = 1000.0


class SchoolCodeRequest(BaseModel):
    code: str = Field(min_length=1, max_length=40)


class SchoolCodeCreateRequest(BaseModel):
    expiresAt: str | None = None
    maxUses: int | None = Field(default=None, ge=1, le=100000)


class SchoolAdminCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(max_length=160)
    password: str = Field(min_length=8, max_length=128)
    schoolName: str = Field(min_length=2, max_length=120)
