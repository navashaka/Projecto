from collections.abc import Callable
from typing import Any

from app.api.deps import get_db
from app.hr.recruitment.models import UserEnquiry
from app.modules.ar.models import ARCustomer
from app.modules.bank.models import (
    BankBook,
    BankPassbook,
    BankPayment,
    BankPaymentItem,
    BankReceipt,
    BankReceiptItem,
    BankReconciliation,
)
from app.modules.bank.schemas import (
    BankBookCreate,
    BankBookRead,
    BankBookUpdate,
    BankPartyRead,
    BankPassbookCreate,
    BankPassbookRead,
    BankPassbookUpdate,
    BankPaymentCreate,
    BankPaymentItemCreate,
    BankPaymentItemRead,
    BankPaymentItemUpdate,
    BankPaymentRead,
    BankPaymentUpdate,
    BankReceiptCreate,
    BankReceiptItemCreate,
    BankReceiptItemRead,
    BankReceiptItemUpdate,
    BankReceiptRead,
    BankReceiptUpdate,
    BankReconciliationCreate,
    BankReconciliationRead,
    BankReconciliationUpdate,
)
from app.modules.bank.service import BankService
from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, lazyload

router = APIRouter(prefix="/bank", tags=["bank"])


def _party_details(
    party_type: str,
    record: ARCustomer | UserEnquiry,
) -> dict[str, Any]:
    if party_type == "customer":
        name = record.customer_name
        email = record.email_id
        phone = record.contact_no
        address = record.bill_to_address or ", ".join(
            part
            for part in (
                record.street_number,
                record.street_name,
                record.city,
                record.state,
                record.pin,
            )
            if part
        )
    else:
        name = record.candidate_name
        email = record.personal_email
        phone = record.phone
        address = record.address or ", ".join(
            part
            for part in (
                record.street_number,
                record.street_name,
                record.city,
                record.state,
                record.zip_code,
            )
            if part
        )
    return {
        "party_type": party_type,
        "id": record.id,
        "name": name,
        "email": email,
        "phone": phone,
        "address": address or None,
    }


@router.get("/parties", response_model=list[BankPartyRead])
def list_bank_parties(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    customers = (
        db.query(ARCustomer)
        .options(lazyload(ARCustomer.bank_accounts))
        .order_by(ARCustomer.customer_name)
        .all()
    )
    employee_ids = db.execute(
        text(
            """
            SELECT DISTINCT employee_refno_id
            FROM hr_on_employment
            WHERE employee_refno_id IS NOT NULL
            """
        )
    ).scalars().all()
    employees = (
        db.query(UserEnquiry)
        .filter(
            UserEnquiry.id.in_(employee_ids),
            UserEnquiry.is_active.is_(True),
        )
        .order_by(UserEnquiry.candidate_name)
        .all()
    )
    parties = [
        _party_details("customer", customer) for customer in customers
    ] + [
        _party_details("employee", employee) for employee in employees
    ]
    return sorted(
        parties,
        key=lambda party: (party["name"].casefold(), party["party_type"]),
    )


@router.get("/parties/{party_type}/{party_id}", response_model=BankPartyRead)
def get_bank_party(
    party_type: str,
    party_id: int,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    if party_type == "customer":
        record = (
            db.query(ARCustomer)
            .options(lazyload(ARCustomer.bank_accounts))
            .filter(ARCustomer.id == party_id)
            .first()
        )
    elif party_type == "employee":
        employment_exists = db.execute(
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
            {"employee_id": party_id},
        ).scalar_one_or_none()
        if employment_exists is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Bank party not found",
            )
        record = (
            db.query(UserEnquiry)
            .filter(
                UserEnquiry.id == party_id,
                UserEnquiry.is_active.is_(True),
            )
            .first()
        )
    else:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Bank party not found",
        )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Bank party not found",
        )
    return _party_details(party_type, record)


def _database_call(operation: Callable[[], Any]) -> Any:
    try:
        return operation()
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(error),
        ) from error
    except IntegrityError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Bank record violates a database constraint",
        ) from error
    except SQLAlchemyError as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Bank database operation failed",
        ) from error


def _register_crud_routes(
    path: str,
    resource_name: str,
    model: type,
    create_schema: type[BaseModel],
    update_schema: type[BaseModel],
    read_schema: type[BaseModel],
) -> None:

    def list_records(db: Session = Depends(get_db)):
        return _database_call(
            lambda: BankService.get_all(db, model)
        )

    def get_record(
        record_id: int,
        db: Session = Depends(get_db),
    ):
        record = _database_call(
            lambda: BankService.get_by_id(db, model, record_id)
        )

        if record is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"{resource_name} not found",
            )

        return record

    def create_record(
        payload: BaseModel,
        db: Session = Depends(get_db),
    ):
        return _database_call(
            lambda: BankService.create(db, model, payload)
        )

    def update_record(
        record_id: int,
        payload: BaseModel,
        db: Session = Depends(get_db),
    ):
        record = _database_call(
            lambda: BankService.get_by_id(db, model, record_id)
        )

        if record is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"{resource_name} not found",
            )

        return _database_call(
            lambda: BankService.update(db, record, payload)
        )

    def delete_record(
        record_id: int,
        db: Session = Depends(get_db),
    ) -> Response:
        record = _database_call(
            lambda: BankService.get_by_id(db, model, record_id)
        )

        if record is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"{resource_name} not found",
            )

        _database_call(
            lambda: BankService.delete(db, record)
        )

        return Response(
            status_code=status.HTTP_204_NO_CONTENT
        )

    # Apply the actual Pydantic schemas dynamically.
    create_record.__annotations__["payload"] = create_schema
    update_record.__annotations__["payload"] = update_schema

    endpoints = (
        ("list", list_records),
        ("get", get_record),
        ("create", create_record),
        ("update", update_record),
        ("delete", delete_record),
    )

    for action, endpoint in endpoints:
        endpoint.__name__ = (
            f"{action}_{resource_name.replace('-', '_')}"
        )

    router.add_api_route(
        path,
        list_records,
        methods=["GET"],
        response_model=list[read_schema],
    )

    router.add_api_route(
        f"{path}/{{record_id}}",
        get_record,
        methods=["GET"],
        response_model=read_schema,
    )

    router.add_api_route(
        path,
        create_record,
        methods=["POST"],
        response_model=read_schema,
        status_code=status.HTTP_201_CREATED,
    )

    router.add_api_route(
        f"{path}/{{record_id}}",
        update_record,
        methods=["PUT"],
        response_model=read_schema,
    )

    router.add_api_route(
        f"{path}/{{record_id}}",
        delete_record,
        methods=["DELETE"],
        status_code=status.HTTP_204_NO_CONTENT,
        response_class=Response,
        response_model=None,
    )


_register_crud_routes(
    "/passbooks",
    "bank-passbook",
    BankPassbook,
    BankPassbookCreate,
    BankPassbookUpdate,
    BankPassbookRead,
)

_register_crud_routes(
    "/books",
    "bank-book",
    BankBook,
    BankBookCreate,
    BankBookUpdate,
    BankBookRead,
)

_register_crud_routes(
    "/receipts",
    "bank-receipt",
    BankReceipt,
    BankReceiptCreate,
    BankReceiptUpdate,
    BankReceiptRead,
)

_register_crud_routes(
    "/receipt-items",
    "bank-receipt-item",
    BankReceiptItem,
    BankReceiptItemCreate,
    BankReceiptItemUpdate,
    BankReceiptItemRead,
)

_register_crud_routes(
    "/payments",
    "bank-payment",
    BankPayment,
    BankPaymentCreate,
    BankPaymentUpdate,
    BankPaymentRead,
)

_register_crud_routes(
    "/payment-items",
    "bank-payment-item",
    BankPaymentItem,
    BankPaymentItemCreate,
    BankPaymentItemUpdate,
    BankPaymentItemRead,
)

_register_crud_routes(
    "/reconciliations",
    "bank-reconciliation",
    BankReconciliation,
    BankReconciliationCreate,
    BankReconciliationUpdate,
    BankReconciliationRead,
)