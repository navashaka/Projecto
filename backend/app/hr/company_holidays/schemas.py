"""Company holiday request and response schemas."""

from datetime import date, datetime

from pydantic import AliasChoices, BaseModel, ConfigDict, Field, field_validator


class CompanyHolidayCreate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    holiday_name: str = Field(
        min_length=1,
        max_length=150,
        validation_alias=AliasChoices("holidayName", "holiday_name"),
    )
    holiday_date: date = Field(
        validation_alias=AliasChoices("holidayDate", "holiday_date"),
    )
    location_office: str | None = Field(
        default=None,
        max_length=255,
        validation_alias=AliasChoices(
            "location",
            "locationOffice",
            "location_office",
        ),
    )
    holiday_type: str | None = Field(
        default=None,
        max_length=100,
        validation_alias=AliasChoices("holidayType", "holiday_type"),
    )
    description: str | None = None

    @field_validator(
        "holiday_name",
        "location_office",
        "holiday_type",
        "description",
        mode="before",
    )
    @classmethod
    def strip_text(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip() or None
        return value

    @field_validator("holiday_name")
    @classmethod
    def require_holiday_name(cls, value: str) -> str:
        if not value:
            raise ValueError("Holiday name is required.")
        return value


class CompanyHolidayRead(BaseModel):
    id: int
    holiday_name: str
    holiday_date: date
    location_office: str | None
    holiday_type: str | None
    description: str | None
    created_at: datetime | None
    updated_at: datetime | None

    model_config = ConfigDict(from_attributes=True)
