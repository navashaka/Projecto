"""Salary structure database model."""

from sqlalchemy import BigInteger, Column, Date, DateTime, Integer, Numeric, func

from app.core.database import Base


class SalaryDetails(Base):
    __tablename__ = "hr_salary_details"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    employee_code = Column(BigInteger, nullable=True)
    salary_offered_ctc = Column(Numeric(12, 2), nullable=True)
    yearly_increment = Column(Numeric(12, 2), nullable=True)
    increment_year = Column(Integer, nullable=True)
    basic = Column(Numeric(12, 2), nullable=True)
    allowance1 = Column(Numeric(12, 2), nullable=True)
    allowance2 = Column(Numeric(12, 2), nullable=True)
    allowance3 = Column(Numeric(12, 2), nullable=True)
    allowance4 = Column(Numeric(12, 2), nullable=True)
    allowance5 = Column(Numeric(12, 2), nullable=True)
    allowance6 = Column(Numeric(12, 2), nullable=True)
    other_allowance = Column(Numeric(12, 2), nullable=True)
    arrears = Column(Numeric(12, 2), nullable=True)
    gross = Column(Numeric(12, 2), nullable=True)
    epf_deduction = Column(Numeric(12, 2), nullable=True)
    esi_insurance_deduction = Column(Numeric(12, 2), nullable=True)
    tds = Column(Numeric(12, 2), nullable=True)
    canteen_deduction = Column(Numeric(12, 2), nullable=True)
    advance_deduction = Column(Numeric(12, 2), nullable=True)
    loan_emi = Column(Numeric(12, 2), nullable=True)
    other_deduction = Column(Numeric(12, 2), nullable=True)
    total_deductions = Column(Numeric(12, 2), nullable=True)
    net_salary = Column(Numeric(12, 2), nullable=True)
    epf_employer_share = Column(Numeric(12, 2), nullable=True)
    esi_employer_share = Column(Numeric(12, 2), nullable=True)
    insurance_employer_share = Column(Numeric(12, 2), nullable=True)
    transport_allowance = Column(Numeric(12, 2), nullable=True)
    canteen_allowance = Column(Numeric(12, 2), nullable=True)
    bonus = Column(Numeric(12, 2), nullable=True)
    other_employer_contribution = Column(Numeric(12, 2), nullable=True)
    total_ctc = Column(Numeric(12, 2), nullable=True)
    created_at = Column(DateTime, server_default=func.now(), nullable=True)
    updated_at = Column(
        DateTime,
        server_default=func.now(),
        onupdate=func.now(),
        nullable=True,
    )
    effective_date = Column(Date, nullable=True)
