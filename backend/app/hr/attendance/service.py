"""Attendance business logic."""

import calendar
from datetime import date
from decimal import Decimal

from sqlalchemy import bindparam, text
from sqlalchemy.orm import Session

from app.hr.attendance import repository
from app.hr.attendance.models import Attendance
from app.hr.attendance.schemas import AttendanceCreate, AttendanceUpdate
from app.hr.company_holidays import repository as company_holiday_repository
from app.hr.employee_references import resolve_candidate_reference


class EmployeeReferenceNotFoundError(ValueError):
    """Raised when an employee code cannot be mapped to an existing candidate."""


class AttendanceCalculationMismatchError(ValueError):
    """Raised when submitted attendance totals differ from server calculations."""


def _month_bounds(month: date) -> tuple[date, date]:
    start = month.replace(day=1)
    if start.month == 12:
        end = date(start.year + 1, 1, 1)
    else:
        end = date(start.year, start.month + 1, 1)
    return start, end


def _sunday_count(month: date) -> int:
    days_in_month = calendar.monthrange(month.year, month.month)[1]
    return sum(
        date(month.year, month.month, day).weekday() == 6
        for day in range(1, days_in_month + 1)
    )


def _calculated_fields(
    db: Session,
    payload: AttendanceCreate,
) -> dict[str, object]:
    candidate_id = resolve_candidate_reference(db, payload.employee_code)
    if candidate_id is None:
        raise EmployeeReferenceNotFoundError(
            "Employee code does not match an existing employee."
        )

    start, end = _month_bounds(payload.attendance_month)
    holidays = company_holiday_repository.list_company_holidays(db, start, end)
    holiday_dates = {
        holiday.holiday_date
        for holiday in holidays
        if holiday.holiday_date.weekday() != 6
    }
    sundays = _sunday_count(start)
    nh = len(holiday_dates)
    days_in_month = calendar.monthrange(start.year, start.month)[1]
    net_present_days = max(
        Decimal(0),
        Decimal(days_in_month - sundays - nh)
        - payload.cl
        - payload.el
        - payload.pl
        - payload.lop,
    )
    net_payable_days = (
        net_present_days + Decimal(nh) + payload.other_paid_days
    )
    calculated = {
        "nh": Decimal(nh),
        "sundays": Decimal(sundays),
        "net_present_days": net_present_days,
        "net_payable_days": net_payable_days,
    }
    for field, expected in calculated.items():
        submitted = getattr(payload, field)
        if submitted is not None and submitted != expected:
            raise AttendanceCalculationMismatchError(
                f"{field.replace('_', ' ').capitalize()} is calculated by the server; "
                f"expected {expected}."
            )

    return {
        "employee_code": candidate_id,
        "attendance_month": start,
        "employee_name": payload.employee_name.strip() if payload.employee_name else None,
        "cl": payload.cl,
        "el": payload.el,
        "pl": payload.pl,
        "lop": payload.lop,
        "nh": calculated["nh"],
        "sundays": calculated["sundays"],
        "other_paid_days": payload.other_paid_days,
        "net_present_days": net_present_days,
        "net_payable_days": net_payable_days,
        "cost_item": payload.cost_item.strip() if payload.cost_item else None,
        "cost_item_1": payload.cost_item_1.strip() if payload.cost_item_1 else None,
    }


def list_attendance(
    db: Session,
    employee_code: str | int | None = None,
    attendance_month: date | None = None,
) -> list[Attendance]:
    candidate_id = None
    if employee_code is not None:
        candidate_id = resolve_candidate_reference(db, employee_code)
        if candidate_id is None:
            return []
    if attendance_month is None:
        return repository.list_attendance(db, candidate_id)
    start, end = _month_bounds(attendance_month)
    return repository.list_attendance(db, candidate_id, start, end)


def get_attendance(db: Session, attendance_id: int) -> Attendance | None:
    return repository.get_attendance(db, attendance_id)


def attendance_reads(
    db: Session,
    records: list[Attendance],
) -> list[dict[str, object]]:
    candidate_ids = list(
        {record.employee_code for record in records if record.employee_code is not None}
    )
    employees: dict[int, dict[str, str | None]] = {}
    if candidate_ids:
        rows = db.execute(
            text(
                """
                SELECT
                    candidate.id,
                    COALESCE(employment.employee_code, CAST(candidate.id AS VARCHAR))
                        AS employee_code,
                    candidate.candidate_name AS employee_name
                FROM hr_candidate_enquiry AS candidate
                LEFT JOIN LATERAL (
                    SELECT employee_code
                    FROM hr_on_employment
                    WHERE employee_refno_id = candidate.id
                    ORDER BY id DESC
                    LIMIT 1
                ) AS employment ON TRUE
                WHERE candidate.id IN :candidate_ids
                """
            ).bindparams(bindparam("candidate_ids", expanding=True)),
            {"candidate_ids": candidate_ids},
        ).mappings()
        employees = {
            int(row["id"]): {
                "employee_code": row["employee_code"],
                "employee_name": row["employee_name"],
            }
            for row in rows
        }

    responses = []
    for record in records:
        employee = employees.get(record.employee_code) if record.employee_code else None
        net_present_days = record.net_present_days or Decimal(0)
        nh = record.nh or Decimal(0)
        other_paid_days = record.other_paid_days or Decimal(0)
        responses.append(
            {
                "id": record.id,
                "employee_code": record.employee_code,
                "employee_display_code": employee["employee_code"] if employee else None,
                "employee_name": record.employee_name
                or (employee["employee_name"] if employee else None),
                "attendance_month": record.attendance_month,
                "cl": record.cl,
                "el": record.el,
                "pl": record.pl,
                "lop": record.lop,
                "nh": record.nh,
                "sundays": record.sundays,
                "other_paid_days": record.other_paid_days,
                "net_present_days": record.net_present_days,
                "net_payable_days": record.net_payable_days
                if record.net_payable_days is not None
                else net_present_days + nh + other_paid_days,
                "cost_item": record.cost_item,
                "cost_item_1": record.cost_item_1,
                "created_at": record.created_at,
                "updated_at": record.updated_at,
            }
        )
    return responses


def attendance_read(db: Session, record: Attendance) -> dict[str, object]:
    return attendance_reads(db, [record])[0]


def create_attendance(
    db: Session,
    payload: AttendanceCreate,
    commit: bool = True,
) -> Attendance:
    fields = _calculated_fields(db, payload)
    return repository.create_attendance(db, Attendance(**fields), commit=commit)


def update_attendance(
    db: Session,
    record: Attendance,
    payload: AttendanceUpdate,
) -> Attendance:
    fields = _calculated_fields(db, payload)
    return repository.update_attendance(db, record, fields)


def delete_attendance(db: Session, record: Attendance) -> None:
    repository.delete_attendance(db, record)
