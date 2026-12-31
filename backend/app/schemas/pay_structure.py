from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, Field
from typing import Literal


class PayComponentSchema(BaseModel):
    name: str
    type: Literal[
        "Earning",
        "Deduction",
        "Employer Contribution",
        "Gross",
    ]
    calculation: Literal[
        "Fixed Amount",
        "Percentage of CTC",
        "Percentage of Basic",
    ]
    value: str
    costElement: str = ""
    glAccount: str = ""


class PayStructureCreate(BaseModel):
    name: str
    effective_from: date
    components: list[PayComponentSchema] = Field(default_factory=list)


class PayStructureUpdate(BaseModel):
    name: str | None = None
    effective_from: date | None = None
    components: list[PayComponentSchema] | None = None


class PayStructureResponse(BaseModel):
    id: int
    name: str
    effective_from: date
    components: list[PayComponentSchema]
    created_at: datetime | None = None
    updated_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)