"""Basic self-registration account model."""

from sqlalchemy import Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class BasicRegistration(Base):
    __tablename__ = "BasicRegistration"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)
    organization_name: Mapped[str | None] = mapped_column(
        String(200), unique=True, nullable=True
    )
    authorized_person: Mapped[str | None] = mapped_column(String(200), nullable=True)
    mobile_number: Mapped[str | None] = mapped_column(String(10), nullable=True)
    email: Mapped[str] = mapped_column(String(320), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(256), nullable=False)
    pan_number: Mapped[str] = mapped_column(String(10), nullable=False)
    aadhaar_number: Mapped[str | None] = mapped_column(String(12), nullable=True)
