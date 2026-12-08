"""Company holiday business logic."""

from datetime import date

from sqlalchemy.orm import Session

from app.hr.company_holidays import repository
from app.hr.company_holidays.models import CompanyHoliday
from app.hr.company_holidays.schemas import CompanyHolidayCreate


def list_company_holidays(
    db: Session,
    start_date: date | None = None,
    end_date: date | None = None,
) -> list[CompanyHoliday]:
    return repository.list_company_holidays(db, start_date, end_date)


def get_company_holiday(db: Session, holiday_id: int) -> CompanyHoliday | None:
    return repository.get_company_holiday(db, holiday_id)


def create_company_holiday(
    db: Session,
    payload: CompanyHolidayCreate,
) -> CompanyHoliday:
    holiday = CompanyHoliday(**payload.model_dump())
    return repository.create_company_holiday(db, holiday)


def update_company_holiday(
    db: Session,
    holiday: CompanyHoliday,
    payload: CompanyHolidayCreate,
) -> CompanyHoliday:
    return repository.update_company_holiday(db, holiday, payload.model_dump())


def delete_company_holiday(db: Session, holiday: CompanyHoliday) -> None:
    repository.delete_company_holiday(db, holiday)
