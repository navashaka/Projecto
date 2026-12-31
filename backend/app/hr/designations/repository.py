"""Designation data access."""

from sqlalchemy.orm import Session

from app.hr.designations.models import Designation


def get_all(db: Session) -> list[Designation]:
    return db.query(Designation).order_by(Designation.id).all()


def get_by_id(db: Session, designation_id: int) -> Designation | None:
    return db.query(Designation).filter(Designation.id == designation_id).first()


def get_by_code(db: Session, designation_code: str) -> Designation | None:
    return (
        db.query(Designation)
        .filter(Designation.designation_code == designation_code)
        .first()
    )
