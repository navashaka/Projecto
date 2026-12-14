"""Designation database models."""

from sqlalchemy import Column, DateTime, Integer, String, Text
from sqlalchemy.sql import func

from app.core.database import Base


class Designation(Base):
    __tablename__ = "hr_designations"

    id = Column(Integer, primary_key=True, index=True)
    designation_code = Column(String(50), nullable=False, unique=True)
    designation_name = Column(String(150), nullable=False)
    department = Column(String(150), nullable=True)
    immediate_reporting_head = Column(String(150), nullable=True)
    role_and_responsibilities = Column(Text, nullable=True)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=True)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=True,
    )
