"""Designation business logic."""

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.hr.designations import repository
from app.hr.designations.models import Designation
from app.hr.designations.schemas import DesignationCreate


class DuplicateDesignationCodeError(Exception):
    """Raised when a designation code is already in use."""


def list_designations(db: Session) -> list[Designation]:
    return repository.get_all(db)


def get_designation(db: Session, designation_id: int) -> Designation | None:
    return repository.get_by_id(db, designation_id)


def create_designation(db: Session, payload: DesignationCreate) -> Designation:
    if repository.get_by_code(db, payload.designation_code):
        raise DuplicateDesignationCodeError

    designation = Designation(**payload.model_dump())
    db.add(designation)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        if repository.get_by_code(db, payload.designation_code):
            raise DuplicateDesignationCodeError from error
        raise
    db.refresh(designation)
    return designation
