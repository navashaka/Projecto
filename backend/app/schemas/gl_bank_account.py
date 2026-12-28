from datetime import date

from pydantic import BaseModel


class GLBankAccountCreate(BaseModel):
    account_holder_name: str
    account_number: str
    account_type: str | None = None
    bank_name: str
    branch: str | None = None
    ifsc_code: str | None = None
    swift_code: str | None = None
    enable_cheque_issue: bool = False
    reconciliation_start_date: date | None = None
    enable_e_payments: bool = False
    od_limit_enabled: bool = False
    default_company_name: str | None = None


class GLBankAccountResponse(BaseModel):
    id: int
    account_holder_name: str
    account_number: str
    account_type: str | None
    bank_name: str
    branch: str | None
    ifsc_code: str | None
    swift_code: str | None
    enable_cheque_issue: bool
    reconciliation_start_date: date | None
    enable_e_payments: bool
    od_limit_enabled: bool
    default_company_name: str | None

    class Config:
        from_attributes = True