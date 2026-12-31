from sqlalchemy.orm import Session

from app.models.pay_structure import PayStructure


def create_pay_structure(db: Session, payload: dict):
    pay_structure = PayStructure(**payload)

    try:
        db.add(pay_structure)
        db.commit()
        db.refresh(pay_structure)
        return pay_structure
    except Exception:
        db.rollback()
        raise


def get_pay_structure(db: Session, structure_id: int):
    return (
        db.query(PayStructure)
        .filter(PayStructure.id == structure_id)
        .first()
    )


def get_all_pay_structures(db: Session):
    return (
        db.query(PayStructure)
        .order_by(PayStructure.id.desc())
        .all()
    )


def update_pay_structure(
    db: Session,
    structure_id: int,
    payload: dict,
):
    pay_structure = get_pay_structure(db, structure_id)

    if not pay_structure:
        return None

    try:
        for field, value in payload.items():
            setattr(pay_structure, field, value)

        db.commit()
        db.refresh(pay_structure)
        return pay_structure
    except Exception:
        db.rollback()
        raise


def delete_pay_structure(db: Session, structure_id: int):
    pay_structure = get_pay_structure(db, structure_id)

    if not pay_structure:
        return False

    try:
        db.delete(pay_structure)
        db.commit()
        return True
    except Exception:
        db.rollback()
        raise