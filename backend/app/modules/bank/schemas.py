from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, model_validator


class BankSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class BankPassbookCreate(BankSchema):
    bank_name: str
    transaction_date: date | None = None
    bank_date: date | None = None
    reference_number: str | None = None
    cheque_number: str | None = None
    description: str | None = None
    debit_amount: Decimal | None = None
    credit_amount: Decimal | None = None
    balance_amount: Decimal | None = None
    is_reconciled: bool | None = None
    send_to_receipt: bool | None = None
    send_to_payment: bool | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class BankPassbookUpdate(BankSchema):
    bank_name: str | None = None
    transaction_date: date | None = None
    bank_date: date | None = None
    reference_number: str | None = None
    cheque_number: str | None = None
    description: str | None = None
    debit_amount: Decimal | None = None
    credit_amount: Decimal | None = None
    balance_amount: Decimal | None = None
    is_reconciled: bool | None = None
    send_to_receipt: bool | None = None
    send_to_payment: bool | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class BankPassbookRead(BankPassbookCreate):
    id: int


class BankBookCreate(BankSchema):
    bank_name: str
    voucher_date: date | None = None
    voucher_number: str | None = None
    gl_account: str | None = None
    description: str | None = None
    debit_amount: Decimal | None = None
    credit_amount: Decimal | None = None
    balance_amount: Decimal | None = None
    is_reconciled: bool | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class BankBookUpdate(BankSchema):
    bank_name: str | None = None
    voucher_date: date | None = None
    voucher_number: str | None = None
    gl_account: str | None = None
    description: str | None = None
    debit_amount: Decimal | None = None
    credit_amount: Decimal | None = None
    balance_amount: Decimal | None = None
    is_reconciled: bool | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class BankBookRead(BankBookCreate):
    id: int


class BankReceiptCreate(BankSchema):
    bank_passbook_id: int | None = None
    bank_name: str
    receipt_voucher_date: date
    bank_date: date | None = None
    total_bank_amount: Decimal | None = None
    total_debit_amount: Decimal | None = None
    description: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class BankReceiptUpdate(BankSchema):
    bank_passbook_id: int | None = None
    bank_name: str | None = None
    receipt_voucher_date: date | None = None
    bank_date: date | None = None
    total_bank_amount: Decimal | None = None
    total_debit_amount: Decimal | None = None
    description: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class BankReceiptRead(BankReceiptCreate):
    id: int


class BankReceiptItemCreate(BankSchema):
    receipt_id: int
    payer_gl_account: str
    payer_customer_id: int | None = None
    payer_employee_id: int | None = None
    bill_reference: str | None = None
    credit_amount: Decimal | None = None
    created_at: datetime | None = None

    @model_validator(mode="after")
    def validate_single_party_reference(self):
        if self.payer_customer_id is not None and self.payer_employee_id is not None:
            raise ValueError("Select either a customer or an employee, not both.")
        return self


class BankReceiptItemUpdate(BankSchema):
    receipt_id: int | None = None
    payer_gl_account: str | None = None
    payer_customer_id: int | None = None
    payer_employee_id: int | None = None
    bill_reference: str | None = None
    credit_amount: Decimal | None = None
    created_at: datetime | None = None

    @model_validator(mode="after")
    def validate_single_party_reference(self):
        if self.payer_customer_id is not None and self.payer_employee_id is not None:
            raise ValueError("Select either a customer or an employee, not both.")
        return self


class BankReceiptItemRead(BankReceiptItemCreate):
    id: int


class BankPaymentCreate(BankSchema):
    bank_passbook_id: int | None = None
    bank_name: str
    payment_voucher_date: date
    bank_date: date | None = None
    total_bank_amount: Decimal | None = None
    total_credit_amount: Decimal | None = None
    description: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class BankPaymentUpdate(BankSchema):
    bank_passbook_id: int | None = None
    bank_name: str | None = None
    payment_voucher_date: date | None = None
    bank_date: date | None = None
    total_bank_amount: Decimal | None = None
    total_credit_amount: Decimal | None = None
    description: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class BankPaymentRead(BankPaymentCreate):
    id: int


class BankPaymentItemCreate(BankSchema):
    payment_id: int
    recipient_gl_account: str
    recipient_customer_id: int | None = None
    recipient_employee_id: int | None = None
    bill_reference: str | None = None
    debit_amount: Decimal | None = None
    created_at: datetime | None = None

    @model_validator(mode="after")
    def validate_single_party_reference(self):
        if self.recipient_customer_id is not None and self.recipient_employee_id is not None:
            raise ValueError("Select either a customer or an employee, not both.")
        return self


class BankPaymentItemUpdate(BankSchema):
    payment_id: int | None = None
    recipient_gl_account: str | None = None
    recipient_customer_id: int | None = None
    recipient_employee_id: int | None = None
    bill_reference: str | None = None
    debit_amount: Decimal | None = None
    created_at: datetime | None = None

    @model_validator(mode="after")
    def validate_single_party_reference(self):
        if self.recipient_customer_id is not None and self.recipient_employee_id is not None:
            raise ValueError("Select either a customer or an employee, not both.")
        return self

class BankPaymentItemRead(BankPaymentItemCreate):
    id: int


class BankPartyRead(BankSchema):
    party_type: str
    id: int
    name: str
    email: str | None = None
    phone: str | None = None
    address: str | None = None


class BankReconciliationCreate(BankSchema):
    bank_name: str
    closing_balance_bank_book: Decimal | None = None
    unreconciled_transaction_from_bank: Decimal | None = None
    unreconciled_transaction_from_bank_book: Decimal | None = None
    closing_balance_bank: Decimal | None = None
    reconciliation_date: date | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class BankReconciliationUpdate(BankSchema):
    bank_name: str | None = None
    closing_balance_bank_book: Decimal | None = None
    unreconciled_transaction_from_bank: Decimal | None = None
    unreconciled_transaction_from_bank_book: Decimal | None = None
    closing_balance_bank: Decimal | None = None
    reconciliation_date: date | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class BankReconciliationRead(BankReconciliationCreate):
    id: int