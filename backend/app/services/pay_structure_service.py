from sqlalchemy.orm import Session

from app.schemas.pay_structure import (
    PayStructureCreate,
    PayStructureUpdate,
)
from app.repositories.pay_structure_repository import (
    create_pay_structure,
    get_pay_structure,
    get_all_pay_structures,
    update_pay_structure,
    delete_pay_structure,
)


def create_pay_structure_service(
    db: Session,
    data: PayStructureCreate,
):
    payload = data.model_dump()
    return create_pay_structure(db, payload)


def get_pay_structure_service(
    db: Session,
    structure_id: int,
):
    return get_pay_structure(db, structure_id)


def list_pay_structures_service(db: Session):
    return get_all_pay_structures(db)


def update_pay_structure_service(
    db: Session,
    structure_id: int,
    data: PayStructureUpdate,
):
    payload = data.model_dump(exclude_unset=True)

    return update_pay_structure(
        db,
        structure_id,
        payload,
    )


def delete_pay_structure_service(
    db: Session,
    structure_id: int,
):
    return delete_pay_structure(db, structure_id)