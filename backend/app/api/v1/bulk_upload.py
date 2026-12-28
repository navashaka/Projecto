from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.hr.attendance import service as attendance_service
from app.hr.attendance.schemas import AttendanceCreate
from app.hr.company_holidays.models import CompanyHoliday
from app.hr.company_holidays.schemas import CompanyHolidayCreate
from app.hr.designations.models import Designation
from app.hr.designations.schemas import DesignationCreate
from app.hr.employee_references import resolve_candidate_reference
from app.hr.forms.router import _validate_payload, create_hr_form_record_in_session
from app.hr.recruitment.schemas import UserEnquiryCreate
from app.hr.recruitment.service import UserEnquiryService
from app.hr.salary_details.models import SalaryDetails
from app.hr.salary_details.schemas import SalaryDetailsCreate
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
    BankPassbookCreate,
    BankPaymentCreate,
    BankPaymentItemCreate,
    BankReceiptCreate,
    BankReceiptItemCreate,
    BankReconciliationCreate,
)
from app.modules.bank.service import BankService
from app.modules.gl import service as gl_service
from app.modules.gl.models import CostElement
from app.modules.gl.schemas import (
    ContraEntryCreate,
    CostElementCreate,
    CreditNoteCreate,
    DebitNoteCreate,
    JournalEntryCreate,
)
from app.modules.module_forms.router import create_form_record_in_session
from app.modules.production import schemas as production_schemas
from app.modules.production.service import ProductionService
from app.modules.profile.models import Profile
from app.modules.profile.schemas import ProfileCreate
from app.modules.profile.service import ProfileService
from app.schemas.purchase import PurchaseFormWrite
from app.services.purchase_service import (
    PurchaseService,
    PurchaseValidationError,
)

router = APIRouter(prefix="/bulk-upload", tags=["bulk-upload"])

BulkOperation = Literal[
    "candidate-enquiry",
    "attendance",
    "hr-form",
    "company-holiday",
    "designation",
    "salary-details",
    "purchase-form",
    "module-form",
    "bank-record",
    "bank-transaction",
    "gl-transaction",
    "gl-cost-element",
    "production-product",
    "production-entry",
    "profile",
    "create-organization",
]


class BulkUploadRow(BaseModel):
    model_config = ConfigDict(extra="forbid")

    operation: BulkOperation
    resource: str | None = None
    module: str | None = None
    payload: dict[str, Any]
    line_payload: dict[str, Any] | None = None


class BulkUploadRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    rows: list[BulkUploadRow] = Field(min_length=1, max_length=500)


class BulkUploadResponse(BaseModel):
    count: int


BANK_RECORDS: dict[str, tuple[type, type[BaseModel]]] = {
    "passbooks": (BankPassbook, BankPassbookCreate),
    "books": (BankBook, BankBookCreate),
    "reconciliations": (BankReconciliation, BankReconciliationCreate),
}
BANK_TRANSACTIONS: dict[str, tuple[type, type[BaseModel], type, type[BaseModel], str]] = {
    "receipts": (
        BankReceipt,
        BankReceiptCreate,
        BankReceiptItem,
        BankReceiptItemCreate,
        "receipt_id",
    ),
    "payments": (
        BankPayment,
        BankPaymentCreate,
        BankPaymentItem,
        BankPaymentItemCreate,
        "payment_id",
    ),
}
GL_CREATORS: dict[str, tuple[type[BaseModel], Any]] = {
    "contra-entries": (ContraEntryCreate, gl_service.create_contra),
    "journal-entries": (JournalEntryCreate, gl_service.create_journal),
    "credit-notes": (CreditNoteCreate, gl_service.create_credit_note),
    "debit-notes": (DebitNoteCreate, gl_service.create_debit_note),
}


def _required_resource(row: BulkUploadRow) -> str:
    if not row.resource:
        raise ValueError("A resource is required for this upload.")
    return row.resource


def _create_row(db: Session, row: BulkUploadRow) -> None:
    if row.operation == "candidate-enquiry":
        payload = UserEnquiryCreate.model_validate(row.payload)
        UserEnquiryService.create_enquiry(db, payload, commit=False)
        return

    if row.operation == "attendance":
        payload = AttendanceCreate.model_validate(row.payload)
        attendance_service.create_attendance(db, payload, commit=False)
        return

    if row.operation == "hr-form":
        form_type = _required_resource(row)
        create_hr_form_record_in_session(
            db,
            form_type,
            row.payload,
            validate_designation=False,
        )
        return

    if row.operation == "company-holiday":
        payload = CompanyHolidayCreate.model_validate(row.payload)
        db.add(CompanyHoliday(**payload.model_dump()))
        db.flush()
        return

    if row.operation == "designation":
        payload = DesignationCreate.model_validate(row.payload)
        db.add(Designation(**payload.model_dump()))
        db.flush()
        return

    if row.operation == "salary-details":
        _validate_payload("salary", row.payload)
        salary_fields = {
            "employee_code": row.payload["employeeCode"],
            "effective_date": f'{row.payload["month"]}-01',
        }
        salary_field_mapping = {
            "salaryOfferedCtc": "salary_offered_ctc",
            "yearlyIncrement": "yearly_increment",
            "basic": "basic",
            "allowance1": "allowance1",
            "allowance2": "allowance2",
            "allowance3": "allowance3",
            "allowance4": "allowance4",
            "allowance5": "allowance5",
            "allowance6": "allowance6",
            "arrears": "arrears",
            "gross": "gross",
            "epf": "epf_deduction",
            "esiInsurance": "esi_insurance_deduction",
            "tds": "tds",
            "canteenDeductions": "canteen_deduction",
            "advance": "advance_deduction",
            "loanEmi": "loan_emi",
            "totalDeductions": "total_deductions",
            "netSalary": "net_salary",
            "employerEpf": "epf_employer_share",
            "employerEsi": "esi_employer_share",
            "employerInsurance": "insurance_employer_share",
            "transportAllowance": "transport_allowance",
            "canteenAllowance": "canteen_allowance",
            "bonus": "bonus",
            "totalCtc": "total_ctc",
        }
        salary_fields.update(
            {
                target: row.payload[source]
                for source, target in salary_field_mapping.items()
                if row.payload.get(source) not in (None, "")
            }
        )
        payload = SalaryDetailsCreate.model_validate(salary_fields)
        candidate_id = resolve_candidate_reference(db, payload.employee_code)
        if candidate_id is None:
            raise ValueError("Employee code does not match an existing employee.")
        salary_fields = payload.model_dump()
        salary_fields["employee_code"] = candidate_id
        db.add(SalaryDetails(**salary_fields))
        db.flush()
        return

    if row.operation == "purchase-form":
        form_type = _required_resource(row)
        try:
            PurchaseService.model_for(form_type)
        except KeyError as error:
            raise HTTPException(status_code=404, detail="Purchase form not found.") from error
        PurchaseFormWrite.model_validate({"payload": row.payload})
        PurchaseService.create(db, form_type, row.payload, commit=False)
        return

    if row.operation == "module-form":
        module = row.module
        if module not in {"ar", "gl", "inventory"}:
            raise ValueError("Unsupported module-form module.")
        create_form_record_in_session(
            module, _required_resource(row), row.payload, db, commit=False
        )
        return

    if row.operation == "bank-record":
        resource = _required_resource(row)
        mapping = BANK_RECORDS.get(resource)
        if mapping is None:
            raise HTTPException(status_code=404, detail="Bank bulk resource not found.")
        model, create_schema = mapping
        payload = create_schema.model_validate(row.payload)
        BankService.create(db, model, payload, commit=False)
        return

    if row.operation == "bank-transaction":
        resource = _required_resource(row)
        mapping = BANK_TRANSACTIONS.get(resource)
        if mapping is None or row.line_payload is None:
            raise HTTPException(status_code=422, detail="Invalid bank transaction upload.")
        parent_model, parent_schema, line_model, line_schema, foreign_key = mapping
        parent = BankService.create(
            db,
            parent_model,
            parent_schema.model_validate(row.payload),
            commit=False,
        )
        line_payload = {**row.line_payload, foreign_key: parent.id}
        BankService.create(
            db,
            line_model,
            line_schema.model_validate(line_payload),
            commit=False,
        )
        return

    if row.operation == "gl-transaction":
        resource = _required_resource(row)
        mapping = GL_CREATORS.get(resource)
        if mapping is None:
            raise HTTPException(status_code=404, detail="GL bulk resource not found.")
        create_schema, creator = mapping
        payload = create_schema.model_validate(row.payload)
        creator(db, payload.model_dump(), commit=False)
        return

    if row.operation == "gl-cost-element":
        payload = CostElementCreate.model_validate(row.payload)
        name = payload.name.strip()
        if not name:
            raise ValueError("Cost Element name is required.")
        db.add(CostElement(name=name))
        db.flush()
        return

    if row.operation == "production-product":
        payload = production_schemas.ProductionCreate.model_validate(row.payload)
        ProductionService.create(db, payload, commit=False)
        return

    if row.operation == "production-entry":
        payload = production_schemas.ProductionEntryCreate.model_validate(row.payload)
        ProductionService.create_entry(db, payload, commit=False)
        return

    if row.operation in {"profile", "create-organization"}:
        payload = ProfileCreate.model_validate(row.payload)
        ProfileService.create(db, Profile, payload, commit=False)
        return

    raise HTTPException(status_code=422, detail="Unsupported bulk upload operation.")


def _order_gl_group_rows(
    indexed_rows: list[tuple[int, BulkUploadRow]],
) -> list[tuple[int, BulkUploadRow]]:
    if not indexed_rows or not all(
        row.operation == "module-form"
        and row.module == "gl"
        and row.resource == "groups"
        for _, row in indexed_rows
    ):
        return indexed_rows

    row_by_name: dict[str, int] = {}
    for index, row in indexed_rows:
        name = str(row.payload.get("groupName") or "").strip()
        if not name:
            continue
        key = name.lower()
        if key in row_by_name:
            raise ValueError(f"GL group name '{name}' appears more than once in the upload.")
        row_by_name[key] = index

    indexed_by_number = dict(indexed_rows)
    visited: set[int] = set()
    visiting: set[int] = set()
    ordered: list[tuple[int, BulkUploadRow]] = []

    def visit(index: int) -> None:
        if index in visiting:
            raise ValueError("GL group upload contains a parent hierarchy cycle.")
        if index in visited:
            return
        visiting.add(index)
        row = indexed_by_number[index]
        parent_name = str(row.payload.get("parentGroup") or "").strip()
        if parent_name and not parent_name.isdigit():
            parent_index = row_by_name.get(parent_name.lower())
            if parent_index is not None:
                visit(parent_index)
        visiting.remove(index)
        visited.add(index)
        ordered.append((index, row))

    for index, _ in indexed_rows:
        visit(index)
    return ordered


@router.post(
    "/",
    response_model=BulkUploadResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_bulk_upload(
    request: BulkUploadRequest,
    db: Session = Depends(get_db),
) -> BulkUploadResponse:
    indexed_rows = list(enumerate(request.rows, start=2))
    try:
        indexed_rows = _order_gl_group_rows(indexed_rows)
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(error),
        ) from error

    try:
        with db.begin():
            for index, row in indexed_rows:
                try:
                    _create_row(db, row)
                except HTTPException as error:
                    raise HTTPException(
                        status_code=error.status_code,
                        detail=f"Row {index}: {error.detail}",
                    ) from error
                except (ValidationError, PurchaseValidationError, ValueError) as error:
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                        detail=f"Row {index}: {error}",
                    ) from error
                except IntegrityError as error:
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail=f"Row {index} violates a database constraint or foreign-key relationship.",
                    ) from error
                except SQLAlchemyError as error:
                    raise HTTPException(
                        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                        detail=f"Database operation failed at row {index}.",
                    ) from error
    except HTTPException:
        raise
    except IntegrityError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Bulk upload violates a database constraint; no records were saved.",
        ) from error
    except SQLAlchemyError as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Bulk database operation failed; no records were saved.",
        ) from error
    return BulkUploadResponse(count=len(request.rows))
