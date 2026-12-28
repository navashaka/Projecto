"""Authentication request and response schemas."""

import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

UserRole = Literal["admin", "customer", "employee"]


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=320)
    password: str = Field(min_length=1, max_length=256)


class RegistrationRequest(BaseModel):
    organization_name: str = Field(min_length=1, max_length=200)
    authorized_person: str = Field(min_length=1, max_length=200)
    email: str = Field(min_length=3, max_length=320)
    mobile_number: str = Field(pattern=r"^[6-9][0-9]{9}$")
    password: str = Field(min_length=8, max_length=256)
    organization_pan: str = Field(pattern=r"^[A-Z]{5}[0-9]{4}[A-Z]$")

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, value: str) -> str:
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value):
            raise ValueError("Enter a valid email address")
        return value


class RegistrationResponse(BaseModel):
    message: str


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    email: str
    name: str
    role: UserRole
    employee_id: int | None = None
    employee_code: str | None = None
    employee_name: str | None = None
    designation: str | None = None
    signature: str | None = None
