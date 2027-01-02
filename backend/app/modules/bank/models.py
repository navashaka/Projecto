from app.core.database import Base
from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Identity,
    Integer,
    Numeric,
    String,
    Text,
    text,
)


class BankPassbook(Base):
    __tablename__ = "bank_passbook"

    id = Column(BigInteger, Identity(always=True), primary_key=True)
    bank_name = Column(String(150), nullable=False)
    transaction_date = Column(Date, nullable=True)
    bank_date = Column(Date, nullable=True)
    reference_number = Column(String(100), nullable=True)
    cheque_number = Column(String(100), nullable=True)
    description = Column(Text, nullable=True)
    debit_amount = Column(Numeric(15, 2), nullable=True, server_default=text("0"))
    credit_amount = Column(Numeric(15, 2), nullable=True, server_default=text("0"))
    balance_amount = Column(Numeric(15, 2), nullable=True, server_default=text("0"))
    is_reconciled = Column(Boolean, nullable=True, server_default=text("false"))
    send_to_receipt = Column(Boolean, nullable=True, server_default=text("false"))
    send_to_payment = Column(Boolean, nullable=True, server_default=text("false"))
    created_at = Column(DateTime(timezone=False), nullable=True, server_default=text("CURRENT_TIMESTAMP"))
    updated_at = Column(DateTime(timezone=False), nullable=True, server_default=text("CURRENT_TIMESTAMP"))


class BankBook(Base):
    __tablename__ = "bank_book"

    id = Column(BigInteger, Identity(always=True), primary_key=True)
    bank_name = Column(String(150), nullable=False)
    voucher_date = Column(Date, nullable=True)
    voucher_number = Column(String(100), nullable=True)
    gl_account = Column(String(200), nullable=True)
    description = Column(Text, nullable=True)
    debit_amount = Column(Numeric(15, 2), nullable=True, server_default=text("0"))
    credit_amount = Column(Numeric(15, 2), nullable=True, server_default=text("0"))
    balance_amount = Column(Numeric(15, 2), nullable=True, server_default=text("0"))
    is_reconciled = Column(Boolean, nullable=True, server_default=text("false"))
    created_at = Column(DateTime(timezone=False), nullable=True, server_default=text("CURRENT_TIMESTAMP"))
    updated_at = Column(DateTime(timezone=False), nullable=True, server_default=text("CURRENT_TIMESTAMP"))


class BankReceipt(Base):
    __tablename__ = "bank_receipt"

    id = Column(BigInteger, Identity(always=True), primary_key=True)
    bank_passbook_id = Column(
        BigInteger,
        ForeignKey("bank_passbook.id", onupdate="NO ACTION", ondelete="NO ACTION"),
        nullable=True,
    )
    bank_name = Column(String(150), nullable=False)
    receipt_voucher_date = Column(Date, nullable=False)
    bank_date = Column(Date, nullable=True)
    total_bank_amount = Column(Numeric(15, 2), nullable=True, server_default=text("0"))
    total_debit_amount = Column(Numeric(15, 2), nullable=True, server_default=text("0"))
    description = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=False), nullable=True, server_default=text("CURRENT_TIMESTAMP"))
    updated_at = Column(DateTime(timezone=False), nullable=True, server_default=text("CURRENT_TIMESTAMP"))


class BankReceiptItem(Base):
    __tablename__ = "bank_receipt_items"
    __table_args__ = (
        CheckConstraint(
            "payer_customer_id IS NULL OR payer_employee_id IS NULL",
            name="ck_bank_receipt_item_single_party",
        ),
    )

    id = Column(BigInteger, Identity(always=True), primary_key=True)
    receipt_id = Column(
        BigInteger,
        ForeignKey("bank_receipt.id", onupdate="NO ACTION", ondelete="CASCADE"),
        nullable=False,
    )
    payer_gl_account = Column(String(200), nullable=False)
    payer_customer_id = Column(
        BigInteger, ForeignKey("ar_customers.id", ondelete="RESTRICT"), nullable=True
    )
    payer_employee_id = Column(
        Integer, ForeignKey("hr_candidate_enquiry.id", ondelete="RESTRICT"), nullable=True
    )
    bill_reference = Column(String(200), nullable=True)
    credit_amount = Column(Numeric(15, 2), nullable=True, server_default=text("0"))
    created_at = Column(DateTime(timezone=False), nullable=True, server_default=text("CURRENT_TIMESTAMP"))


class BankPayment(Base):
    __tablename__ = "bank_payment"

    id = Column(BigInteger, Identity(always=True), primary_key=True)
    bank_passbook_id = Column(
        BigInteger,
        ForeignKey("bank_passbook.id", onupdate="NO ACTION", ondelete="NO ACTION"),
        nullable=True,
    )
    bank_name = Column(String(150), nullable=False)
    advance_requisition_id = Column(
        BigInteger,
        ForeignKey("purchase_advance_requisition.id", onupdate="NO ACTION", ondelete="CASCADE"),
        nullable=True,
        unique=True,
    )
    payment_voucher_date = Column(Date, nullable=False)
    bank_date = Column(Date, nullable=True)
    total_bank_amount = Column(Numeric(15, 2), nullable=True, server_default=text("0"))
    total_credit_amount = Column(Numeric(15, 2), nullable=True, server_default=text("0"))
    description = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=False), nullable=True, server_default=text("CURRENT_TIMESTAMP"))
    updated_at = Column(DateTime(timezone=False), nullable=True, server_default=text("CURRENT_TIMESTAMP"))


class BankPaymentItem(Base):
    __tablename__ = "bank_payment_items"
    __table_args__ = (
        CheckConstraint(
            "recipient_customer_id IS NULL OR recipient_employee_id IS NULL",
            name="ck_bank_payment_item_single_party",
        ),
    )

    id = Column(BigInteger, Identity(always=True), primary_key=True)
    payment_id = Column(
        BigInteger,
        ForeignKey("bank_payment.id", onupdate="NO ACTION", ondelete="CASCADE"),
        nullable=False,
    )
    recipient_gl_account = Column(String(200), nullable=False)
    recipient_customer_id = Column(
        BigInteger, ForeignKey("ar_customers.id", ondelete="RESTRICT"), nullable=True
    )
    recipient_employee_id = Column(
        Integer, ForeignKey("hr_candidate_enquiry.id", ondelete="RESTRICT"), nullable=True
    )
    bill_reference = Column(String(200), nullable=True)
    debit_amount = Column(Numeric(15, 2), nullable=True, server_default=text("0"))
    created_at = Column(DateTime(timezone=False), nullable=True, server_default=text("CURRENT_TIMESTAMP"))


class BankReconciliation(Base):
    __tablename__ = "bank_reconciliation"

    id = Column(BigInteger, Identity(always=True), primary_key=True)
    bank_name = Column(String(150), nullable=False)
    closing_balance_bank_book = Column(Numeric(15, 2), nullable=True, server_default=text("0"))
    unreconciled_transaction_from_bank = Column(Numeric(15, 2), nullable=True, server_default=text("0"))
    unreconciled_transaction_from_bank_book = Column(Numeric(15, 2), nullable=True, server_default=text("0"))
    closing_balance_bank = Column(Numeric(15, 2), nullable=True, server_default=text("0"))
    reconciliation_date = Column(Date, nullable=True)
    created_at = Column(DateTime(timezone=False), nullable=True, server_default=text("CURRENT_TIMESTAMP"))
    updated_at = Column(DateTime(timezone=False), nullable=True, server_default=text("CURRENT_TIMESTAMP"))