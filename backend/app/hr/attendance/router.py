"""Attendance API routes."""

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.hr.attendance import service
from app.hr.attendance.schemas import AttendanceCreate, AttendanceRead, AttendanceUpdate

router = APIRouter(prefix="/attendance", tags=["Attendance"])


@router.get("/", response_model=list[AttendanceRead])
def list_attendance(
    employee_code: str | None = None,
    attendance_month: date | None = None,
    db: Session = Depends(get_db),
):
    return service.attendance_reads(
        db,
        service.list_attendance(db, employee_code, attendance_month),
    )


@router.get("/{attendance_id}", response_model=AttendanceRead)
def get_attendance(attendance_id: int, db: Session = Depends(get_db)):
    record = service.get_attendance(db, attendance_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Attendance not found.")
    return service.attendance_read(db, record)


@router.post(
    "/",
    response_model=AttendanceRead,
    status_code=status.HTTP_201_CREATED,
)
def create_attendance(
    payload: AttendanceCreate,
    db: Session = Depends(get_db),
):
    try:
        record = service.create_attendance(db, payload)
        return service.attendance_read(db, record)
    except service.EmployeeReferenceNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Employee code does not match an existing employee.",
        ) from error
    except service.AttendanceCalculationMismatchError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(error),
        ) from error


@router.put("/{attendance_id}", response_model=AttendanceRead)
def update_attendance(
    attendance_id: int,
    payload: AttendanceUpdate,
    db: Session = Depends(get_db),
):
    record = service.get_attendance(db, attendance_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Attendance not found.")
    try:
        updated_record = service.update_attendance(db, record, payload)
        return service.attendance_read(db, updated_record)
    except service.EmployeeReferenceNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Employee code does not match an existing employee.",
        ) from error
    except service.AttendanceCalculationMismatchError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(error),
        ) from error


@router.delete("/{attendance_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_attendance(attendance_id: int, db: Session = Depends(get_db)):
    record = service.get_attendance(db, attendance_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Attendance not found.")
    service.delete_attendance(db, record)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
