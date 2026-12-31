"""Salary structure business logic."""

from sqlalchemy.orm import Session

from app.hr.employee_references import (
    get_candidate_employee_details,
    resolve_candidate_reference,
)
from app.hr.salary_details import repository
from app.hr.salary_details.models import SalaryDetails
from app.hr.salary_details.schemas import SalaryDetailsCreate


class EmployeeReferenceNotFoundError(Exception):
    """Raised when an employee code cannot be mapped to an existing candidate."""


def _read_record(db: Session, record: SalaryDetails) -> dict[str, object]:
    result = {
        column.name: getattr(record, column.name)
        for column in SalaryDetails.__table__.columns
    }
    identity = get_candidate_employee_details(db, record.employee_code)
    if identity is not None:
        result.update(identity)
    else:
        result["employee_code"] = (
            str(record.employee_code) if record.employee_code is not None else None
        )
        result["employee_name"] = None
    return result


def _resolve_payload(
    db: Session,
    payload: SalaryDetailsCreate,
) -> dict[str, object]:
    fields = payload.model_dump(exclude_unset=True)
    candidate_id = resolve_candidate_reference(db, payload.employee_code)
    if candidate_id is None:
        raise EmployeeReferenceNotFoundError
    fields["employee_code"] = candidate_id
    return fields


def list_salary_details(db: Session) -> list[dict[str, object]]:
    return [_read_record(db, record) for record in repository.list_salary_details(db)]


def get_salary_details(db: Session, salary_id: int) -> dict[str, object] | None:
    record = repository.get_salary_details(db, salary_id)
    return _read_record(db, record) if record is not None else None


def get_salary_details_record(
    db: Session,
    salary_id: int,
) -> SalaryDetails | None:
    return repository.get_salary_details(db, salary_id)


def create_salary_details(
    db: Session,
    payload: SalaryDetailsCreate,
) -> dict[str, object]:
    record = SalaryDetails(**_resolve_payload(db, payload))
    saved = repository.create_salary_details(db, record)
    return _read_record(db, saved)


def update_salary_details(
    db: Session,
    record: SalaryDetails,
    payload: SalaryDetailsCreate,
) -> dict[str, object]:
    fields = _resolve_payload(db, payload)
    saved = repository.update_salary_details(
        db,
        record,
        fields,
    )
    return _read_record(db, saved)


def delete_salary_details(db: Session, record: SalaryDetails) -> None:
    repository.delete_salary_details(db, record)
