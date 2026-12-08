"""Salary structure request and response schemas."""

from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class SalaryDetailsCreate(BaseModel):
    employee_code: str = Field(min_length=1, max_length=50)
    effective_date: date | None
    salary_offered_ctc: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    yearly_increment: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    increment_year: int | None = Field(default=None, ge=1900, le=9999)
    basic: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    allowance1: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    allowance2: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    allowance3: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    allowance4: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    allowance5: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    allowance6: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    other_allowance: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    arrears: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    gross: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    epf_deduction: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    esi_insurance_deduction: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    tds: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    canteen_deduction: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    advance_deduction: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    loan_emi: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    other_deduction: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    total_deductions: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    net_salary: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    epf_employer_share: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    esi_employer_share: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    insurance_employer_share: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    transport_allowance: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    canteen_allowance: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    bonus: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    other_employer_contribution: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    total_ctc: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)

    @field_validator("employee_code")
    @classmethod
    def strip_employee_code(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Employee code is required.")
        return value


class SalaryDetailsRead(BaseModel):
    id: int
    employee_code: str | None
    employee_name: str | None = None
    effective_date: date | None
    salary_offered_ctc: Decimal | None
    yearly_increment: Decimal | None
    increment_year: int | None
    basic: Decimal | None
    allowance1: Decimal | None
    allowance2: Decimal | None
    allowance3: Decimal | None
    allowance4: Decimal | None
    allowance5: Decimal | None
    allowance6: Decimal | None
    other_allowance: Decimal | None
    arrears: Decimal | None
    gross: Decimal | None
    epf_deduction: Decimal | None
    esi_insurance_deduction: Decimal | None
    tds: Decimal | None
    canteen_deduction: Decimal | None
    advance_deduction: Decimal | None
    loan_emi: Decimal | None
    other_deduction: Decimal | None
    total_deductions: Decimal | None
    net_salary: Decimal | None
    epf_employer_share: Decimal | None
    esi_employer_share: Decimal | None
    insurance_employer_share: Decimal | None
    transport_allowance: Decimal | None
    canteen_allowance: Decimal | None
    bonus: Decimal | None
    other_employer_contribution: Decimal | None
    total_ctc: Decimal | None
    created_at: datetime | None
    updated_at: datetime | None

    model_config = ConfigDict(from_attributes=True)
