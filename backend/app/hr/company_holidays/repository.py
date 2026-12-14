"""Company holiday data access."""

from datetime import date

from sqlalchemy.orm import Session

from app.hr.company_holidays.models import CompanyHoliday


def list_company_holidays(
    db: Session,
    start_date: date | None = None,
    end_date: date | None = None,
) -> list[CompanyHoliday]:
    query = db.query(CompanyHoliday)
    if start_date is not None:
        query = query.filter(CompanyHoliday.holiday_date >= start_date)
    if end_date is not None:
        query = query.filter(CompanyHoliday.holiday_date < end_date)
    return query.order_by(CompanyHoliday.holiday_date, CompanyHoliday.id).all()


def get_company_holiday(
    db: Session,
    holiday_id: int,
) -> CompanyHoliday | None:
    return db.query(CompanyHoliday).filter(CompanyHoliday.id == holiday_id).first()


def create_company_holiday(
    db: Session,
    holiday: CompanyHoliday,
) -> CompanyHoliday:
    db.add(holiday)
    db.commit()
    db.refresh(holiday)
    return holiday


def update_company_holiday(
    db: Session,
    holiday: CompanyHoliday,
    fields: dict[str, object],
) -> CompanyHoliday:
    for field, value in fields.items():
        setattr(holiday, field, value)
    db.commit()
    db.refresh(holiday)
    return holiday


def delete_company_holiday(db: Session, holiday: CompanyHoliday) -> None:
    db.delete(holiday)
    db.commit()
