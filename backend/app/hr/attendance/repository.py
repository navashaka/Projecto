"""Attendance data access."""

from datetime import date

from sqlalchemy.orm import Session

from app.hr.attendance.models import Attendance


def list_attendance(
    db: Session,
    employee_code: int | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
) -> list[Attendance]:
    query = db.query(Attendance)
    if employee_code is not None:
        query = query.filter(Attendance.employee_code == employee_code)
    if start_date is not None:
        query = query.filter(Attendance.attendance_month >= start_date)
    if end_date is not None:
        query = query.filter(Attendance.attendance_month < end_date)
    return query.order_by(Attendance.attendance_month.desc(), Attendance.id).all()


def get_attendance(db: Session, attendance_id: int) -> Attendance | None:
    return db.query(Attendance).filter(Attendance.id == attendance_id).first()


def create_attendance(
    db: Session,
    record: Attendance,
    commit: bool = True,
) -> Attendance:
    db.add(record)
    if commit:
        db.commit()
    else:
        db.flush()
    db.refresh(record)
    return record


def update_attendance(
    db: Session,
    record: Attendance,
    fields: dict[str, object],
) -> Attendance:
    for field, value in fields.items():
        setattr(record, field, value)
    db.commit()
    db.refresh(record)
    return record


def delete_attendance(db: Session, record: Attendance) -> None:
    db.delete(record)
    db.commit()
