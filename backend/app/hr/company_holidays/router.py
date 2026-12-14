"""Company holiday API routes."""

from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.hr.company_holidays import service
from app.hr.company_holidays.schemas import CompanyHolidayCreate, CompanyHolidayRead

router = APIRouter(prefix="/company-holidays", tags=["Company Holidays"])


def _month_range(month: str | None) -> tuple[date | None, date | None]:
    if month is None:
        return None, None
    try:
        start = datetime.strptime(month, "%Y-%m").date().replace(day=1)
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Month must use YYYY-MM format.",
        ) from error
    if start.strftime("%Y-%m") != month:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Month must use YYYY-MM format.",
        )
    if start.month == 12:
        end = date(start.year + 1, 1, 1)
    else:
        end = date(start.year, start.month + 1, 1)
    return start, end


@router.get("/", response_model=list[CompanyHolidayRead])
def list_company_holidays(
    month: str | None = Query(default=None, pattern=r"^\d{4}-(0[1-9]|1[0-2])$"),
    db: Session = Depends(get_db),
):
    start_date, end_date = _month_range(month)
    return service.list_company_holidays(db, start_date, end_date)


@router.get("/{holiday_id}", response_model=CompanyHolidayRead)
def get_company_holiday(
    holiday_id: int,
    db: Session = Depends(get_db),
):
    holiday = service.get_company_holiday(db, holiday_id)
    if holiday is None:
        raise HTTPException(status_code=404, detail="Company holiday not found.")
    return holiday


@router.post(
    "/",
    response_model=CompanyHolidayRead,
    status_code=status.HTTP_201_CREATED,
)
def create_company_holiday(
    payload: CompanyHolidayCreate,
    db: Session = Depends(get_db),
):
    return service.create_company_holiday(db, payload)


@router.put("/{holiday_id}", response_model=CompanyHolidayRead)
def update_company_holiday(
    holiday_id: int,
    payload: CompanyHolidayCreate,
    db: Session = Depends(get_db),
):
    holiday = service.get_company_holiday(db, holiday_id)
    if holiday is None:
        raise HTTPException(status_code=404, detail="Company holiday not found.")
    return service.update_company_holiday(db, holiday, payload)


@router.delete("/{holiday_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_company_holiday(
    holiday_id: int,
    db: Session = Depends(get_db),
):
    holiday = service.get_company_holiday(db, holiday_id)
    if holiday is None:
        raise HTTPException(status_code=404, detail="Company holiday not found.")
    service.delete_company_holiday(db, holiday)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
