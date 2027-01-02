from app.core.database import Base
from app.modules.bank.models import BankPaymentItem, BankReceiptItem
from app.modules.bank.repository import BankRepository
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session


class BankService:
    @staticmethod
    def _validate_employee_reference(
        db: Session,
        model: type[Base],
        payload: BaseModel,
    ) -> None:
        employee_field = {
            BankReceiptItem: "payer_employee_id",
            BankPaymentItem: "recipient_employee_id",
        }.get(model)
        if employee_field is None:
            return

        employee_id = payload.model_dump(exclude_unset=True).get(employee_field)
        if employee_id is None:
            return

        employee_exists = db.execute(
            text(
                """
                SELECT 1
                FROM hr_on_employment AS employment
                JOIN hr_candidate_enquiry AS employee
                    ON employee.id = employment.employee_refno_id
                WHERE employment.employee_refno_id = :employee_id
                  AND employee.is_active IS TRUE
                LIMIT 1
                """
            ),
            {"employee_id": employee_id},
        ).scalar_one_or_none()
        if employee_exists is None:
            raise ValueError(
                "Selected employee must have completed HR onboarding and be active."
            )

    @staticmethod
    def create(
        db: Session,
        model: type[Base],
        payload: BaseModel,
        *,
        commit: bool = True,
    ) -> Base:
        BankService._validate_employee_reference(db, model, payload)
        return BankRepository.create(db, model, payload, commit=commit)

    @staticmethod
    def get_all(db: Session, model: type[Base]) -> list[Base]:
        return BankRepository.get_all(db, model)

    @staticmethod
    def get_by_id(db: Session, model: type[Base], record_id: int) -> Base | None:
        return BankRepository.get_by_id(db, model, record_id)

    @staticmethod
    def update(db: Session, record: Base, payload: BaseModel) -> Base:
        BankService._validate_employee_reference(db, type(record), payload)
        return BankRepository.update(db, record, payload)

    @staticmethod
    def delete(db: Session, record: Base) -> None:
        BankRepository.delete(db, record)