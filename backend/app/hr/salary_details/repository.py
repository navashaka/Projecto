"""Salary structure data access."""

from sqlalchemy.orm import Session

from app.hr.salary_details.models import SalaryDetails


def list_salary_details(db: Session) -> list[SalaryDetails]:
    return db.query(SalaryDetails).order_by(SalaryDetails.id).all()


def get_salary_details(db: Session, salary_id: int) -> SalaryDetails | None:
    return db.query(SalaryDetails).filter(SalaryDetails.id == salary_id).first()


def create_salary_details(db: Session, record: SalaryDetails) -> SalaryDetails:
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def update_salary_details(
    db: Session,
    record: SalaryDetails,
    fields: dict[str, object],
) -> SalaryDetails:
    for field, value in fields.items():
        setattr(record, field, value)
    db.commit()
    db.refresh(record)
    return record


def delete_salary_details(db: Session, record: SalaryDetails) -> None:
    db.delete(record)
    db.commit()
