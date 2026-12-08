"""Attendance request and response schemas."""

from datetime import date, datetime
from decimal import Decimal

from pydantic import (
    AliasChoices,
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
)


class AttendanceCreate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    employee_code: str | int = Field(
        validation_alias=AliasChoices("employee_code", "employeeCode", "user_id"),
    )
    employee_name: str | None = Field(default=None, max_length=200)
    attendance_month: date
    cl: Decimal = Field(default=Decimal(0), ge=0, le=31, max_digits=5, decimal_places=2)
    el: Decimal = Field(default=Decimal(0), ge=0, le=31, max_digits=5, decimal_places=2)
    pl: Decimal = Field(default=Decimal(0), ge=0, le=31, max_digits=5, decimal_places=2)
    lop: Decimal = Field(default=Decimal(0), ge=0, le=31, max_digits=5, decimal_places=2)
    other_paid_days: Decimal = Field(
        default=Decimal(0),
        ge=0,
        le=31,
        max_digits=5,
        decimal_places=2,
    )
    nh: Decimal | None = Field(default=None, ge=0, le=31, max_digits=5, decimal_places=2)
    sundays: Decimal | None = Field(default=None, ge=0, le=31, max_digits=5, decimal_places=2)
    net_present_days: Decimal | None = Field(
        default=None,
        ge=0,
        le=31,
        max_digits=5,
        decimal_places=2,
    )
    net_payable_days: Decimal | None = Field(
        default=None,
        ge=0,
        le=62,
        max_digits=5,
        decimal_places=2,
    )
    cost_item: str | None = Field(default=None, max_length=200)
    cost_item_1: str | None = Field(default=None, max_length=200)

    @field_validator("employee_code")
    @classmethod
    def validate_employee_code(cls, value: str | int) -> str | int:
        if isinstance(value, str):
            value = value.strip()
            if not value:
                raise ValueError("Employee code is required.")
        elif value <= 0:
            raise ValueError("Employee reference must be a positive number.")
        return value

    @field_validator("employee_name")
    @classmethod
    def validate_employee_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("Employee name cannot be blank.")
        return value


class AttendanceUpdate(AttendanceCreate):
    pass


class AttendanceRead(BaseModel):
    id: int
    employee_code: int | None
    employee_display_code: str | None = None
    employee_name: str | None
    attendance_month: date | None
    cl: Decimal | None
    el: Decimal | None
    pl: Decimal | None
    lop: Decimal | None
    nh: Decimal | None
    sundays: Decimal | None
    other_paid_days: Decimal | None
    net_present_days: Decimal | None
    net_payable_days: Decimal | None
    cost_item: str | None
    cost_item_1: str | None
    created_at: datetime | None
    updated_at: datetime | None

    model_config = ConfigDict(from_attributes=True)
