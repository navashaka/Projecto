"""Salary structure API routes."""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.hr.salary_details import service
from app.hr.salary_details.schemas import SalaryDetailsCreate, SalaryDetailsRead

router = APIRouter(prefix="/salary-details", tags=["Salary Structure"])


@router.get("/", response_model=list[SalaryDetailsRead])
def list_salary_details(db: Session = Depends(get_db)):
    return service.list_salary_details(db)


@router.get("/{salary_id}", response_model=SalaryDetailsRead)
def get_salary_details(salary_id: int, db: Session = Depends(get_db)):
    record = service.get_salary_details(db, salary_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Salary structure not found.")
    return record


@router.post(
    "/",
    response_model=SalaryDetailsRead,
    status_code=status.HTTP_201_CREATED,
)
def create_salary_details(
    payload: SalaryDetailsCreate,
    db: Session = Depends(get_db),
):
    try:
        return service.create_salary_details(db, payload)
    except service.EmployeeReferenceNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Employee code does not match an existing employee.",
        ) from error


@router.put("/{salary_id}", response_model=SalaryDetailsRead)
def update_salary_details(
    salary_id: int,
    payload: SalaryDetailsCreate,
    db: Session = Depends(get_db),
):
    record = service.get_salary_details_record(db, salary_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Salary structure not found.")
    try:
        return service.update_salary_details(db, record, payload)
    except service.EmployeeReferenceNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Employee code does not match an existing employee.",
        ) from error


@router.delete("/{salary_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_salary_details(salary_id: int, db: Session = Depends(get_db)):
    record = service.get_salary_details_record(db, salary_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Salary structure not found.")
    service.delete_salary_details(db, record)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
