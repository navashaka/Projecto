"""Designation request and response schemas."""

from datetime import datetime

from pydantic import AliasChoices, BaseModel, ConfigDict, Field, field_validator


class DesignationCreate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    designation_code: str = Field(
        min_length=1,
        max_length=50,
        validation_alias=AliasChoices("designationCode", "designation_code"),
    )
    designation_name: str = Field(
        min_length=1,
        max_length=150,
        validation_alias=AliasChoices("designation", "designation_name"),
    )
    department: str | None = Field(default=None, max_length=150)
    immediate_reporting_head: str | None = Field(
        default=None,
        max_length=150,
        validation_alias=AliasChoices("reportingHead", "immediate_reporting_head"),
    )
    role_and_responsibilities: str | None = Field(
        default=None,
        validation_alias=AliasChoices("responsibilities", "role_and_responsibilities"),
    )
    description: str | None = None

    @field_validator(
        "designation_code",
        "designation_name",
        "department",
        "immediate_reporting_head",
        "role_and_responsibilities",
        "description",
        mode="before",
    )
    @classmethod
    def strip_text(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip() or None
        return value


class DesignationRead(BaseModel):
    id: int
    designation_code: str
    designation_name: str
    department: str | None
    immediate_reporting_head: str | None
    role_and_responsibilities: str | None
    description: str | None
    created_at: datetime | None
    updated_at: datetime | None

    model_config = ConfigDict(from_attributes=True)
