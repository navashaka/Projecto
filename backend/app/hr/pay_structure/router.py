from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db

from app.schemas.pay_structure import (
    PayStructureCreate,
    PayStructureUpdate,
    PayStructureResponse,
)

from app.services.pay_structure_service import (
    create_pay_structure_service,
    get_pay_structure_service,
    list_pay_structures_service,
    update_pay_structure_service,
    delete_pay_structure_service,
)


router = APIRouter(
    prefix="/pay-structures",
    tags=["Pay Structures"],
)


@router.post(
    "/",
    response_model=PayStructureResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_pay_structure(
    data: PayStructureCreate,
    db: Session = Depends(get_db),
):
    return create_pay_structure_service(db, data)


@router.get(
    "/",
    response_model=list[PayStructureResponse],
)
def get_all_pay_structures(
    db: Session = Depends(get_db),
):
    return list_pay_structures_service(db)


@router.get(
    "/{structure_id}",
    response_model=PayStructureResponse,
)
def get_pay_structure(
    structure_id: int,
    db: Session = Depends(get_db),
):
    result = get_pay_structure_service(db, structure_id)

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Pay Structure not found",
        )

    return result


@router.put(
    "/{structure_id}",
    response_model=PayStructureResponse,
)
def update_pay_structure(
    structure_id: int,
    data: PayStructureUpdate,
    db: Session = Depends(get_db),
):
    result = update_pay_structure_service(
        db,
        structure_id,
        data,
    )

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Pay Structure not found",
        )

    return result


@router.delete("/{structure_id}")
def delete_pay_structure(
    structure_id: int,
    db: Session = Depends(get_db),
):
    result = delete_pay_structure_service(db, structure_id)

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Pay Structure not found",
        )

    return {"message": "Pay Structure deleted successfully"}