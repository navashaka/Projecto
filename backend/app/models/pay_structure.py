from sqlalchemy import (
    Column,
    BigInteger,
    String,
    Date,
    DateTime,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.sql import func

from app.core.database import Base


class PayStructure(Base):
    __tablename__ = "hr_pay_structure"

    id = Column(BigInteger, primary_key=True, autoincrement=True)

    name = Column(String(150), nullable=False)
    effective_from = Column(Date, nullable=False)

    components = Column(
        JSONB,
        nullable=False,
        server_default=text("'[]'::jsonb"),
    )

    created_at = Column(
        DateTime,
        server_default=func.now(),
    )

    updated_at = Column(
        DateTime,
        server_default=func.now(),
        onupdate=func.now(),
    )