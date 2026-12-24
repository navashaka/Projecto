"""Purchase form validation, mapping, and persistence."""

from datetime import date
from decimal import Decimal, InvalidOperation
import json
from typing import Any

from sqlalchemy import func, or_, select, text
from sqlalchemy.orm import Session

from app.models.purchase_invoice import (
    PurchaseAdvanceRequisition,
    PurchaseOrder,
    PurchaseQuotationComparison,
    PurchaseVendor,
)
from app.modules.bank.models import BankPayment, BankPaymentItem
from app.repositories.purchase_repository import PURCHASE_MODELS, PurchaseRepository

FIELDS: dict[str, set[str]] = {
    "vendors": {
        "vendorName", "email", "phone", "streetNumber",
        "streetName", "city", "state", "country", "zipcode", "pan", "gstin",
        "bankName", "accountNumber", "ifscCode", "msmeStatus",
    },
    "advance-requisitions": {
        "vendorname", "streetNumber", "streetName", "city", "state", "country",
        "zipcode", "bankName", "accountNumber", "ifscCode",
        "purchaseOrderNumber", "purchaseOrderDate",
        "priority", "payBy",
        "PurchaseOrderValueBeforeGST", "purchaseOrderValueAfterGST",
        "advanceRequestedAmount", "createdBy", "checkedBy", "approvedBy",
    },
    "quotation-comparisons": {
        "vendorname", "streetNumber", "streetName", "city", "state", "country",
        "zipcode", "validityTill", "quotationNumber", "quotationDate", "item", "description",
        "quantity", "uom", "rate", "amount", "totalAmount", "deliveryterms",
        "paymentterms", "additionalTerms&Conditions",
    },
    "orders": {
        "orderNumber", "orderDate", "indentNumber", "indentDate",
        "quotationNumber", "quotationDate", "vendorname", "streetNumber",
        "streetName", "city", "state", "country", "zipcode",
        "bankName", "accountNumber", "ifscCode", "item", "description",
        "quantity", "uom", "rate", "amount", "totalAmount", "Deliveryterms",
        "Paymentterms", "defaultTerms&Conditions",
        "additionalTerms&Conditions",
    },
}

DATE_FIELDS: dict[str, set[str]] = {
    "advance-requisitions": {"purchaseOrderDate", "payBy"},
    "quotation-comparisons": {"quotationDate", "validityTill"},
    "orders": {"orderDate", "indentDate", "quotationDate"},
}

NUMBER_FIELDS: dict[str, set[str]] = {
    "advance-requisitions": {
        "PurchaseOrderValueBeforeGST", "purchaseOrderValueAfterGST",
        "advanceRequestedAmount",
    },
    "quotation-comparisons": {"quantity", "rate", "amount", "totalAmount"},
    "orders": {"quantity", "rate", "amount", "totalAmount"},
}

MAX_LENGTHS: dict[str, dict[str, int]] = {
    "vendors": {
        "vendorName": 255, "email": 255, "phone": 20, "contactPersonName": 255,
        "streetNumber": 100,
        "streetName": 255, "city": 100, "state": 100, "country": 100,
        "zipcode": 20, "pan": 20, "gstin": 20, "bankName": 150,
        "accountNumber": 50, "ifscCode": 20, "msmeStatus": 50,
        "msmeNumber": 50, "activity": 100,
    },
    "advance-requisitions": {
        "vendorname": 255, "purchaseOrderNumber": 100,
        "createdBy": 100, "checkedBy": 100, "approvedBy": 100,
    },
    "quotation-comparisons": {"vendorname": 255, "quotationNumber": 50},
    "orders": {
        "orderNumber": 50, "indentNumber": 100, "quotationNumber": 100,
        "vendorname": 255, "createdBy": 100, "checkedBy": 100, "approvedBy": 100,
    },
}


class PurchaseValidationError(ValueError):
    pass


class PurchaseConflictError(ValueError):
    pass


COLLECTION_FIELDS = {"items", "vendors"}
OPTIONAL_FIELDS = {
    "taxType", "subtotal", "taxAmount", "grandTotal",
    "addresses", "bankAccounts", "quotationDocument", "contactPersonName",
    "bankDetails", "msmeDetails", "msmeNumber", "activity",
    "createdBy", "checkedBy", "approvedBy",
    "select gst purchased by", "select gst delivery at",
    "vendorId", "purchaseOrderId", "createdByEmployeeId",
    "createdByEmployeeName", "createdByDesignation",
    "createdBySignature",
}


def _validate_payload(form_type: str, payload: dict[str, Any]) -> dict[str, Any]:
    expected = FIELDS[form_type]
    missing = expected - payload.keys()
    extra = payload.keys() - expected - COLLECTION_FIELDS - OPTIONAL_FIELDS
    if missing:
        raise PurchaseValidationError(
            f"Missing required Purchase fields: {', '.join(sorted(missing))}"
        )
    if extra:
        raise PurchaseValidationError(
            f"Unexpected Purchase fields: {', '.join(sorted(extra))}"
        )

    values: dict[str, Any] = {}
    for key in expected:
        value = payload[key]
        if isinstance(value, bool) or not isinstance(value, (str, int, float, Decimal)):
            raise PurchaseValidationError(f"{key} must be a string or number")
        text_value = str(value).strip()
        if not text_value:
            raise PurchaseValidationError(f"{key} is required")
        max_length = MAX_LENGTHS.get(form_type, {}).get(key)
        if max_length is not None and len(text_value) > max_length:
            raise PurchaseValidationError(
                f"{key} must be no longer than {max_length} characters"
            )
        if key in DATE_FIELDS.get(form_type, set()):
            try:
                date.fromisoformat(text_value)
            except ValueError as error:
                raise PurchaseValidationError(f"{key} must be a valid ISO date") from error
        if key in NUMBER_FIELDS.get(form_type, set()):
            try:
                number = Decimal(text_value)
            except (InvalidOperation, ValueError) as error:
                raise PurchaseValidationError(f"{key} must be a finite number") from error
            if not number.is_finite():
                raise PurchaseValidationError(f"{key} must be a finite number")
            if abs(number) >= Decimal("10000000000000"):
                raise PurchaseValidationError(f"{key} exceeds the supported numeric range")
            try:
                has_extra_precision = number.quantize(Decimal("0.01")) != number
            except InvalidOperation as error:
                raise PurchaseValidationError(
                    f"{key} exceeds the supported numeric precision"
                ) from error
            if has_extra_precision:
                raise PurchaseValidationError(
                    f"{key} supports no more than two decimal places"
                )
        values[key] = text_value

    for key in COLLECTION_FIELDS & payload.keys():
        values[key] = payload[key]
    for key in OPTIONAL_FIELDS & payload.keys():
        value = payload[key]
        if key == "contactPersonName" and len(str(value)) > 255:
            raise PurchaseValidationError(
                "contactPersonName must be no longer than 255 characters"
            )
        values[key] = value

    if form_type == "vendors":
        if values["msmeStatus"] not in {"Registered", "Unregistered"}:
            raise PurchaseValidationError("msmeStatus is invalid")
        if values["msmeStatus"] == "Registered":
            activity = str(values.get("activity", "")).strip()
            msme_number = str(values.get("msmeNumber", "")).strip()
            if not activity:
                raise PurchaseValidationError("activity is required for Registered MSME")
            if not msme_number:
                raise PurchaseValidationError("msmeNumber is required for Registered MSME")
            if activity not in {
                "Manufacturing", "Manufacturer", "Service", "Service Provider",
                "Trading", "Trader",
            }:
                raise PurchaseValidationError("activity is invalid")
        email = values["email"]
        if email.count("@") != 1 or "." not in email.rsplit("@", 1)[-1]:
            raise PurchaseValidationError("email must be a valid email address")
    if form_type == "advance-requisitions":
        if values["priority"] not in {"Low", "Medium", "High"}:
            raise PurchaseValidationError("priority is invalid")
    return values


def _parse_collection(value: Any) -> list[dict[str, Any]]:
    if isinstance(value, str):
        try:
            value = json.loads(value)
        except json.JSONDecodeError as error:
            raise PurchaseValidationError("Collection payload is invalid JSON") from error
    if not isinstance(value, list):
        return []
    return [item for item in value if isinstance(item, dict)]


def _vendors_from_items(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    vendors: list[dict[str, Any]] = []
    for item in items:
        vendor_name = str(
            item.get("vendorName", item.get("vendorname", ""))
        ).strip()
        if not vendor_name:
            continue
        vendor = next(
            (
                existing
                for existing in vendors
                if str(existing.get("vendorName", "")).casefold()
                == vendor_name.casefold()
            ),
            None,
        )
        if vendor is None:
            vendor = {
                "vendorName": vendor_name,
                "address": {
                    "streetNumber": item.get("streetNumber", ""),
                    "streetName": item.get("streetName", ""),
                    "city": item.get("city", ""),
                    "state": item.get("state", ""),
                    "country": item.get("country", ""),
                    "zipcode": item.get("zipcode", ""),
                },
                "items": [],
            }
            vendors.append(vendor)
        vendor["items"].append(item)
    return vendors


def _normalize_items(values: dict[str, Any]) -> tuple[list[dict[str, Any]], Decimal, Decimal]:
    rows = _parse_collection(values.get("items"))
    if not rows:
        rows = [{
            "item": values["item"],
            "description": values["description"],
            "quantity": values["quantity"],
            "uom": values["uom"],
            "rate": values["rate"],
            "gstRate": values.get("gstRate", "0"),
        }]

    normalized: list[dict[str, Any]] = []
    subtotal = Decimal("0")
    tax_amount = Decimal("0")
    for row in rows:
        quantity = _as_decimal(str(row.get("quantity", "0")))
        rate = _as_decimal(str(row.get("rate", "0")))
        gst_rate_value = row.get("gstRate", row.get("gst_rate"))
        gst_rate = (
            Decimal("18")
            if gst_rate_value is None or not str(gst_rate_value).strip()
            else _as_decimal(str(gst_rate_value))
        )
        amount = (quantity * rate).quantize(Decimal("0.01"))
        tax = (amount * gst_rate / Decimal("100")).quantize(Decimal("0.01"))
        subtotal += amount
        tax_amount += tax
        normalized.append({
            **row,
            "item": str(row.get("item", row.get("itemId", ""))),
            "description": str(row.get("description", "")),
            "quantity": float(quantity),
            "uom": str(row.get("uom", "")),
            "rate": float(rate),
            "gstRate": float(gst_rate),
            "amount": float(amount),
            "taxAmount": float(tax),
        })
    return normalized, subtotal.quantize(Decimal("0.01")), tax_amount.quantize(Decimal("0.01"))


def _as_date(value: str) -> date:
    return date.fromisoformat(value)


def _as_decimal(value: str) -> Decimal:
    return Decimal(value)


def _as_json_number(value: str) -> float:
    return float(_as_decimal(value))


def _next_quotation_number(db: Session) -> str:
    if db.get_bind().dialect.name == "postgresql":
        next_id = int(
            db.execute(
                text("SELECT nextval('purchase_quotation_comparison_id_seq')")
            ).scalar_one()
        )
    else:
        next_id = int(
            db.execute(
                select(func.max(PurchaseQuotationComparison.id))
            ).scalar_one() or 0
        ) + 1
    return f"QUO-{next_id:06d}"


def _next_purchase_order_number(db: Session) -> str:
    if db.get_bind().dialect.name == "postgresql":
        next_id = int(
            db.execute(
                text("SELECT nextval('purchase_order_id_seq')")
            ).scalar_one()
        )
    else:
        next_id = int(
            db.execute(select(func.max(PurchaseOrder.id))).scalar_one() or 0
        ) + 1
    return f"PO-{next_id:06d}"


def _lookup_vendor_id(db: Session, vendor_name: str) -> int | None:
    matches = (
        db.query(PurchaseVendor)
        .filter(func.lower(PurchaseVendor.vendor_name) == vendor_name.strip().lower())
        .limit(2)
        .all()
    )
    return matches[0].id if len(matches) == 1 else None


def _json_value(value: Any, *keys: str) -> str:
    if not isinstance(value, dict):
        return ""
    for key in keys:
        if key in value and value[key] is not None:
            return str(value[key])
    return ""


def _merge_json(existing: Any, updates: dict[str, Any]) -> dict[str, Any]:
    retained = existing.copy() if isinstance(existing, dict) else {}
    retained.update(updates)
    return retained


def _address_payload(values: dict[str, str], existing: Any = None) -> dict[str, Any]:
    return _merge_json(
        existing,
        {
            "streetNumber": values["streetNumber"],
            "streetName": values["streetName"],
            "city": values["city"],
            "state": values["state"],
            "country": values["country"],
            "zipcode": values["zipcode"],
        },
    )


def _bank_payload(values: dict[str, str], existing: Any = None) -> dict[str, Any]:
    return _merge_json(
        existing,
        {
            "bankDetails": values.get("bankDetails", ""),
            "bankName": values["bankName"],
            "accountNumber": values["accountNumber"],
            "ifscCode": values["ifscCode"],
        },
    )


def _merge_collection(existing: Any, updates: dict[str, Any]) -> list[dict[str, Any]]:
    items = existing[:] if isinstance(existing, list) else []
    if items and isinstance(items[0], dict):
        items[0] = _merge_json(items[0], updates)
    else:
        items.insert(0, updates)
    return items


def _employee_details(db: Session, employee_id: Any) -> dict[str, Any] | None:
    try:
        candidate_id = int(employee_id)
    except (TypeError, ValueError):
        return None
    row = db.execute(
        text(
            """
            SELECT candidate.id, candidate.candidate_name, employment.designation,
                   employment.employee_signature
            FROM hr_candidate_enquiry AS candidate
            LEFT JOIN LATERAL (
                SELECT designation, employee_signature
                FROM hr_on_employment
                WHERE employee_refno_id = candidate.id
                ORDER BY id DESC LIMIT 1
            ) AS employment ON TRUE
            WHERE candidate.id = :candidate_id
            """
        ),
        {"candidate_id": candidate_id},
    ).mappings().first()
    if row is None:
        return None
    return {
        "employeeId": row["id"],
        "employeeName": row["candidate_name"],
        "designation": row["designation"],
        "signature": row["employee_signature"],
    }


def _sync_bank_payment(db: Session, record: PurchaseAdvanceRequisition) -> None:
    bank = record.vendor_bank_details if isinstance(record.vendor_bank_details, dict) else {}
    payment = (
        db.query(BankPayment)
        .filter(BankPayment.advance_requisition_id == record.id)
        .first()
    )
    if payment is None:
        payment = BankPayment(
            advance_requisition_id=record.id,
            bank_name=str(bank.get("bankName") or "Vendor Bank"),
            payment_voucher_date=date.today(),
            total_bank_amount=record.advance_requested_amount,
            total_credit_amount=record.advance_requested_amount,
            description=f"Advance requisition {record.id} - PO {record.purchase_order_no or ''}",
        )
        db.add(payment)
        db.flush()
    else:
        payment.bank_name = str(bank.get("bankName") or "Vendor Bank")
        payment.payment_voucher_date = date.today()
        payment.total_bank_amount = record.advance_requested_amount
        payment.total_credit_amount = record.advance_requested_amount
        payment.description = f"Advance requisition {record.id} - PO {record.purchase_order_no or ''}"

    item = (
        db.query(BankPaymentItem)
        .filter(BankPaymentItem.payment_id == payment.id)
        .first()
    )
    if item is None:
        item = BankPaymentItem(
            payment_id=payment.id,
            recipient_gl_account=str(bank.get("accountNumber") or ""),
            bill_reference=record.purchase_order_no,
            debit_amount=record.advance_requested_amount,
        )
        db.add(item)
    else:
        item.recipient_gl_account = str(bank.get("accountNumber") or "")
        item.bill_reference = record.purchase_order_no
        item.debit_amount = record.advance_requested_amount


class PurchaseService:
    @staticmethod
    def model_for(form_type: str) -> type:
        model = PURCHASE_MODELS.get(form_type)
        if model is None:
            raise KeyError(form_type)
        return model

    @staticmethod
    def list_records(db: Session, form_type: str) -> list:
        return PurchaseRepository.get_all(db, PurchaseService.model_for(form_type))

    @staticmethod
    def get_record(db: Session, form_type: str, record_id: int):
        return PurchaseRepository.get_by_id(
            db, PurchaseService.model_for(form_type), record_id
        )

    @staticmethod
    def create(
        db: Session,
        form_type: str,
        payload: dict[str, Any],
        *,
        commit: bool = True,
    ):
        payload = dict(payload)
        if (
            form_type == "quotation-comparisons"
            and not str(payload.get("quotationNumber", "")).strip()
        ):
            payload["quotationNumber"] = "AUTO"
        payload = dict(payload)
        if form_type == "orders":
            if not str(payload.get("orderNumber", "")).strip():
                payload["orderNumber"] = "AUTO"
            if not str(payload.get("orderDate", "")).strip():
                payload["orderDate"] = date.today().isoformat()
        values = _validate_payload(form_type, payload)

        if form_type == "vendors":
            record = PurchaseVendor(
                vendor_name=values["vendorName"],
                email_id=values["email"],
                contact_no=values["phone"],
                contact_person_name=values.get("contactPersonName", ""),
                street_no=values["streetNumber"],
                street_name=values["streetName"],
                city=values["city"],
                state=values["state"],
                country=values["country"],
                pin=values["zipcode"],
                pan=values["pan"],
                gstn=values["gstin"],
                bank_details=values.get("bankDetails", ""),
                bank_name=values["bankName"],
                account_no=values["accountNumber"],
                ifsc=values["ifscCode"],
                msme_details=values.get("msmeDetails", ""),
                msme_status=values["msmeStatus"],
                msme_no=values.get("msmeNumber", ""),
                activity=values.get("activity", ""),
                addresses=_parse_collection(values.get("addresses")),
                bank_accounts=_parse_collection(values.get("bankAccounts")),
            )
        elif form_type == "advance-requisitions":
            purchase_order_id = values.get("purchaseOrderId")
            if purchase_order_id:
                order = db.query(PurchaseOrder).filter(
                    PurchaseOrder.id == int(purchase_order_id)
                ).first()
                if order is None:
                    raise PurchaseValidationError("purchaseOrderId is invalid")
            employee_details = _employee_details(
                db, values.get("createdByEmployeeId")
            )
            record = PurchaseAdvanceRequisition(
                vendor_id=_lookup_vendor_id(db, values["vendorname"]),
                vendor_name=values["vendorname"],
                vendor_address=_address_payload(values),
                vendor_bank_details=_bank_payload(values),
                purchase_order_no=values["purchaseOrderNumber"],
                purchase_order_id=int(purchase_order_id) if purchase_order_id else None,
                purchase_order_date=_as_date(values["purchaseOrderDate"]),
                priority=values["priority"],
                pay_by=_as_date(values["payBy"]),
                purchase_order_value_before_gst=_as_decimal(
                    values["PurchaseOrderValueBeforeGST"]
                ),
                purchase_order_value_with_gst=_as_decimal(
                    values["purchaseOrderValueAfterGST"]
                ),
                advance_requested_amount=_as_decimal(values["advanceRequestedAmount"]),
                created_by=values["createdBy"],
                created_by_employee_id=(
                    employee_details["employeeId"] if employee_details else None
                ),
                created_by_details=employee_details,
                checked_by=values["checkedBy"],
                approved_by=values["approvedBy"],
            )
        elif form_type == "quotation-comparisons":
            items, subtotal, tax_amount = _normalize_items(values)
            vendors = _parse_collection(values.get("vendors"))
            if not vendors:
                vendors = _vendors_from_items(items)
            if not vendors:
                vendors = [{
                    "vendorId": values.get("vendorId"),
                    "vendorName": values["vendorname"],
                    "address": _address_payload(values),
                    "quotationNumber": values["quotationNumber"],
                    "quotationDate": values["quotationDate"],
                    "items": items,
                }]
            record = PurchaseQuotationComparison(
                comparison_no=_next_quotation_number(db),
                comparison_date=_as_date(values["quotationDate"]),
                validity_till=_as_date(values["validityTill"]),
                vendors=vendors,
                items=items,
                total_amount=subtotal,
                tax_amount=tax_amount,
                grand_total=subtotal + tax_amount,
                delivery_terms=values["deliveryterms"],
                payment_terms=values["paymentterms"],
                additional_terms_conditions=values["additionalTerms&Conditions"],
            )
        else:
            items, subtotal, tax_amount = _normalize_items(values)
            record = PurchaseOrder(
                purchase_order_no=_next_purchase_order_number(db),
                purchase_order_date=_as_date(values["orderDate"]),
                indent_no=values["indentNumber"],
                indent_date=_as_date(values["indentDate"]),
                quotation_no=values["quotationNumber"],
                quotation_date=_as_date(values["quotationDate"]),
                vendor_id=_lookup_vendor_id(db, values["vendorname"]),
                vendor_name=values["vendorname"],
                vendor_address=_address_payload(values),
                vendor_bank_details=_bank_payload(values),
                items=items,
                total_amount=subtotal,
                tax_amount=tax_amount,
                grand_total=subtotal + tax_amount,
                delivery_terms=values["Deliveryterms"],
                payment_terms=values["Paymentterms"],
                default_terms_conditions=values["defaultTerms&Conditions"],
                additional_terms_conditions=values["additionalTerms&Conditions"],
                created_by=values.get("createdBy", ""),
                checked_by=values.get("checkedBy", ""),
                approved_by=values.get("approvedBy", ""),
            )

        if form_type == "advance-requisitions":
            record = PurchaseRepository.create(db, record, commit=False)
            _sync_bank_payment(db, record)
            if commit:
                db.commit()
            else:
                db.flush()
            db.refresh(record)
            return record
        return PurchaseRepository.create(db, record, commit=commit)

    @staticmethod
    def update(db: Session, form_type: str, record, payload: dict[str, Any]):
        values = _validate_payload(form_type, payload)

        if form_type == "vendors":
            field_map = {
                "vendor_name": "vendorName",
                "email_id": "email",
                "contact_no": "phone",
                "street_no": "streetNumber",
                "street_name": "streetName",
                "city": "city",
                "state": "state",
                "country": "country",
                "pin": "zipcode",
                "pan": "pan",
                "gstn": "gstin",
                "bank_name": "bankName",
                "account_no": "accountNumber",
                "ifsc": "ifscCode",
                "msme_status": "msmeStatus",
            }
            for column, key in field_map.items():
                setattr(record, column, values[key])
            record.bank_details = values.get("bankDetails", "")
            record.msme_details = values.get("msmeDetails", "")
            record.msme_no = values.get("msmeNumber", "")
            record.activity = values.get("activity", "")
            record.contact_person_name = values.get("contactPersonName", "")
            record.addresses = _parse_collection(values.get("addresses"))
            record.bank_accounts = _parse_collection(values.get("bankAccounts"))
        elif form_type == "advance-requisitions":
            vendor_id = _lookup_vendor_id(db, values["vendorname"])
            if vendor_id is not None:
                record.vendor_id = vendor_id
            record.vendor_name = values["vendorname"]
            record.vendor_address = _address_payload(values, record.vendor_address)
            record.vendor_bank_details = _bank_payload(values, record.vendor_bank_details)
            record.purchase_order_no = values["purchaseOrderNumber"]
            if values.get("purchaseOrderId"):
                order = db.query(PurchaseOrder).filter(
                    PurchaseOrder.id == int(values["purchaseOrderId"])
                ).first()
                if order is None:
                    raise PurchaseValidationError("purchaseOrderId is invalid")
                record.purchase_order_id = int(values["purchaseOrderId"])
            record.purchase_order_date = _as_date(values["purchaseOrderDate"])
            record.priority = values["priority"]
            record.pay_by = _as_date(values["payBy"])
            record.purchase_order_value_before_gst = _as_decimal(
                values["PurchaseOrderValueBeforeGST"]
            )
            record.purchase_order_value_with_gst = _as_decimal(
                values["purchaseOrderValueAfterGST"]
            )
            record.advance_requested_amount = _as_decimal(values["advanceRequestedAmount"])
            record.created_by = values["createdBy"]
            employee_details = _employee_details(
                db, values.get("createdByEmployeeId")
            )
            record.created_by_employee_id = (
                employee_details["employeeId"] if employee_details else None
            )
            record.created_by_details = employee_details
            record.checked_by = values["checkedBy"]
            record.approved_by = values["approvedBy"]
        elif form_type == "quotation-comparisons":
            items, subtotal, tax_amount = _normalize_items(values)
            vendors = _parse_collection(values.get("vendors"))
            if not vendors:
                vendors = _vendors_from_items(items)
            if not vendors:
                vendors = [{
                    "vendorName": values["vendorname"],
                    "address": _address_payload(values),
                    "items": items,
                }]
            record.comparison_no = values["quotationNumber"]
            record.comparison_date = _as_date(values["quotationDate"])
            record.validity_till = _as_date(values["validityTill"])
            record.vendors = vendors
            record.items = items
            record.total_amount = subtotal
            record.tax_amount = tax_amount
            record.grand_total = subtotal + tax_amount
            record.delivery_terms = values["deliveryterms"]
            record.payment_terms = values["paymentterms"]
            record.additional_terms_conditions = values["additionalTerms&Conditions"]
        else:
            items, subtotal, tax_amount = _normalize_items(values)
            vendor_id = _lookup_vendor_id(db, values["vendorname"])
            if vendor_id is not None:
                record.vendor_id = vendor_id
            record.purchase_order_no = values["orderNumber"]
            record.purchase_order_date = _as_date(values["orderDate"])
            record.indent_no = values["indentNumber"]
            record.indent_date = _as_date(values["indentDate"])
            record.quotation_no = values["quotationNumber"]
            record.quotation_date = _as_date(values["quotationDate"])
            record.vendor_name = values["vendorname"]
            record.vendor_address = _address_payload(values, record.vendor_address)
            record.vendor_bank_details = _bank_payload(values, record.vendor_bank_details)
            record.items = items
            record.total_amount = subtotal
            record.tax_amount = tax_amount
            record.grand_total = subtotal + tax_amount
            record.delivery_terms = values["Deliveryterms"]
            record.payment_terms = values["Paymentterms"]
            record.default_terms_conditions = values["defaultTerms&Conditions"]
            record.additional_terms_conditions = values["additionalTerms&Conditions"]
            record.created_by = values.get("createdBy", "")
            record.checked_by = values.get("checkedBy", "")
            record.approved_by = values.get("approvedBy", "")

        record.updated_at = func.now()
        updated = PurchaseRepository.update(
            db, record, commit=form_type != "advance-requisitions"
        )
        if form_type == "advance-requisitions":
            _sync_bank_payment(db, updated)
            db.commit()
            db.refresh(updated)
        return updated

    @staticmethod
    def delete(db: Session, form_type: str, record) -> None:
        if form_type == "vendors":
            references = (
                db.query(PurchaseAdvanceRequisition.id)
                .filter(
                    or_(
                        PurchaseAdvanceRequisition.vendor_id == record.id,
                        func.lower(PurchaseAdvanceRequisition.vendor_name)
                        == record.vendor_name.lower(),
                    )
                )
                .union(
                    db.query(PurchaseOrder.id).filter(
                        or_(
                            PurchaseOrder.vendor_id == record.id,
                            func.lower(PurchaseOrder.vendor_name)
                            == record.vendor_name.lower(),
                        )
                    )
                )
                .first()
            )
            if references is not None:
                raise PurchaseConflictError(
                    "Vendor is referenced by a Purchase record and cannot be deleted"
                )
        PurchaseRepository.delete(db, record)

    @staticmethod
    def to_read(form_type: str, record) -> dict[str, Any]:
        if form_type == "vendors":
            payload = {
                "vendorName": record.vendor_name,
                "email": record.email_id,
                "phone": record.contact_no,
                "streetNumber": record.street_no,
                "streetName": record.street_name,
                "city": record.city,
                "state": record.state,
                "country": record.country,
                "zipcode": record.pin,
                "pan": record.pan,
                "gstin": record.gstn,
                "bankName": record.bank_name,
                "accountNumber": record.account_no,
                "ifscCode": record.ifsc,
                "msmeStatus": record.msme_status,
                "msmeNumber": record.msme_no,
                "activity": record.activity,
            }
            if record.bank_details:
                payload["bankDetails"] = record.bank_details
            if record.msme_details:
                payload["msmeDetails"] = record.msme_details
            if record.contact_person_name:
                payload["contactPersonName"] = record.contact_person_name
            if record.addresses:
                payload["addresses"] = json.dumps(record.addresses)
            if record.bank_accounts:
                payload["bankAccounts"] = json.dumps(record.bank_accounts)
        elif form_type == "advance-requisitions":
            employee_details = (
                record.created_by_details
                if isinstance(record.created_by_details, dict)
                else {}
            )
            payload = {
                "vendorname": record.vendor_name,
                "streetNumber": _json_value(record.vendor_address, "streetNumber", "street_no"),
                "streetName": _json_value(record.vendor_address, "streetName", "street_name"),
                "city": _json_value(record.vendor_address, "city"),
                "state": _json_value(record.vendor_address, "state"),
                "country": _json_value(record.vendor_address, "country"),
                "zipcode": _json_value(record.vendor_address, "zipcode", "pin"),
                "bankDetails": _json_value(record.vendor_bank_details, "bankDetails"),
                "bankName": _json_value(record.vendor_bank_details, "bankName", "bank_name"),
                "accountNumber": _json_value(record.vendor_bank_details, "accountNumber", "account_no"),
                "ifscCode": _json_value(record.vendor_bank_details, "ifscCode", "ifsc"),
                "purchaseOrderNumber": record.purchase_order_no,
                "purchaseOrderDate": str(record.purchase_order_date or ""),
                "priority": record.priority,
                "payBy": str(record.pay_by or ""),
                "PurchaseOrderValueBeforeGST": str(record.purchase_order_value_before_gst or ""),
                "purchaseOrderValueAfterGST": str(record.purchase_order_value_with_gst or ""),
                "advanceRequestedAmount": str(record.advance_requested_amount or ""),
                "createdBy": record.created_by,
                "createdByEmployeeId": str(record.created_by_employee_id or ""),
                "createdByEmployeeName": str(employee_details.get("employeeName") or ""),
                "createdByDesignation": str(employee_details.get("designation") or ""),
                "createdBySignature": str(employee_details.get("signature") or ""),
                "purchaseOrderId": str(record.purchase_order_id or ""),
                "checkedBy": record.checked_by,
                "approvedBy": record.approved_by,
            }
        elif form_type == "quotation-comparisons":
            vendor = record.vendors[0] if isinstance(record.vendors, list) and record.vendors else {}
            address = vendor.get("address", {}) if isinstance(vendor, dict) else {}
            item = record.items[0] if isinstance(record.items, list) and record.items else {}
            payload = {
                "vendorname": _json_value(vendor, "vendorName", "vendor_name"),
                "streetNumber": _json_value(address, "streetNumber", "street_no"),
                "streetName": _json_value(address, "streetName", "street_name"),
                "city": _json_value(address, "city"),
                "state": _json_value(address, "state"),
                "country": _json_value(address, "country"),
                "zipcode": _json_value(address, "zipcode", "pin"),
                "quotationNumber": record.comparison_no,
                "quotationDate": str(record.comparison_date or ""),
                "validityTill": str(record.validity_till or ""),
                "item": _json_value(item, "item", "item_name"),
                "description": _json_value(item, "description"),
                "quantity": _json_value(item, "quantity"),
                "uom": _json_value(item, "uom"),
                "rate": _json_value(item, "rate"),
                "amount": _json_value(item, "amount"),
                "totalAmount": str(record.grand_total or ""),
                "deliveryterms": record.delivery_terms,
                "paymentterms": record.payment_terms,
                "additionalTerms&Conditions": record.additional_terms_conditions,
                "vendors": json.dumps(record.vendors or []),
                "items": json.dumps(record.items or []),
            }
        else:
            address = record.vendor_address
            bank = record.vendor_bank_details
            item = record.items[0] if isinstance(record.items, list) and record.items else {}
            payload = {
                "orderNumber": record.purchase_order_no,
                "orderDate": str(record.purchase_order_date or ""),
                "indentNumber": record.indent_no,
                "indentDate": str(record.indent_date or ""),
                "quotationNumber": record.quotation_no,
                "quotationDate": str(record.quotation_date or ""),
                "vendorname": record.vendor_name,
                "streetNumber": _json_value(address, "streetNumber", "street_no"),
                "streetName": _json_value(address, "streetName", "street_name"),
                "city": _json_value(address, "city"),
                "state": _json_value(address, "state"),
                "country": _json_value(address, "country"),
                "zipcode": _json_value(address, "zipcode", "pin"),
                "bankDetails": _json_value(bank, "bankDetails"),
                "bankName": _json_value(bank, "bankName", "bank_name"),
                "accountNumber": _json_value(bank, "accountNumber", "account_no"),
                "ifscCode": _json_value(bank, "ifscCode", "ifsc"),
                "item": _json_value(item, "item", "item_name"),
                "description": _json_value(item, "description"),
                "quantity": _json_value(item, "quantity"),
                "uom": _json_value(item, "uom"),
                "rate": _json_value(item, "rate"),
                "amount": _json_value(item, "amount"),
                "totalAmount": str(record.grand_total or ""),
                "purchaseOrderValueBeforeGST": str(record.total_amount or ""),
                "purchaseOrderValueAfterGST": str(record.grand_total or ""),
                "Deliveryterms": record.delivery_terms,
                "Paymentterms": record.payment_terms,
                "defaultTerms&Conditions": record.default_terms_conditions,
                "additionalTerms&Conditions": record.additional_terms_conditions,
                "createdBy": record.created_by,
                "checkedBy": record.checked_by,
                "approvedBy": record.approved_by,
                "items": json.dumps(record.items or []),
            }
        return {
            "id": record.id,
            "form_type": form_type,
            "payload": {key: "" if value is None else str(value) for key, value in payload.items()},
        }
