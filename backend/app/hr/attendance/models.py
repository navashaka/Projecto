"""Attendance database model."""

from sqlalchemy import BigInteger, Column, Date, DateTime, Numeric, String, func

from app.core.database import Base


class Attendance(Base):
    __tablename__ = "hr_attendance"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    employee_code = Column(BigInteger, nullable=True)
    employee_name = Column(String(200), nullable=True)
    cl = Column(Numeric(5, 2), nullable=True)
    el = Column(Numeric(5, 2), nullable=True)
    pl = Column(Numeric(5, 2), nullable=True)
    lop = Column(Numeric(5, 2), nullable=True)
    nh = Column(Numeric(5, 2), nullable=True)
    sundays = Column(Numeric(5, 2), nullable=True)
    other_paid_days = Column(Numeric(5, 2), nullable=True)
    net_present_days = Column(Numeric(5, 2), nullable=True)
    net_payable_days = Column(Numeric(5, 2), nullable=True)
    cost_item = Column(String(200), nullable=True)
    cost_item_1 = Column(String(200), nullable=True)
    created_at = Column(DateTime, server_default=func.now(), nullable=True)
    updated_at = Column(
        DateTime,
        server_default=func.now(),
        onupdate=func.now(),
        nullable=True,
    )
    attendance_month = Column(Date, nullable=True)
