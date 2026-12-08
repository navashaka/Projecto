"""Designation API routes."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.hr.designations import service
from app.hr.designations.schemas import DesignationCreate, DesignationRead

router = APIRouter(prefix="/hr/designations", tags=["hr-designations"])


@router.get("/", response_model=list[DesignationRead])
def list_designations(db: Session = Depends(get_db)):
    return service.list_designations(db)


@router.post(
    "/",
    response_model=DesignationRead,
    status_code=status.HTTP_201_CREATED,
)
def create_designation(
    payload: DesignationCreate,
    db: Session = Depends(get_db),
):
    try:
        return service.create_designation(db, payload)
    except service.DuplicateDesignationCodeError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A designation with this code already exists.",
        ) from error
