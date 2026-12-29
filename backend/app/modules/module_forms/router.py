"""CRUD endpoints for the Inventory, AR, and GL forms."""

from __future__ import annotations

import json
from datetime import date, datetime, time, timezone
from decimal import Decimal, InvalidOperation
from functools import lru_cache
from pathlib import Path
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy import MetaData, Table, delete, func, insert, select, text, update
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session
from fastapi.responses import FileResponse

from app.api.deps import get_db

router = APIRouter(prefix="/module-forms", tags=["module-forms"])
UPLOAD_DIRECTORY = Path(__file__).resolve().parents[3] / "uploads" / "module-forms"
MAX_IMAGE_SIZE = 10 * 1024 * 1024
ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png"}


class FormWrite(BaseModel):
    model_config = ConfigDict(extra="forbid")

    payload: dict[str, Any]


class FormConfig(BaseModel):
    table: str
    aliases: dict[str, str] = {}
    children: tuple[str, str, dict[str, str]] | None = None
    lookups: dict[str, tuple[str, str]] = {}
    preserve_empty_fields: set[str] = set()
    lookup_table: str | None = None
    lookup_name: str | None = None
    auto_number: tuple[str, str] | None = None


FORMS: dict[str, dict[str, FormConfig]] = {
    "inventory": {
        "units": FormConfig(
            table="inventory_unit_of_measures",
            aliases={"formalName": "name", "numberOfDecimals": "number_of_decimals"},
            lookup_table="inventory_unit_of_measures",
            lookup_name="name",
        ),
        "stock-groups": FormConfig(
            table="inventory_stock_groups",
            aliases={"nameOfGroup": "name", "underGroup": "under_stock_group_id"},
            lookups={"underGroup": ("inventory_stock_groups", "name")},
            lookup_table="inventory_stock_groups",
            lookup_name="name",
        ),
        "stock-items": FormConfig(
            table="inventory_stock_items",
            aliases={
                "nameOfItem": "name",
                "unitOfMeasurement": "unit_of_measure_id",
                "underGroup": "stock_group_id",
                "selectCosting": "select_costing",
                "glAccount": "gl_account_id",
                "hsnSacType": "hsn_sac_type",
                "gstRate": "gst_rate",
            },
            lookups={
                "unitOfMeasurement": ("inventory_unit_of_measures", "symbol"),
                "underGroup": ("inventory_stock_groups", "name"),
                "glAccount": ("gl_accounts", "name"),
            },
            lookup_table="inventory_stock_items",
            lookup_name="name",
        ),
        "indents": FormConfig(
            table="inventory_indents",
            aliases={
                "indentNumber": "indent_no",
                "indentDate": "indent_date",
                "indentTime": "indent_time",
                "department": "department_id",
                "total": "total",
            },
            lookups={"department": ("hr_designations", "department")},
            children=("inventory_indent_items", "indent_id", {
                "product": "product",
                "itemDescription": "item_description",
                "quantity": "quantity",
            }),
            auto_number=("indent_no", "IND-"),
        ),
        "gate-entries": FormConfig(
            table="inventory_gate_entries",
            aliases={
                "gateNumber": "gate_entry_no",
                "date": "entry_date",
                "entryTime": "entry_time",
                "vendorInvoiceNumber": "vendor_invoice_no",
                "vendorInvoiceDate": "vendor_invoice_date",
                "vendorName": "vendor_id",
                "address": "vendor_address",
                "streetNumber": "street_no",
                "zipCode": "zip_code",
                "transporterName": "transporter_name",
                "vehicleNumber": "vehicle_no",
                "scanCopy": "scan_copy_path",
            },
            lookups={"vendorName": ("purchase_vendor_creation", "vendor_name")},
            children=("inventory_gate_entry_items", "gate_entry_id", {
                "item": "item_name",
                "quantity": "quantity",
                "rate": "rate",
                "amount": "amount",
            }),
            auto_number=("gate_entry_no", "GE-"),
        ),
        "material-receipt-notes": FormConfig(
            table="inventory_material_receipt_notes",
            aliases={
                "receiptNumber": "mrn_no",
                "receiptDate": "mrn_date",
                "receiptTime": "mrn_time",
                "entryDate": "gate_entry_date",
                "entryTime": "gate_entry_time",
                "vendorInvoiceNumber": "vendor_invoice_no",
                "vendorInvoiceDate": "vendor_invoice_date",
                "vendorName": "vendor_name",
                "address": "vendor_address",
                "streetNumber": "street_no",
                "zipCode": "zip_code",
                "ewayBillNumber": "eway_bill_no",
                "transporterName": "transporter_name",
                "vehicleNumber": "vehicle_no",
                "gateEntryNumber": "gate_entry_id",
                "purchaseOrderNumber": "purchase_order_id",
            },
            lookups={
                "gateEntryNumber": ("inventory_gate_entries", "gate_entry_no"),
                "purchaseOrderNumber": ("purchase_order", "purchase_order_no"),
            },
            children=("inventory_material_receipt_note_items", "mrn_id", {
                "item": "item_name",
                "quantity": "quantity",
                "rate": "rate",
                "amount": "amount",
                "gst": "gst",
                "totalAmount": "total_amount",
                "fgProduct": "fg_product_id",
            }),
            auto_number=("mrn_no", "MRN-"),
        ),
        "delivery-challans-inward": FormConfig(
            table="inventory_delivery_challan_inwards",
            aliases={
                "challanNumber": "delivery_challan_no",
                "challanDate": "delivery_challan_date",
                "workOrder": "work_order_no",
                "workOrderDate": "work_order_date",
                "jobWorker": "job_worker_id",
                "address": "vendor_address",
                "transporterName": "transporter_name",
                "vehicleNumber": "vehicle_no",
                "ewayBill": "eway_bill_required",
                "ewayBillNumber": "eway_bill_no",
                "streetNumber": "street_no",
                "zipCode": "zip_code",
            },
            lookups={
                "jobWorker": ("purchase_vendor_creation", "vendor_name"),
                "country": ("countries", "country"),
                "state": ("states", "state"),
                "zipCode": ("pincodes", "pincode"),
            },
            children=("inventory_delivery_challan_inward_items", "delivery_challan_inward_id", {
                "item": "item_name",
                "quantity": "quantity",
                "rate": "rate",
                "gst": "gst",
                "amount": "amount",
                "vendorInvoiceNumber": "vendor_invoice_no",
                "vendorInvoiceDate": "vendor_invoice_date",
            }),
            auto_number=("delivery_challan_no", "DCI-"),
        ),
        "delivery-challans-outward": FormConfig(
            table="inventory_delivery_challans",
            aliases={
                "challanNumber": "delivery_challan_no",
                "challanDate": "delivery_challan_date",
                "transporterName": "transporter_name",
                "vehicleNumber": "vehicle_no",
                "ewayBill": "eway_bill_required",
                "ewayBillNumber": "eway_bill_no",
            },
            children=("inventory_delivery_challan_items", "delivery_challan_id", {
                "item": "item_name",
                "quantity": "quantity",
                "rate": "rate",
                "gst": "gst",
                "amount": "amount",
                "vendorInvoiceNumber": "vendor_invoice_no",
                "vendorInvoiceDate": "vendor_invoice_date",
            }),
            auto_number=("delivery_challan_no", "DC-"),
        ),
        "goods-issues": FormConfig(
            table="inventory_goods_issues",
            aliases={
                "issueDate": "indent_date",
                "indentId": "indent_id",
                "department": "department_id",
            },
            lookups={
                "indentId": ("inventory_indents", "indent_no"),
                "department": ("hr_designations", "department"),
            },
            children=("inventory_goods_issue_items", "goods_issue_id", {
                "item": "item_name",
                "itemDescription": "item_description",
                "quantity": "quantity",
            }),
        ),
        "goods-issue-sales": FormConfig(
            table="inventory_goods_issue_sales",
            aliases={
                "saleNumber": "sale_order_id",
                "goodsIssueNumber": "goods_issue_no",
                "goodsIssueDateTime": "goods_issue_datetime",
            },
            lookups={
                "saleNumber": ("ar_proforma_invoices", "proforma_invoice_no"),
            },
            preserve_empty_fields={"goodsIssueDateTime"},
            children=("inventory_goods_issue_sale_items", "goods_issue_sale_id", {
                "item": "item_name",
                "description": "description",
                "quantity": "quantity",
                "rate": "rate",
                "amount": "amount",
                "gstRate": "gst_rate",
                "hsn": "hsn",
                "uom": "uom",
                "costElementId": "cost_element_id",
            }),
            auto_number=("goods_issue_no", "GIS-"),
        ),
    },
    "ar": {
        "customers": FormConfig(
            table="ar_customers",
            aliases={
                "customerName": "customer_name",
                "email": "email_id",
                "phone": "contact_no",
                "billToAddress": "bill_to_address",
                "billToStreetNumber": "street_number",
                "billToStreetName": "street_name",
                "billToCity": "city",
                "billToState": "state",
                "billToCountry": "country",
                "billToPin": "pin",
                "billToPan": "pan",
                "billToGstin": "gstn",
                "shipToAddress": "ship_to_address",
                "shipToStreetNumber": "ship_to_street_number",
                "shipToStreetName": "ship_to_street_name",
                "shipToCity": "ship_to_city",
                "shipToState": "ship_to_state",
                "shipToCountry": "ship_to_country",
                "shipToPin": "ship_to_pin",
                "shipToRegion": "ship_to_region",
                "shipToPan": "ship_to_pan",
                "shipToGstin": "ship_to_gstn",
                "contactPerson": "contact_person_name",
                "msmestatus": "msme_status",
                "msmeNumber": "msme_no",
                "MSMEDetails": "msme_details",
                "Activity": "activity",
            },
            children=("ar_customer_bank_accounts", "customer_id", {
                "accountNumber": "account_no",
                "ifscCode": "ifsc",
            }),
            lookup_table="ar_customers",
            lookup_name="customer_name",
        ),
        "quotations": FormConfig(
            table="ar_quotations",
            aliases={
                "quotationNumber": "quotation_no",
                "quotationDate": "quotation_date",
                "customer": "customer_id",
                "streetNumber": "street_number",
                "streetName": "street_name",
                "pin": "pin",
                "deliveryStreetNumber": "delivery_to_street_number",
                "deliveryStreetName": "delivery_to_street_name",
                "deliveryCity": "delivery_to_city",
                "deliveryState": "delivery_to_state",
                "deliveryCountry": "delivery_to_country",
                "deliveryPin": "delivery_to_pin",
                "itemcount": "item_count",
                "termsofdelivery": "terms_of_delivery",
                "paymentterms": "terms_of_payment",
                "otherTermsAndConditions": "other_terms_conditions",
            },
            lookups={"customer": ("ar_customers", "customer_name")},
            children=("ar_quotation_items", "quotation_id", {
                "item": "product_item_description",
                "specification": "item_specification",
                "quantity": "quantity",
                "rate": "rate",
                "amount": "amount",
                "gstRate": "gst_rate",
                "gst": "gst",
                "totalAmount": "total_amount",
            }),
            auto_number=("quotation_no", "QUO-"),
        ),
        "proforma-invoices": FormConfig(
            table="ar_proforma_invoices",
            aliases={
                "proformaNumber": "proforma_invoice_no",
                "issueDate": "proforma_invoice_date",
                "invoiceType": "proforma_invoice_type",
                "quotationNumber": "quotation_id",
                "orderBy": "order_by",
                "asm": "asm",
                "consignee": "consignee_customer_id",
                "consigneeStreetNumber": "consignee_street_number",
                "consigneeStreetName": "consignee_street_name",
                "consigneeCity": "consignee_city",
                "consigneeState": "consignee_state",
                "consigneeCountry": "consignee_country",
                "consigneePin": "consignee_zip_code",
                "consigneePan": "consignee_pan",
                "consigneeGstin": "consignee_gstn",
                "buyer": "buyer_customer_id",
                "buyerStreetNumber": "buyer_street_number",
                "buyerStreetName": "buyer_street_name",
                "buyerCity": "buyer_city",
                "buyerState": "buyer_state",
                "buyerCountry": "buyer_country",
                "buyerPin": "buyer_zip_code",
                "buyerPan": "buyer_pan",
                "buyerGstin": "buyer_gstn",
                "termsOfDelivery": "terms_of_delivery",
                "paymentTerms": "terms_of_payment",
                "otherTermsAndConditions": "other_terms_conditions",
            },
            lookups={
                "buyer": ("ar_customers", "customer_name"),
                "consignee": ("ar_customers", "customer_name"),
                "quotationNumber": ("ar_quotations", "quotation_no"),
            },
            children=("ar_proforma_invoice_items", "proforma_invoice_id", {
                "serialNumber": "sl_no",
                "item": "item_name",
                "description": "description",
                "hsn": "hsn",
                "quantity": "quantity",
                "rate": "rate",
                "uom": "uom",
                "amount": "value",
                "gstrate": "gst_rate",
                "tax": "tax",
                "totalAmount": "total_amount",
            }),
            auto_number=("proforma_invoice_no", "PRO-"),
        ),
        "invoices": FormConfig(
            table="ar_invoices",
            aliases={
                "invoiceNumber": "invoice_no",
                "invoiceDate": "invoice_date",
                "invoiceType": "invoice_type",
                "proformaInvoiceNumber": "proforma_invoice_id",
                "quotationNumber": "quotation_id",
                "goodsIssueSaleNumber": "goods_issue_sale_id",
                "orderby": "order_by",
                "ASM": "asm",
                "dueDate": "due_date",
                "amountDue": "total",
                "consignee": "consignee_customer_id",
                "consigneeStreetNumber": "consignee_street_number",
                "consigneeStreetName": "consignee_street_name",
                "consigneeCity": "consignee_city",
                "consigneeState": "consignee_state",
                "consigneeCountry": "consignee_country",
                "consigneePin": "consignee_zip_code",
                "consigneePan": "consignee_pan",
                "consigneeGstin": "consignee_gstn",
                "buyer": "buyer_customer_id",
                "buyerStreetNumber": "buyer_street_number",
                "buyerStreetName": "buyer_street_name",
                "buyerCity": "buyer_city",
                "buyerState": "buyer_state",
                "buyerCountry": "buyer_country",
                "buyerPin": "buyer_zip_code",
                "buyerPan": "buyer_pan",
                "buyerGstin": "buyer_gstn",
                "gstrate": "gst_rate",
                "hsn": "hsn",
                "uom": "uom",
                "amount": "value",
                "generateEwayBill": "generate_ewaybill",
                "otherTermsAndConditions": "other_terms_conditions",
            },
            lookups={
                "buyer": ("ar_customers", "customer_name"),
                "consignee": ("ar_customers", "customer_name"),
                "quotationNumber": ("ar_quotations", "quotation_no"),
                "proformaInvoiceNumber": ("ar_proforma_invoices", "proforma_invoice_no"),
                "goodsIssueSaleNumber": (
                    "inventory_goods_issue_sales",
                    "goods_issue_no",
                ),
            },
            children=("ar_invoice_items", "invoice_id", {
                "serialNumber": "sl_no",
                "item": "item_name",
                "description": "description",
                "hsn": "hsn",
                "quantity": "quantity",
                "rate": "rate",
                "uom": "uom",
                "amount": "value",
                "gstrate": "gst_rate",
                "gst": "tax",
                "totalAmount": "total_amount",
                "inventoryIssueId": "inventory_issue_id",
            }),
            auto_number=("invoice_no", "INV-"),
        ),
        "tax-invoices": FormConfig(
            table="ar_tax_invoices",
            aliases={
                "invoiceNumber": "invoice_no",
                "invoiceDate": "invoice_date",
                "customer": "buyer_customer_id",
                "taxAmount": "gst",
                "totalDue": "grand_total",
            },
            lookups={"customer": ("ar_customers", "customer_name")},
            children=("ar_tax_invoice_items", "tax_invoice_id", {
                "serialNumber": "sl_no",
                "item": "item_name",
                "description": "description",
                "quantity": "quantity",
                "rate": "rate",
                "amount": "value",
            }),
        ),
    },
    "gl": {
        "tax-types": FormConfig(
            table="gl_tax_types",
            aliases={"taxTypeName": "name", "taxRate": "rate", "glAccount": "gl_account_id"},
            lookups={"glAccount": ("gl_accounts", "name")},
            lookup_table="gl_tax_types",
            lookup_name="name",
        ),
        "groups": FormConfig(
            table="gl_groups",
            aliases={"groupName": "name", "parentGroup": "parent_group_id", "groupCode": "group_code"},
            lookups={"parentGroup": ("gl_groups", "name")},
            lookup_table="gl_groups",
            lookup_name="name",
        ),
        "accounts": FormConfig(
            table="gl_accounts",
            aliases={
                "glAccountName": "name",
                "group": "group_id",
                "glAccountCode": "account_code",
                "taxApplicable": "tax_applicable",
                "taxType": "tax_type_id",
                "costingApplicable": "costing_applicable",
                "depreciationApplicable": "depreciation_applicable",
                "loanDate": "loan_taken_date",
                "rateOfInterest": "interest_rate",
                "effectiveDate": "interest_effective_date",
                "maintainBillWise": "maintain_bill_wise",
                "defaultCreditDays": "default_credit_days",
                "checkCreditDays": "check_credit_days_on_voucher",
            },
            lookups={
                "group": ("gl_groups", "name"),
                "taxType": ("gl_tax_types", "name"),
            },
            lookup_table="gl_accounts",
            lookup_name="name",
        ),
        "tax-applicability": FormConfig(
            table="gl_accounts",
            aliases={
                "accountId": "id",
                "taxType": "tax_type_id",
                "hsnSacType": "hsn_sac_type",
                "hsnCode": "hsn_id",
                "sacCode": "sac_id",
            },
            lookups={
                "accountId": ("gl_accounts", "name"),
                "taxType": ("gl_tax_types", "name"),
                "hsnCode": ("gl_hsn_master", "hsn_code"),
                "sacCode": ("gl_sac_master", "sac_code"),
            },
            lookup_table="gl_accounts",
            lookup_name="name",
        ),
        "hsn-masters": FormConfig(
            table="gl_hsn_master",
            aliases={
                "subHeading": "sub_heading",
                "hsnCode": "hsn_code",
                "hsnDescription": "description",
                "sgstRate": "sgst_utgst_rate",
            },
            lookup_table="gl_hsn_master",
            lookup_name="hsn_code",
        ),
        "sac-masters": FormConfig(
            table="gl_sac_master",
            aliases={"sacCode": "sac_code", "sacDescription": "description", "sgstRate": "sgst_utgst_rate"},
            lookup_table="gl_sac_master",
            lookup_name="sac_code",
        ),
        "bank-accounts": FormConfig(
            table="gl_bank_accounts",
            aliases={
                "accountNumber": "account_number",
                "accountType": "account_type",
                "ifscCode": "ifsc_code",
                "enableEpayments": "enable_e_payments",
                "odLimitEnabled": "od_limit_enabled",
                "defaultCompanyName": "default_company_name",
            },
            lookup_table="gl_bank_accounts",
            lookup_name="account_number",
        ),
        "cheque-ranges": FormConfig(
            table="gl_cheque_ranges",
            aliases={"accountNumber": "bank_account_id", "fromNumber": "from_number", "toNumber": "to_number"},
            lookups={"accountNumber": ("gl_bank_accounts", "account_number")},
            preserve_empty_fields={"chequeImage"},
        ),
        "od-limits": FormConfig(
            table="gl_od_limits",
            aliases={"accountNumber": "bank_account_id", "odLimit": "od_limit", "rateOfInterest": "rate_of_interest"},
            lookups={"accountNumber": ("gl_bank_accounts", "account_number")},
        ),
        "fixed-assets": FormConfig(
            table="gl_accounts",
            aliases={"accountId": "id", "depreciationApplicable": "depreciation_applicable"},
            lookups={"accountId": ("gl_accounts", "name")},
            lookup_table="gl_accounts",
            lookup_name="name",
        ),
        "secured-loans": FormConfig(
            table="gl_secured_loans",
            aliases={
                "accountId": "account_id",
                "loanDate": "loan_taken_date",
                "rateOfInterest": "interest_rate",
                "effectiveDate": "interest_effective_date",
            },
            lookups={"accountId": ("gl_accounts", "name")},
            lookup_table="gl_accounts",
            lookup_name="name",
        ),
        "unsecured-loans": FormConfig(
            table="gl_unsecured_loans",
            aliases={
                "accountId": "account_id",
                "loanDate": "loan_taken_date",
                "rateOfInterest": "interest_rate",
                "effectiveDate": "interest_effective_date",
            },
            lookups={"accountId": ("gl_accounts", "name")},
            lookup_table="gl_accounts",
            lookup_name="name",
        ),
        "sundry-creditors": FormConfig(
            table="gl_sundry_creditors",
            aliases={
                "accountId": "account_id",
                "maintainBillWise": "maintain_bill_wise",
                "defaultCreditDays": "default_credit_days",
                "checkCreditDays": "check_credit_days_on_voucher_entry",
            },
            lookups={"accountId": ("gl_accounts", "name")},
            lookup_table="gl_sundry_creditors",
            lookup_name="account_id",
        ),
        "sundry-debtors": FormConfig(
            table="gl_sundry_debtors",
            aliases={
                "accountId": "account_id",
                "maintainBillWise": "maintain_bill_wise",
                "defaultCreditDays": "default_credit_days",
                "checkCreditDays": "check_credit_days_on_voucher_entry",
            },
            lookups={"accountId": ("gl_accounts", "name")},
            lookup_table="gl_sundry_debtors",
            lookup_name="account_id",
        ),
    },
}

LOOKUP_TABLES = {
    "customers": ("ar_customers", "id", "customer_name"),
    "countries": ("countries", "id", "country"),
    "states": ("states", "id", "state"),
    "pincodes": ("pincodes", "id", "pincode"),
    "groups": ("gl_groups", "id", "name"),
    "accounts": ("gl_accounts", "id", "name"),
    "tax-types": ("gl_tax_types", "id", "name"),
    "cost-elements": ("gl_cost_elements", "id", "name"),
    "bank-accounts": ("gl_bank_accounts", "id", "account_number"),
    "stock-items": ("inventory_stock_items", "id", "name"),
    "stock-groups": ("inventory_stock_groups", "id", "name"),
    "units": ("inventory_unit_of_measures", "id", "symbol"),
    "gate-entries": ("inventory_gate_entries", "id", "gate_entry_no"),
    "hsn-masters": ("gl_hsn_master", "id", "hsn_code"),
    "sac-masters": ("gl_sac_master", "id", "sac_code"),
    "quotations": ("ar_quotations", "id", "quotation_no"),
    "quotation-comparisons": (
        "purchase_quotation_comparison",
        "id",
        "comparison_no",
    ),
    "proforma-invoices": ("ar_proforma_invoices", "id", "proforma_invoice_no"),
    "goods-issue-sales": (
        "inventory_goods_issue_sales",
        "id",
        "goods_issue_no",
    ),
    "indents": ("inventory_indents", "id", "indent_no"),
    "vendors": ("purchase_vendor_creation", "id", "vendor_name"),
    "purchase-orders": ("purchase_order", "id", "purchase_order_no"),
    "stock-item-descriptions": ("inventory_stock_items", "id", "description"),
    "gst-rates": ("inventory_stock_items", "id", "gst_rate"),
}

LOOKUP_MODULES = {
    "inventory": {
        "stock-items",
        "units",
        "cost-elements",
        "stock-groups",
        "units",
        "gate-entries",
        "indents",
        "proforma-invoices",
        "goods-issue-sales",
        "accounts",
        "vendors",
        "purchase-orders",
        "departments",
        "hsn-masters",
        "sac-masters",
        "hsn-sac-masters",
        "stock-item-descriptions",
        "gst-rates",
        "countries",
        "states",
        "pincodes",
    },
    "hr": {
        "candidate-enquiry",
        "countries",
        "states",
        "pincodes",
    },
    "ar": {
        "customers",
        "quotations",
        "proforma-invoices",
        "goods-issue-sales",
        "stock-items",
        "countries",
        "states",
        "pincodes",
    },
    "purchase": {
        "countries",
        "states",
        "pincodes",
        "vendors",
        "purchase-orders",
        "quotation-comparisons",
        "indents",
        "stock-items",
        "units",
        "cost-elements",
        "stock-item-descriptions",
        "gst-rates",
    },
    "gl": {
        "groups",
        "accounts",
        "tax-types",
        "bank-accounts",
        "hsn-masters",
        "sac-masters",
        "countries",
        "states",
        "pincodes",
    },
}


@lru_cache(maxsize=64)
def _table(name: str, bind) -> Table:
    return Table(name, MetaData(), autoload_with=bind, resolve_fks=False)


def _config(module: str, resource: str) -> FormConfig:
    config = FORMS.get(module, {}).get(resource)
    if config is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Form resource not found")
    return config


def _is_default_group(value: Any) -> bool:
    return value is True or str(value).strip().lower() in {"yes", "true", "1"}


def _prepare_gl_group_values(
    db: Session,
    table: Table,
    values: dict[str, Any],
    *,
    record_id: int | None = None,
    existing: dict[str, Any] | None = None,
) -> None:
    if existing and _is_default_group(existing.get("is_default")):
        raise ValueError("Default GL groups cannot be changed")

    name_value = values.get("name", existing.get("name") if existing else "")
    name = str(name_value or "").strip()
    if not name:
        raise ValueError("Group name is required")
    values["name"] = name

    duplicate_query = select(table.c.id).where(
        func.lower(table.c.name) == name.lower()
    )
    if record_id is not None:
        duplicate_query = duplicate_query.where(table.c.id != record_id)
    if db.execute(duplicate_query.limit(1)).scalar_one_or_none() is not None:
        raise ValueError("A GL group with this name already exists")

    parent_id = values.get(
        "parent_group_id",
        existing.get("parent_group_id") if existing else None,
    )
    seen: set[int] = set()
    while parent_id is not None:
        parent_id = int(parent_id)
        if parent_id == record_id or parent_id in seen:
            raise ValueError("A GL group cannot be its own parent or create a hierarchy cycle")
        seen.add(parent_id)
        parent_row = db.execute(
            select(table.c.id, table.c.parent_group_id).where(table.c.id == parent_id)
        ).one_or_none()
        if parent_row is None:
            raise ValueError("The selected parent GL group does not exist")
        parent_id = parent_row.parent_group_id

    supplemental = values.get("form_payload")
    if isinstance(supplemental, dict):
        supplemental.pop("isDefault", None)
    if "is_default" in table.c:
        values["is_default"] = (
            existing.get("is_default", False) if existing else False
        )


def _parse_value(value: Any, column) -> Any:
    if value is None or value == "":
        return None
    python_type = column.type.python_type
    if python_type is bool:
        if isinstance(value, bool):
            return value
        normalized = str(value).strip().lower()
        if normalized in ("yes", "true", "1", "required"):
            return True
        if normalized in ("no", "false", "0", "not required"):
            return False
        raise ValueError(f"{column.name} must be a boolean value")
    if python_type is date and not isinstance(value, date):
        return date.fromisoformat(str(value))
    if python_type is datetime and not isinstance(value, datetime):
        return datetime.fromisoformat(str(value))
    if python_type is time and not isinstance(value, time):
        return time.fromisoformat(str(value))
    if python_type is Decimal:
        return Decimal(str(value))
    if python_type in (dict, list):
        if isinstance(value, str):
            return json.loads(value)
        return value
    if python_type is int:
        return int(value)
    if python_type is float:
        return float(value)
    return str(value) if python_type is str else value


def _to_snake_case(value: str) -> str:
    import re
    return re.sub(r"(?<!^)(?=[A-Z])", "_", value).lower()


def _to_camel_case(value: str) -> str:
    first, *rest = value.split("_")
    return first + "".join(part.capitalize() for part in rest)


def _validate_required(table: Table, values: dict[str, Any]) -> None:
    missing = [
        column.name
        for column in table.c
        if not column.nullable
        and not column.primary_key
        and column.default is None
        and column.server_default is None
        and column.computed is None
        and column.name not in values
    ]
    if missing:
        raise ValueError(f"Missing required fields: {', '.join(missing)}")


def _validate_tax_applicability(
    values: dict[str, Any],
    existing: dict[str, Any] | None = None,
    payload: dict[str, Any] | None = None,
) -> None:
    current = existing or {}
    form_payload = current.get("form_payload") or {}
    submitted = payload or {}
    values["tax_applicable"] = True
    hsn_sac_type = values.get("hsn_sac_type", current.get("hsn_sac_type"))
    hsn_id = values.get("hsn_id", current.get("hsn_id"))
    sac_id = values.get("sac_id", current.get("sac_id"))
    applicability = submitted.get("hsnSacApplicable", form_payload.get("hsnSacApplicable"))
    if applicability == "Not Applicable":
        hsn_sac_type = "Not Applicable"
        values["hsn_sac_type"] = hsn_sac_type
        values.update(hsn_id=None, sac_id=None)
    if hsn_sac_type == "HSN":
        if not hsn_id:
            raise ValueError("Select an HSN code")
        values["sac_id"] = None
    elif hsn_sac_type == "SAC":
        if not sac_id:
            raise ValueError("Select a SAC code")
        values["hsn_id"] = None
    elif hsn_sac_type == "Not Applicable":
        values.update(hsn_id=None, sac_id=None)
    elif applicability == "Applicable":
        raise ValueError("Select an HSN/SAC type")


def _find_or_create_tax_code(
    db: Session,
    tax_type: str,
    code: str,
    description: str | None,
    gst_rate: Decimal | None,
) -> int:
    table_name = "gl_hsn_master" if tax_type == "HSN" else "gl_sac_master"
    code_column = "hsn_code" if tax_type == "HSN" else "sac_code"
    table = _table(table_name, db.get_bind())
    existing = db.execute(
        select(table.c.id).where(func.lower(table.c[code_column]) == code.lower())
    ).scalar_one_or_none()
    if existing is not None:
        return int(existing)
    insert_values = {
        code_column: code,
        "description": description,
        "sgst_utgst_rate": gst_rate,
    }
    if "is_active" in table.c:
        insert_values["is_active"] = True
    result = db.execute(
        insert(table).values(**insert_values).returning(table.c.id)
    )
    return int(result.scalar_one())


def _apply_inventory_values(
    resource: str,
    payload: dict[str, Any],
    values: dict[str, Any],
    db: Session,
) -> None:
    if resource == "stock-items":
        tax_type = str(payload.get("hsnSacType") or "").upper()
        selected_tax_code = payload.get("hsnSac")
        create_tax_code = str(payload.get("createHsnSac") or "").strip()
        if tax_type not in {"HSN", "SAC"} and (selected_tax_code or create_tax_code):
            raise ValueError("Select HSN or SAC for the tax code")

        if create_tax_code:
            tax_id = _find_or_create_tax_code(
                db,
                tax_type,
                create_tax_code,
                str(payload.get("createDescription") or payload.get("description") or "").strip() or None,
                Decimal(str(payload.get("createGstRate") or payload.get("gstRate") or "0"))
                if payload.get("createGstRate") or payload.get("gstRate")
                else None,
            )
            values["hsn_master_id" if tax_type == "HSN" else "sac_master_id"] = tax_id
            values["hsn_sac_type"] = tax_type
        elif selected_tax_code:
            selected = str(selected_tax_code)
            if ":" not in selected:
                raise ValueError("Select a valid HSN/SAC record")
            selected_type, selected_id = selected.split(":", 1)
            if selected_type.upper() != tax_type:
                raise ValueError("The selected HSN/SAC does not match its type")
            tax_table_name = "gl_hsn_master" if tax_type == "HSN" else "gl_sac_master"
            tax_table = _table(tax_table_name, db.get_bind())
            tax_record = db.execute(
                select(tax_table).where(tax_table.c.id == int(selected_id))
            ).mappings().one_or_none()
            if tax_record is None:
                raise ValueError("Select a valid HSN/SAC record")
            values["hsn_master_id" if tax_type == "HSN" else "sac_master_id"] = int(selected_id)
            values["hsn_sac_type"] = tax_type
            if tax_record.get("description") is not None:
                values["description"] = tax_record["description"]
            if tax_record.get("sgst_utgst_rate") is not None:
                values["gst_rate"] = tax_record["sgst_utgst_rate"]

        description = str(payload.get("createDescription") or "").strip()
        if description:
            values["description"] = description
        gst_rate = payload.get("createGstRate")
        if gst_rate not in (None, ""):
            values["gst_rate"] = Decimal(str(gst_rate))

        if "bom" in payload and payload["bom"] not in (None, ""):
            values["bom"] = _parse_value(payload["bom"], _table("inventory_stock_items", db.get_bind()).c.bom)

    if resource == "indents":
        now = datetime.now()
        values["indent_date"] = now
        values["indent_time"] = now.time().replace(microsecond=0)

    if resource == "gate-entries":
        now = datetime.now()
        values["entry_date"] = now.date()
        values["entry_time"] = now.time().replace(microsecond=0)

    if resource == "gate-entries" and values.get("vendor_id"):
        vendor_table = _table("purchase_vendor_creation", db.get_bind())
        vendor_column_names = (
            "vendor_name",
            "street_no",
            "street_name",
            "city",
            "state",
            "country",
            "pin",
        )
        vendor = db.execute(
            select(
                *[
                    vendor_table.c[column_name]
                    for column_name in vendor_column_names
                    if column_name in vendor_table.c
                ]
            ).where(vendor_table.c.id == values["vendor_id"])
        ).mappings().one_or_none()
        if vendor is None:
            raise ValueError("Vendor does not match an existing record")
        gate_table = _table("inventory_gate_entries", db.get_bind())
        if "vendor_name" in gate_table.c:
            values["vendor_name"] = vendor["vendor_name"]
        for column_name, vendor_column in (
            ("street_no", "street_no"),
            ("street_name", "street_name"),
            ("city", "city"),
            ("state", "state"),
            ("country", "country"),
            ("zip_code", "pin"),
        ):
            if column_name in gate_table.c:
                values.setdefault(column_name, vendor.get(vendor_column))
        if not payload.get("address"):
            values["vendor_address"] = ", ".join(
                str(value)
                for value in (
                    vendor.get("street_no"),
                    vendor.get("street_name"),
                    vendor.get("city"),
                    vendor.get("state"),
                    vendor.get("country"),
                    vendor.get("pin"),
                )
                if value
            )

    if resource == "goods-issues" and values.get("indent_id"):
        indent_table = _table("inventory_indents", db.get_bind())
        indent_date = db.execute(
            select(indent_table.c.indent_date).where(
                indent_table.c.id == values["indent_id"]
            )
        ).scalar_one_or_none()
        if indent_date is not None:
            values["indent_date"] = (
                indent_date.date()
                if isinstance(indent_date, datetime)
                else indent_date
            )

    if resource == "delivery-challans-inward" and values.get("job_worker_id"):
        vendor_table = _table("purchase_vendor_creation", db.get_bind())
        vendor_column_names = (
            "vendor_name",
            "street_no",
            "street_name",
            "district",
            "city",
            "state",
            "country",
            "pin",
        )
        worker = db.execute(
            select(
                *[
                    vendor_table.c[column_name]
                    for column_name in vendor_column_names
                    if column_name in vendor_table.c
                ]
            ).where(vendor_table.c.id == values["job_worker_id"])
        ).mappings().one_or_none()
        if worker is None:
            raise ValueError("Job worker does not match an existing record")
        inward_table = _table("inventory_delivery_challan_inwards", db.get_bind())
        if "job_worker" in inward_table.c:
            values["job_worker"] = worker["vendor_name"]
        if values.get("purpose") == "Jobwork":
            for column_name, vendor_column in (
                ("street_no", "street_no"),
                ("street_name", "street_name"),
                ("district", "district"),
                ("city", "city"),
                ("state", "state"),
                ("country", "country"),
                ("zip_code", "pin"),
            ):
                if column_name in inward_table.c:
                    values.setdefault(column_name, worker.get(vendor_column))
            if not values.get("district") and "district" in inward_table.c:
                pin = worker.get("pin") or values.get("zip_code")
                state = worker.get("state") or values.get("state")
                country = worker.get("country") or values.get("country")
                pincode_table = _table("pincodes", db.get_bind())
                if (
                    pin
                    and state
                    and "pincode" in pincode_table.c
                    and "state_name" in pincode_table.c
                    and "district" in pincode_table.c
                ):
                    query = select(pincode_table.c.district).where(
                        pincode_table.c.pincode == str(pin),
                        pincode_table.c.state_name == state,
                    )
                    if country and "country_id" in pincode_table.c:
                        country_table = _table("countries", db.get_bind())
                        if "country" in country_table.c:
                            country_id = db.execute(
                                select(country_table.c.id).where(
                                    country_table.c.country == country
                                )
                            ).scalar_one_or_none()
                            if country_id is not None:
                                query = query.where(
                                    pincode_table.c.country_id == country_id
                                )
                    district = db.execute(query.limit(1)).scalar_one_or_none()
                    if district:
                        values["district"] = district
        if values.get("purpose") == "Jobwork" and not payload.get("address"):
            values["vendor_address"] = ", ".join(
                str(value)
                for value in (
                    worker.get("street_no"),
                    worker.get("street_name"),
                    worker.get("district"),
                    worker.get("city"),
                    worker.get("state"),
                    worker.get("country"),
                    worker.get("pin"),
                )
                if value
            )

    if resource == "delivery-challans-inward":
        raw_items = payload.get("items")
        if isinstance(raw_items, str) and raw_items.strip():
            try:
                item_payloads = json.loads(raw_items)
            except json.JSONDecodeError as error:
                raise ValueError("items must contain a valid JSON array") from error
        else:
            item_payloads = raw_items
        if isinstance(item_payloads, list):
            invoice_number = next(
                (
                    str(item.get("vendorInvoiceNumber")).strip()
                    for item in item_payloads
                    if isinstance(item, dict)
                    and item.get("vendorInvoiceNumber") not in (None, "")
                ),
                "",
            )
            if invoice_number:
                gate_table = _table("inventory_gate_entries", db.get_bind())
                gate = db.execute(
                    select(gate_table)
                    .where(gate_table.c.vendor_invoice_no == invoice_number)
                    .order_by(gate_table.c.id.desc())
                    .limit(1)
                ).mappings().first()
                if gate is None:
                    raise ValueError(
                        "Vendor invoice does not match an existing Gate Entry record"
                    )
                if not values.get("transporter_name"):
                    values["transporter_name"] = gate.get("transporter_name")
                if not values.get("vehicle_no"):
                    values["vehicle_no"] = gate.get("vehicle_no")

    if resource == "material-receipt-notes":
        now = datetime.now()
        values["mrn_date"] = now.date()
        values["mrn_time"] = now.time().replace(microsecond=0)
        gate_entry_id = values.get("gate_entry_id")
        if gate_entry_id:
            gate_entry = _table("inventory_gate_entries", db.get_bind())
            gate = db.execute(
                select(gate_entry).where(gate_entry.c.id == gate_entry_id)
            ).mappings().one_or_none()
            if gate is None:
                raise ValueError("Gate entry does not match an existing record")
            for column_name, gate_column in (
                ("gate_entry_date", "entry_date"),
                ("gate_entry_time", "entry_time"),
                ("vendor_invoice_no", "vendor_invoice_no"),
                ("vendor_invoice_date", "vendor_invoice_date"),
                ("vendor_name", "vendor_name"),
                ("transporter_name", "transporter_name"),
                ("vehicle_no", "vehicle_no"),
            ):
                values.setdefault(column_name, gate.get(gate_column))
            if not payload.get("address"):
                values["vendor_address"] = gate.get("vendor_address") or ", ".join(
                    str(value)
                    for value in (
                        gate.get("street_no"),
                        gate.get("street_name"),
                        gate.get("city"),
                        gate.get("state"),
                        gate.get("country"),
                        gate.get("zip_code"),
                    )
                    if value
                )
            for column_name, gate_column in (
                ("street_no", "street_no"),
                ("street_name", "street_name"),
                ("city", "city"),
                ("state", "state"),
                ("country", "country"),
                ("zip_code", "zip_code"),
            ):
                if column_name in _table(
                    "inventory_material_receipt_notes", db.get_bind()
                ).c:
                    values.setdefault(column_name, gate.get(gate_column))
            if not payload.get("items"):
                gate_entry_items = _table("inventory_gate_entry_items", db.get_bind())
                payload["items"] = [
                    {
                        "item": row.get("item_name") or row["stock_item_id"],
                        "quantity": row["quantity"],
                        "rate": row["rate"],
                    }
                    for row in db.execute(
                        select(gate_entry_items)
                        .where(gate_entry_items.c.gate_entry_id == gate_entry_id)
                        .order_by(gate_entry_items.c.id)
                    ).mappings()
                ]

        purchase_order_id = values.get("purchase_order_id")
        if purchase_order_id:
            purchase_order = _table("purchase_order", db.get_bind())
            order = db.execute(
                select(purchase_order).where(purchase_order.c.id == purchase_order_id)
            ).mappings().one_or_none()
            if order is None:
                raise ValueError("Purchase order does not match an existing record")
            mrn_table = _table("inventory_material_receipt_notes", db.get_bind())
            if "purchase_order_no" in mrn_table.c:
                values["purchase_order_no"] = order.get("purchase_order_no")
            if "purchase_order_date" in mrn_table.c:
                values.setdefault(
                    "purchase_order_date", order.get("purchase_order_date")
                )

    if resource == "goods-issue-sales" and values.get("sale_order_id"):
        proforma_invoices = _table("ar_proforma_invoices", db.get_bind())
        proforma = db.execute(
            select(proforma_invoices).where(
                proforma_invoices.c.id == values["sale_order_id"]
            )
        ).mappings().one_or_none()
        if proforma is None:
            raise ValueError("Sale order does not match an existing Proforma Invoice")
        issue_date = proforma.get("proforma_invoice_date")
        if issue_date is not None:
            supplemental = values.get("form_payload") or {}
            values["form_payload"] = {
                **supplemental,
                "saleOrderDate": issue_date.isoformat()[:10],
            }

def _db_values(
    payload: dict[str, Any],
    config: FormConfig,
    table,
    db: Session,
    *,
    clear_empty: bool = False,
) -> tuple[dict[str, Any], dict[str, Any]]:
    aliases = config.aliases
    values: dict[str, Any] = {}
    supplemental: dict[str, Any] = {}
    child_fields = set(config.children[2]) if config.children else set()
    for key, value in payload.items():
        if key == "items" or key in child_fields:
            continue
        if (
            config.table == "inventory_indents"
            and key in {"creation", "approved"}
            and value in (None, "")
        ):
            continue
        column_name = aliases.get(key, _to_snake_case(key))
        if column_name == "id":
            continue
        if column_name not in table.c or column_name == "id":
            supplemental[key] = value
            continue
        if table.c[column_name].computed is not None:
            continue
        if value in ("", None):
            if clear_empty and key not in config.preserve_empty_fields:
                column = table.c[column_name]
                if column.nullable:
                    values[column_name] = None
                elif column.server_default is None and column.default is None:
                    raise ValueError(f"{key} is required")
            continue
        if (
            config.table == "inventory_gate_entries"
            and key == "vendorName"
        ):
            vendor_name = str(value).strip()
            vendor_table = _table("purchase_vendor_creation", db.get_bind())
            vendor_match = None
            if vendor_name.isdigit():
                vendor_match = db.execute(
                    select(vendor_table.c.id, vendor_table.c.vendor_name)
                    .where(vendor_table.c.id == int(vendor_name))
                    .limit(1)
                ).one_or_none()
            if vendor_match is None:
                vendor_match = db.execute(
                    select(vendor_table.c.id, vendor_table.c.vendor_name)
                    .where(vendor_table.c.vendor_name == vendor_name)
                    .limit(1)
                ).one_or_none()
            if vendor_match is not None:
                values["vendor_id"] = int(vendor_match[0])
                values["vendor_name"] = str(vendor_match[1])
            else:
                values["vendor_id"] = None
                values["vendor_name"] = vendor_name
            continue
        if key in config.lookups:
            lookup_table_name, lookup_column = config.lookups[key]
            lookup_table = _table(lookup_table_name, db.get_bind())
            target_type = table.c[column_name].type.python_type
            pincode_match = None
            if (
                config.table == "inventory_delivery_challan_inwards"
                and key == "zipCode"
                and lookup_table_name == "pincodes"
                and lookup_column == "pincode"
            ):
                pincode_match = db.execute(
                    select(lookup_table.c.id, lookup_table.c.pincode)
                    .where(lookup_table.c.pincode == value)
                    .limit(1)
                ).one_or_none()
            if pincode_match is not None and target_type is not int:
                match = pincode_match[1]
            elif str(value).isdigit():
                lookup_id = int(value)
                label = db.execute(
                    select(lookup_table.c[lookup_column]).where(lookup_table.c.id == lookup_id)
                ).scalar_one_or_none()
                if target_type is int:
                    match = lookup_id if label is not None else None
                else:
                    match = label
            else:
                lookup_match = db.execute(
                    select(lookup_table.c.id, lookup_table.c[lookup_column])
                    .where(lookup_table.c[lookup_column] == value)
                ).one_or_none()
                match = lookup_match[0] if lookup_match and target_type is int else (
                    lookup_match[1] if lookup_match else None
                )
            if match is None:
                raise ValueError(f"{key} does not match an existing record")
            if lookup_table_name == "ar_customers":
                if column_name == "buyer_customer_id" and "buyer_customer_name" in table.c:
                    values["buyer_customer_name"] = label if str(value).isdigit() else lookup_match[1]
                elif column_name == "consignee_customer_id" and "consignee_customer_name" in table.c:
                    values["consignee_customer_name"] = label if str(value).isdigit() else lookup_match[1]
            value = match
        if key == "hsnSacType":
            value = {
                "Goods - HSN": "HSN",
                "Services - SAC": "SAC",
            }.get(str(value), value)
        if key == "Activity":
            value = {
                "Manufacturing": "Manufacturer",
                "Service": "Service Provider",
                "Trading": "Trader",
            }.get(str(value), value)
        values[column_name] = _parse_value(value, table.c[column_name])
    if "form_payload" in table.c:
        values["form_payload"] = supplemental
    elif supplemental:
        raise ValueError(f"This form has fields that are not supported by its database schema: {', '.join(supplemental)}")
    if module := "inventory" if config.table.startswith("inventory_") else None:
        resource = next(
            (name for name, candidate in FORMS[module].items() if candidate is config),
            None,
        )
        if resource:
            _apply_inventory_values(resource, payload, values, db)
    return values, supplemental


def _apply_inventory_workflow(
    resource: str,
    values: dict[str, Any],
    table,
    *,
    creating: bool,
) -> None:
    if resource not in {
        "indents",
        "gate-entries",
        "material-receipt-notes",
        "delivery-challans-inward",
        "delivery-challans-outward",
    }:
        return
    if creating:
        if "creation" in table.c:
            values.setdefault("creation", True)
        if "approved" in table.c:
            values.setdefault("approved", False)
        if "checked" in table.c:
            values.setdefault("checked", False)
    if "status" in table.c:
        if values.get("approved"):
            values["status"] = "Approved"
        elif values.get("checked"):
            values["status"] = "Checked"
        elif "creation" in values:
            values["status"] = "Creation" if values["creation"] else "Draft"


def _read_payload(record: dict[str, Any], config: FormConfig, db: Session) -> dict[str, Any]:
    table = _table(config.table, db.get_bind())
    payload = dict(record.get("form_payload") or {})
    mapped_columns: dict[str, str] = {}
    for key, column_name in config.aliases.items():
        if key == "id" or column_name not in table.c or column_name == "form_payload":
            continue
        mapped_columns[column_name] = key
    for column in table.c:
        if column.name in ("id", "created_at", "updated_at", "form_payload"):
            continue
        if (
            config.table == "inventory_gate_entries"
            and column.name == "vendor_name"
            and record.get("vendor_id")
        ):
            continue
        if (
            config.table == "inventory_delivery_challan_inwards"
            and column.name == "job_worker"
            and record.get("job_worker_id")
        ):
            continue
        target = mapped_columns.get(column.name, _to_camel_case(column.name))
        if record.get(column.name) is not None:
            value = record[column.name]
            if isinstance(value, bool):
                value = "Yes" if value else "No"
            if target == "hsnSacType":
                value = {"HSN": "Goods - HSN", "SAC": "Services - SAC"}.get(value, value)
            if config.table in {
                "inventory_delivery_challans",
                "inventory_delivery_challan_inwards",
            } and target == "ewayBill":
                value = {"Yes": "Required", "No": "Not Required"}.get(
                    value, value
                )
            if target == "Activity":
                value = {
                    "Manufacturer": "Manufacturing",
                    "Service Provider": "Service",
                    "Trader": "Trading",
                }.get(value, value)
            payload[target] = value
    for key, column_name in config.aliases.items():
        if column_name == "id" and key != "id":
            payload[key] = record["id"]
    if config.children:
        child_name, foreign_key, child_aliases = config.children
        child_table = _table(child_name, db.get_bind())
        children = db.execute(
            select(child_table).where(child_table.c[foreign_key] == record["id"]).order_by(child_table.c.id)
        ).mappings().all()
        item_payloads: list[dict[str, Any]] = []
        for child in children:
            item_payload: dict[str, Any] = {}
            for key, column_name in child_aliases.items():
                if column_name in child and child[column_name] is not None:
                    item_payload[key] = child[column_name]
            if config.table == "inventory_indents" and not item_payload.get("product"):
                item_payload["product"] = child.get("item_name")
            if (
                config.table == "inventory_goods_issues"
                and not item_payload.get("item")
                and child.get("stock_item_id")
            ):
                stock_items = _table("inventory_stock_items", db.get_bind())
                item_payload["item"] = db.execute(
                    select(stock_items.c.name).where(
                        stock_items.c.id == child["stock_item_id"]
                    )
                ).scalar_one_or_none()
            if (
                config.table == "inventory_goods_issue_sales"
                and not item_payload.get("item")
                and child.get("stock_item_id")
            ):
                stock_items = _table("inventory_stock_items", db.get_bind())
                item_payload["item"] = db.execute(
                    select(stock_items.c.name).where(
                        stock_items.c.id == child["stock_item_id"]
                    )
                ).scalar_one_or_none()
            if (
                config.table == "inventory_delivery_challans"
                and not item_payload.get("item")
            ):
                item_payload["item"] = child.get("item_name")
            item_payloads.append(item_payload)
        if item_payloads:
            payload["items"] = item_payloads
            for key, column_name in child_aliases.items():
                if config.table == "inventory_material_receipt_notes" and key == "gst":
                    continue
                if config.table == "inventory_delivery_challan_inwards" and key == "gst":
                    continue
                if config.table == "inventory_delivery_challans" and key == "gst":
                    continue
                if key in item_payloads[0]:
                    payload[key] = item_payloads[0][key]

    if config.table == "inventory_stock_items":
        if record.get("hsn_sac_type") == "HSN" and record.get("hsn_master_id"):
            payload["hsnSac"] = f"HSN:{record['hsn_master_id']}"
        elif record.get("hsn_sac_type") == "SAC" and record.get("sac_master_id"):
            payload["hsnSac"] = f"SAC:{record['sac_master_id']}"
        if record.get("bom") is not None:
            payload["bom"] = json.dumps(record["bom"])
    elif config.table == "inventory_gate_entries" and not payload.get("vendorName"):
        payload["vendorName"] = record.get("vendor_name")
    elif config.table == "inventory_delivery_challan_inwards" and not payload.get("jobWorker"):
        payload["jobWorker"] = record.get("job_worker")
    return payload


def _read_record(record: dict[str, Any], config: FormConfig, db: Session) -> dict[str, Any]:
    return {"id": record["id"], "payload": _read_payload(record, config, db)}


def _insert_children(payload: dict[str, Any], config: FormConfig, record_id: Any, db: Session) -> None:
    if not config.children:
        return
    child_name, foreign_key, child_aliases = config.children
    child_table = _table(child_name, db.get_bind())
    raw_items = payload.get("items")
    item_payloads: list[dict[str, Any]] = []
    if isinstance(raw_items, str) and raw_items.strip():
        try:
            decoded = json.loads(raw_items)
            if isinstance(decoded, list):
                item_payloads = [
                    item for item in decoded
                    if isinstance(item, dict)
                ]
            else:
                raise ValueError("items must contain a JSON array")
        except ValueError:
            raise ValueError("items must contain a valid JSON array")
    elif isinstance(raw_items, list):
        item_payloads = [
            item for item in raw_items
            if isinstance(item, dict)
        ]
    if not item_payloads:
        item_payloads = [payload]
    if config.table == "inventory_indents":
        for item_index, item_payload in enumerate(item_payloads, start=1):
            if not item_payload.get("product") or not item_payload.get(
                "itemDescription"
            ):
                raise ValueError(
                    f"Item row {item_index} requires product and item description"
                )
    elif config.table == "inventory_goods_issues":
        for item_index, item_payload in enumerate(item_payloads, start=1):
            if not str(item_payload.get("item") or "").strip():
                raise ValueError(f"Item row {item_index} requires an item selected from the Indent")
    elif config.table.startswith("inventory_") and not item_payloads[0].get("item"):
        raise ValueError("At least one inventory item row is required")

    for item_index, item_payload in enumerate(item_payloads, start=1):
        values: dict[str, Any] = {foreign_key: record_id}
        master_gst_rate = None
        for key, column_name in child_aliases.items():
            raw_value = item_payload.get(key)
            if raw_value in (None, ""):
                continue
            if config.table == "inventory_delivery_challan_inwards" and key == "item":
                item_text = str(raw_value)
                stock_items = _table("inventory_stock_items", db.get_bind())
                stock_item = None
                if item_text.isdigit():
                    stock_item = db.execute(
                        select(stock_items).where(
                            stock_items.c.id == int(item_text)
                        )
                    ).mappings().one_or_none()
                if stock_item is None and "name" in stock_items.c:
                    matches = db.execute(
                        select(stock_items)
                        .where(stock_items.c.name == item_text)
                        .limit(2)
                    ).mappings().all()
                    if len(matches) == 1:
                        stock_item = matches[0]
                if stock_item is not None:
                    values["stock_item_id"] = stock_item["id"]
                    values["item_name"] = stock_item.get("name") or item_text
                    master_gst_rate = stock_item.get("gst_rate")
                else:
                    values["item_name"] = item_text
                continue
            if (
                config.table
                in {
                    "inventory_material_receipt_notes",
                    "inventory_delivery_challans",
                }
                and key == "item"
            ):
                item_text = str(raw_value)
                if item_text.isdigit():
                    stock_items = _table("inventory_stock_items", db.get_bind())
                    item_id = db.execute(
                        select(stock_items.c.id).where(
                            stock_items.c.id == int(item_text)
                        )
                    ).scalar_one_or_none()
                    if item_id is not None:
                        values["stock_item_id"] = item_id
                        continue
                values["item_name"] = item_text
                continue
            if config.table == "inventory_indents" and key == "item":
                item_text = str(raw_value)
                if item_text.isdigit():
                    stock_items = _table("inventory_stock_items", db.get_bind())
                    item_id = db.execute(
                        select(stock_items.c.id).where(
                            stock_items.c.id == int(item_text)
                        )
                    ).scalar_one_or_none()
                    if item_id is not None:
                        values["stock_item_id"] = item_id
                        continue
                values["item_name"] = item_text
                continue
            if config.table == "inventory_goods_issues" and key == "item":
                values["item_name"] = str(raw_value).strip()
                continue
            if config.table == "inventory_goods_issue_sales" and key == "item":
                item_text = str(raw_value).strip()
                values["item_name"] = item_text
                stock_items = _table("inventory_stock_items", db.get_bind())
                if item_text.isdigit():
                    stock_item_id = db.execute(
                        select(stock_items.c.id).where(
                            stock_items.c.id == int(item_text)
                        )
                    ).scalar_one_or_none()
                else:
                    stock_matches = db.execute(
                        select(stock_items.c.id)
                        .where(stock_items.c.name == item_text)
                        .limit(2)
                    ).scalars().all()
                    stock_item_id = (
                        stock_matches[0] if len(stock_matches) == 1 else None
                    )
                if stock_item_id is not None:
                    values["stock_item_id"] = stock_item_id
                continue
            if key in {"item", "fgProduct"} and column_name in {
                "stock_item_id",
                "fg_product_id",
            }:
                if str(raw_value).isdigit():
                    item_id = int(raw_value)
                else:
                    stock_items = _table("inventory_stock_items", db.get_bind())
                    item_id = db.execute(
                        select(stock_items.c.id).where(stock_items.c.name == raw_value)
                    ).scalar_one_or_none()
                    if item_id is None:
                        raise ValueError(
                            f"Item row {item_index} must match an existing stock item"
                        )
                raw_value = item_id
            values[column_name] = _parse_value(raw_value, child_table.c[column_name])

        if (
            config.table != "inventory_goods_issue_sales"
            and "amount" in child_table.c
            and "quantity" in values
            and "rate" in values
        ):
            values["amount"] = (
                Decimal(str(values["quantity"])) * Decimal(str(values["rate"]))
            ).quantize(Decimal("0.01"))
        if child_name == "ar_quotation_items" and "amount" in values:
            gst_rate = Decimal(str(item_payload.get("gstRate") or 0))
            values["gst_rate"] = _parse_value(gst_rate, child_table.c.gst_rate)
            values["gst"] = (
                values["amount"] * gst_rate / Decimal("100")
            ).quantize(Decimal("0.01"))
            values["total_amount"] = (
                values["amount"] + values["gst"]
            ).quantize(Decimal("0.01"))
        elif "gst" in child_table.c and "amount" in values:
            if config.table == "inventory_delivery_challans":
                values["gst"] = Decimal("18")
            elif config.table == "inventory_delivery_challan_inwards":
                gst_rate = item_payload.get("gst")
                if gst_rate in (None, ""):
                    gst_rate = master_gst_rate
                if gst_rate is None:
                    raise ValueError(
                        f"Item row {item_index} needs a GST rate or a unique matching stock item with a GST rate"
                    )
                values["gst"] = _parse_value(gst_rate, child_table.c.gst)
            else:
                values["gst"] = _parse_value(
                    item_payload.get("gst"), child_table.c.gst
                )
        if (
            child_name != "ar_quotation_items"
            and "total_amount" in child_table.c
            and "amount" in values
        ):
            values["total_amount"] = (
                values["amount"]
                + values["amount"] * Decimal(str(values.get("gst") or 0)) / Decimal("100")
            ).quantize(Decimal("0.01"))

        for column in child_table.c:
            if (
                column.name in ("sl_no", "item_no")
                and column.name not in values
                and not column.nullable
                and column.default is None
                and column.server_default is None
            ):
                values[column.name] = item_index
        if len(values) > 1:
            _validate_required(child_table, values)
            db.execute(insert(child_table).values(**values))


def _calculate_inventory_totals(
    config: FormConfig,
    record_id: Any,
    db: Session,
) -> None:
    if not config.children:
        return
    child_name, foreign_key, _ = config.children
    child_table = _table(child_name, db.get_bind())
    parent_table = _table(config.table, db.get_bind())
    if config.table in {
        "inventory_goods_issues",
        "inventory_goods_issue_sales",
    }:
        if "form_payload" not in parent_table.c:
            return
        rows = db.execute(
            select(child_table).where(child_table.c[foreign_key] == record_id)
        ).mappings().all()
        total_quantity = sum(
            (Decimal(str(row["quantity"] or 0)) for row in rows),
            Decimal("0"),
        ).quantize(Decimal("0.001"))
        existing_payload = db.execute(
            select(parent_table.c.form_payload).where(
                parent_table.c.id == record_id
            )
        ).scalar_one_or_none() or {}
        db.execute(
            update(parent_table)
            .where(parent_table.c.id == record_id)
            .values(
                form_payload={
                    **existing_payload,
                    "totalQuantity": float(total_quantity),
                }
            )
        )
        return
    if config.table == "inventory_indents":
        rows = db.execute(
            select(child_table).where(child_table.c[foreign_key] == record_id)
        ).mappings().all()
        values: dict[str, Any] = {}
        if "total" in parent_table.c and "quantity" in child_table.c:
            values["total"] = sum(
                (Decimal(str(row["quantity"] or 0)) for row in rows),
                Decimal("0"),
            ).quantize(Decimal("0.01"))
        if values:
            db.execute(
                update(parent_table)
                .where(parent_table.c.id == record_id)
                .values(**values)
            )
        return

    amount_column = (
        "amount"
        if "amount" in child_table.c
        else "value" if "value" in child_table.c else None
    )
    if amount_column is None:
        return

    rows = db.execute(
        select(child_table).where(child_table.c[foreign_key] == record_id)
    ).mappings().all()
    total = sum(
        (Decimal(str(row[amount_column] or 0)) for row in rows),
        Decimal("0"),
    ).quantize(Decimal("0.01"))
    values: dict[str, Any] = {}
    if "total" in parent_table.c:
        values["total"] = total
    if "gst" in parent_table.c:
        if config.table == "inventory_delivery_challans":
            gst = (total * Decimal("18") / Decimal("100")).quantize(
                Decimal("0.01")
            )
        else:
            gst_values = []
            for row in rows:
                if "tax" in child_table.c:
                    gst_values.append(Decimal(str(row["tax"] or 0)))
                elif "gst" in child_table.c:
                    gst_values.append(
                        Decimal(str(row[amount_column] or 0))
                        * Decimal(str(row["gst"] or 0))
                        / Decimal("100")
                    )
                elif "gst_rate" in child_table.c:
                    gst_values.append(
                        Decimal(str(row[amount_column] or 0))
                        * Decimal(str(row["gst_rate"] or 0))
                        / Decimal("100")
                    )
            gst = sum(gst_values, Decimal("0")).quantize(Decimal("0.01"))
        values["gst"] = gst
        values["grand_total"] = (total + gst).quantize(Decimal("0.01"))
    if values:
        db.execute(update(parent_table).where(parent_table.c.id == record_id).values(**values))


def _rollback_as_http_error(db: Session, error: Exception) -> None:
    db.rollback()
    if isinstance(error, HTTPException):
        raise error
    if isinstance(error, (ValueError, InvalidOperation)):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(error)) from error
    if isinstance(error, IntegrityError):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Record violates a database constraint or foreign-key relationship",
        ) from error
    if isinstance(error, SQLAlchemyError):
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Database operation failed",
        ) from error
    raise error


def _run_db(operation):
    try:
        return operation()
    except HTTPException:
        raise
    except (ValueError, InvalidOperation) as error:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(error)) from error
    except IntegrityError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Record violates a database constraint or foreign-key relationship",
        ) from error
    except SQLAlchemyError as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Database operation failed",
        ) from error


@router.get("/{module}/lookups/{resource}")
def list_form_lookups(
    module: str,
    resource: str,
    country_id: int | None = None,
    state_name: str | None = None,
    db: Session = Depends(get_db),
):

    if resource == "states":
        if country_id is None:
            return []

        table = _table("pincodes", db.get_bind())

        query = (
            select(table.c.state_name)
            .where(
                table.c.country_id == country_id,
                table.c.state_name.is_not(None),
            )
            .distinct()
            .order_by(table.c.state_name)
        )

        return _run_db(
            lambda: [
                {"id": row[0], "label": row[0]}
                for row in db.execute(query).all()
            ]
        )

    if resource == "pincodes":
        if not state_name:
            return []

        table = _table("pincodes", db.get_bind())

        query = (
            select(
                table.c.pincode,
                table.c.district,
            )
            .where(
                table.c.state_name == state_name,
                table.c.pincode.is_not(None),
            )
        )

        if country_id is not None:
            query = query.where(table.c.country_id == country_id)

        query = query.distinct().order_by(table.c.pincode)

        return _run_db(
            lambda: [
                {
                    "id": str(row.pincode),
                    "label": str(row.pincode),
                    "district": row.district,
                    "city": row.district,
                }
                for row in db.execute(query).mappings()
            ]
        )

    if resource == "departments":
        if module != "inventory":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Lookup resource not found",
            )

        table = _table("hr_designations", db.get_bind())

        return _run_db(lambda: [
            {"id": row.id, "label": row.department}
            for row in db.execute(
                select(func.min(table.c.id).label("id"), table.c.department)
                .where(table.c.department.is_not(None))
                .group_by(table.c.department)
                .order_by(table.c.department)
            ).mappings()
        ])

    if resource == "hsn-sac-masters":
        if module != "inventory":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Lookup resource not found",
            )

        hsn_table = _table("gl_hsn_master", db.get_bind())
        sac_table = _table("gl_sac_master", db.get_bind())

        hsn_query = select(
            hsn_table.c.id,
            hsn_table.c.hsn_code,
            hsn_table.c.description,
            hsn_table.c.sgst_utgst_rate,
        )

        sac_query = select(
            sac_table.c.id,
            sac_table.c.sac_code,
            sac_table.c.description,
            sac_table.c.sgst_utgst_rate,
        )

        if "is_active" in hsn_table.c:
            hsn_query = hsn_query.where(hsn_table.c.is_active.is_(True))

        if "is_active" in sac_table.c:
            sac_query = sac_query.where(sac_table.c.is_active.is_(True))

        hsn_rows = db.execute(
            hsn_query.order_by(hsn_table.c.hsn_code)
        ).mappings()

        sac_rows = db.execute(
            sac_query.order_by(sac_table.c.sac_code)
        ).mappings()

        return [
            {
                "id": f"HSN:{row['id']}",
                "label": f"HSN - {row['hsn_code']}",
                "description": row["description"],
                "gstRate": row["sgst_utgst_rate"],
            }
            for row in hsn_rows
        ] + [
            {
                "id": f"SAC:{row['id']}",
                "label": f"SAC - {row['sac_code']}",
                "description": row["description"],
                "gstRate": row["sgst_utgst_rate"],
            }
            for row in sac_rows
        ]

    if resource in {"stock-item-descriptions", "gst-rates"}:
        if module != "inventory":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Lookup resource not found",
            )

        stock_items = _table("inventory_stock_items", db.get_bind())
        hsn_master = _table("gl_hsn_master", db.get_bind())
        sac_master = _table("gl_sac_master", db.get_bind())

        if resource == "stock-item-descriptions":
            source_columns = (
                (stock_items, "description"),
                (hsn_master, "description"),
                (sac_master, "description"),
            )
        else:
            source_columns = (
                (stock_items, "gst_rate"),
                (hsn_master, "sgst_utgst_rate"),
                (sac_master, "sgst_utgst_rate"),
            )

        values = {
            value
            for table, column_name in source_columns
            for value in db.execute(
                select(table.c[column_name])
                .where(table.c[column_name].is_not(None))
                .distinct()
                .limit(1000)
            ).scalars()
        }

        return [
            {"id": str(value), "label": str(value)}
            for value in sorted(values)
        ]

    lookup = LOOKUP_TABLES.get(resource)

    if (
        lookup is None
        or resource not in LOOKUP_MODULES.get(module, set())
    ):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lookup resource not found",
        )

    table_name, id_column, label_column = lookup
    table = _table(table_name, db.get_bind())

    lookup_columns = [table.c[id_column], table.c[label_column]]
    if resource == "groups":
        lookup_columns.extend(
            table.c[column_name]
            for column_name in ("parent_group_id", "is_default")
            if column_name in table.c
        )
    query = select(*lookup_columns)
    if resource == "goods-issue-sales":
        query = query.where(table.c[label_column].is_not(None))

    def read_lookups():
        rows = db.execute(
            query.order_by(table.c[label_column]).limit(1000)
        ).mappings()
        results = []
        for row in rows:
            option = {
                "id": row[id_column],
                "label": row[label_column],
            }
            if resource == "groups":
                if "parent_group_id" in row:
                    option["parentGroupId"] = row["parent_group_id"]
                if "is_default" in row:
                    option["isDefault"] = row["is_default"]
            results.append(option)
        return results

    return _run_db(read_lookups)

    if resource == "hsn-sac-masters":
        if module != "inventory":
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lookup resource not found")
        hsn_table = _table("gl_hsn_master", db.get_bind())
        sac_table = _table("gl_sac_master", db.get_bind())
        hsn_query = select(
            hsn_table.c.id,
            hsn_table.c.hsn_code,
            hsn_table.c.description,
            hsn_table.c.sgst_utgst_rate,
        )
        sac_query = select(
            sac_table.c.id,
            sac_table.c.sac_code,
            sac_table.c.description,
            sac_table.c.sgst_utgst_rate,
        )
        if "is_active" in hsn_table.c:
            hsn_query = hsn_query.where(hsn_table.c.is_active.is_(True))
        if "is_active" in sac_table.c:
            sac_query = sac_query.where(sac_table.c.is_active.is_(True))
        hsn_rows = db.execute(
            hsn_query.order_by(hsn_table.c.hsn_code)
        ).mappings()
        sac_rows = db.execute(
            sac_query.order_by(sac_table.c.sac_code)
        ).mappings()
        return [
            {
                "id": f"HSN:{row['id']}",
                "label": f"HSN - {row['hsn_code']}",
                "description": row["description"],
                "gstRate": row["sgst_utgst_rate"],
            }
            for row in hsn_rows
        ] + [
            {
                "id": f"SAC:{row['id']}",
                "label": f"SAC - {row['sac_code']}",
                "description": row["description"],
                "gstRate": row["sgst_utgst_rate"],
            }
            for row in sac_rows
        ]

    if resource in {"stock-item-descriptions", "gst-rates"}:
        if module != "inventory":
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lookup resource not found")
        stock_items = _table("inventory_stock_items", db.get_bind())
        hsn_master = _table("gl_hsn_master", db.get_bind())
        sac_master = _table("gl_sac_master", db.get_bind())
        if resource == "stock-item-descriptions":
            source_columns = (
                (stock_items, "description"),
                (hsn_master, "description"),
                (sac_master, "description"),
            )
        else:
            source_columns = (
                (stock_items, "gst_rate"),
                (hsn_master, "sgst_utgst_rate"),
                (sac_master, "sgst_utgst_rate"),
            )
        values = {
            value
            for table, column_name in source_columns
            for value in db.execute(
                select(table.c[column_name])
                .where(table.c[column_name].is_not(None))
                .distinct()
                .limit(1000)
            ).scalars()
        }
        return [
            {"id": str(value), "label": str(value)}
            for value in sorted(values)
        ]
        if resource == "states":
                if module != "ar":
                     raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Lookup resource not found"
            )

        table = _table("pincodes", db.get_bind())
        query = (
            select(
                table.c.state_name.label("id"),
                table.c.state_name.label("label")
            )
            .where(table.c.state_name.is_not(None))
            .distinct()
            .order_by(table.c.state_name)
        )
        return _run_db(
            lambda: [
                {"id": row.id, "label": row.label}
                for row in db.execute(query).mappings()
            ]
        )
        
    lookup = LOOKUP_TABLES.get(resource)
    if lookup is None or resource not in LOOKUP_MODULES.get(module, set()):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lookup resource not found")
    table_name, id_column, label_column = lookup
    table = _table(table_name, db.get_bind())
    query = select(table.c[id_column], table.c[label_column])
    return _run_db(lambda: [
        {"id": row[id_column], "label": row[label_column]}
        for row in db.execute(query.order_by(table.c[label_column]).limit(1000)).mappings()
    ])


async def _store_module_form_upload(
    file: UploadFile,
    *,
    label: str = "Cheque image",
) -> dict[str, str]:
    extension = Path(file.filename or "").suffix.lower()
    if extension not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"{label} must be a JPG, JPEG, or PNG file.",
        )
    contents = await file.read(MAX_IMAGE_SIZE + 1)
    if len(contents) > MAX_IMAGE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"{label} exceeds the 10 MB limit.",
        )
    stored_name = f"{uuid4().hex}{extension}"
    UPLOAD_DIRECTORY.mkdir(parents=True, exist_ok=True)
    (UPLOAD_DIRECTORY / stored_name).write_bytes(contents)
    return {"path": f"/api/v1/module-forms/gl/uploads/{stored_name}"}


@router.post("/gl/uploads", status_code=status.HTTP_201_CREATED)
async def upload_cheque_image(file: UploadFile = File(...)) -> dict[str, str]:
    return await _store_module_form_upload(file)


@router.post("/inventory/uploads", status_code=status.HTTP_201_CREATED)
async def upload_inventory_attachment(file: UploadFile = File(...)) -> dict[str, str]:
    result = await _store_module_form_upload(file)
    return {"path": result["path"].replace("/gl/uploads/", "/inventory/uploads/")}


@router.post("/hr/uploads", status_code=status.HTTP_201_CREATED)
async def upload_hr_signature(file: UploadFile = File(...)) -> dict[str, str]:
    result = await _store_module_form_upload(file, label="Employee signature")
    return {"path": result["path"].replace("/gl/uploads/", "/hr/uploads/")}


@router.get("/gl/uploads/{file_name}", include_in_schema=False)
def get_cheque_image(file_name: str) -> FileResponse:
    if Path(file_name).name != file_name or Path(file_name).suffix.lower() not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cheque image not found.")
    path = UPLOAD_DIRECTORY / file_name
    if not path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cheque image not found.")
    return FileResponse(path)


@router.get("/inventory/uploads/{file_name}", include_in_schema=False)
def get_inventory_attachment(file_name: str) -> FileResponse:
    if Path(file_name).name != file_name or Path(file_name).suffix.lower() not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inventory attachment not found.")
    path = UPLOAD_DIRECTORY / file_name
    if not path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inventory attachment not found.")
    return FileResponse(path)


@router.get("/hr/uploads/{file_name}", include_in_schema=False)
def get_hr_signature(file_name: str) -> FileResponse:
    if Path(file_name).name != file_name or Path(file_name).suffix.lower() not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee signature not found.")
    path = UPLOAD_DIRECTORY / file_name
    if not path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee signature not found.")
    return FileResponse(path)


@router.get("/production/pending-orders")
def list_production_pending_orders(db: Session = Depends(get_db)):
    config = _config("ar", "proforma-invoices")
    table = _table(config.table, db.get_bind())
    records = _run_db(
        lambda: db.execute(
            select(table).order_by(table.c.id.desc())
        ).mappings().all()
    )
    return [
        _read_record(dict(record), config, db)
        for record in records
        if (record.get("form_payload") or {}).get("sentToProductionAt")
    ]


@router.get("/{module}/{resource}")
def list_form_records(module: str, resource: str, db: Session = Depends(get_db)):
    config = _config(module, resource)
    table = _table(config.table, db.get_bind())
    records = _run_db(lambda: db.execute(select(table).order_by(table.c.id.desc()).limit(500)).mappings().all())
    return [_read_record(dict(record), config, db) for record in records]


@router.post("/ar/proforma-invoices/{record_id}/send-to-production")
def send_proforma_to_production(
    record_id: int,
    db: Session = Depends(get_db),
):
    config = _config("ar", "proforma-invoices")
    table = _table(config.table, db.get_bind())
    try:
        record = db.execute(
            select(table).where(table.c.id == record_id)
        ).mappings().one_or_none()
        if record is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Proforma Invoice not found",
            )
        payload = dict(record.get("form_payload") or {})
        if not payload.get("sentToProductionAt"):
            child_table = _table(
                "ar_proforma_invoice_items",
                db.get_bind(),
            )
            item_count = db.execute(
                select(func.count())
                .select_from(child_table)
                .where(child_table.c.proforma_invoice_id == record_id)
            ).scalar_one()
            if item_count == 0:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="A Proforma Invoice must contain at least one item before submission",
                )
            payload["sentToProductionAt"] = datetime.now(timezone.utc).isoformat()
            db.execute(
                update(table)
                .where(table.c.id == record_id)
                .values(form_payload=payload)
            )
            db.commit()
        return _read_record(
            dict(
                db.execute(
                    select(table).where(table.c.id == record_id)
                ).mappings().one()
            ),
            config,
            db,
        )
    except HTTPException:
        db.rollback()
        raise
    except (IntegrityError, SQLAlchemyError) as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to submit the Proforma Invoice to Production",
        ) from error


@router.get("/{module}/{resource}/{record_id}")
def get_form_record(module: str, resource: str, record_id: int, db: Session = Depends(get_db)):
    config = _config(module, resource)
    table = _table(config.table, db.get_bind())
    record = _run_db(lambda: db.execute(select(table).where(table.c.id == record_id)).mappings().one_or_none())
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Form record not found")
    return _read_record(dict(record), config, db)


def create_form_record_in_session(
    module: str,
    resource: str,
    payload: dict[str, Any],
    db: Session,
    *,
    commit: bool = True,
) -> dict[str, Any]:
    config = _config(module, resource)
    table = _table(config.table, db.get_bind())
    values, _ = _db_values(payload, config, table, db)
    if module == "gl" and resource == "groups":
        _prepare_gl_group_values(db, table, values)
    if resource == "goods-issue-sales":
        values.setdefault("goods_issue_datetime", datetime.now())
    if resource == "delivery-challans-outward":
        values["delivery_challan_date"] = datetime.now().date()
    elif resource == "delivery-challans-inward":
        values["delivery_challan_date"] = datetime.now().date()
    _apply_inventory_workflow(resource, values, table, creating=True)
    if config.auto_number and table.c[config.auto_number[0]].computed is None:
        number_column, prefix = config.auto_number
        manual_number = values.get(number_column)
        if resource not in ("quotations", "proforma-invoices", "invoices") or manual_number in (None, ""):
            values.pop(number_column, None)
            if db.get_bind().dialect.name == "postgresql":
                sequence = (
                    "ar_quotation_no_seq"
                    if resource == "quotations"
                    else (
                        "ar_proforma_invoices_id_seq"
                        if resource == "proforma-invoices"
                        else (
                            "ar_invoices_id_seq"
                            if resource == "invoices"
                            else f"{config.table}_id_seq"
                        )
                    )
                )
                next_id = int(
                    db.execute(text(f"SELECT nextval('{sequence}')")).scalar_one()
                )
            else:
                next_id = int(db.execute(select(func.max(table.c.id))).scalar_one() or 0) + 1
            if resource not in ("quotations", "proforma-invoices", "invoices"):
                values["id"] = next_id
            values[number_column] = f"{prefix}{next_id:06d}"
    if resource in ("fixed-assets", "tax-applicability"):
        account_id = payload.get("accountId")
        if account_id in (None, ""):
            raise ValueError("Select an existing GL account")
        existing = db.execute(
            select(table).where(table.c.id == int(account_id))
        ).mappings().one_or_none()
        if existing is None:
            raise ValueError("Selected GL account does not exist")
        if resource == "tax-applicability":
            _validate_tax_applicability(values, dict(existing), payload)
            if values.get("form_payload"):
                values["form_payload"] = {
                    **(existing.get("form_payload") or {}),
                    **values["form_payload"],
                }
        if values.get("form_payload") == {}:
            values.pop("form_payload")
        db.execute(update(table).where(table.c.id == int(account_id)).values(**values))
        record = db.execute(
            select(table).where(table.c.id == int(account_id))
        ).mappings().one()
    else:
        _validate_required(table, values)
        result = db.execute(insert(table).values(**values).returning(table))
        record = dict(result.mappings().one())
        _insert_children(payload, config, record["id"], db)
        _calculate_inventory_totals(config, record["id"], db)
        record = dict(
            db.execute(
                select(table).where(table.c.id == record["id"])
            ).mappings().one()
        )

    if commit:
        db.commit()
    else:
        db.flush()
    return _read_record(dict(record), config, db)


@router.post("/{module}/{resource}", status_code=status.HTTP_201_CREATED)
def create_form_record(module: str, resource: str, request: FormWrite, db: Session = Depends(get_db)):
    try:
        return create_form_record_in_session(
            module, resource, request.payload, db
        )
    except HTTPException as error:
        _rollback_as_http_error(db, error)
    except (ValueError, InvalidOperation, IntegrityError, SQLAlchemyError) as error:
        _rollback_as_http_error(db, error)


@router.put("/{module}/{resource}/{record_id}")
def update_form_record(
    module: str,
    resource: str,
    record_id: int,
    request: FormWrite,
    db: Session = Depends(get_db),
):
    config = _config(module, resource)
    table = _table(config.table, db.get_bind())
    try:
        existing = db.execute(select(table).where(table.c.id == record_id)).mappings().one_or_none()
        if existing is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Form record not found")
        if resource in ("fixed-assets", "tax-applicability"):
            selected_account = request.payload.get("accountId")
            if selected_account not in (None, "") and int(selected_account) != record_id:
                raise ValueError("The selected GL account cannot be changed while editing this record")
        values, _ = _db_values(request.payload, config, table, db, clear_empty=True)
        values.pop("id", None)
        if module == "gl" and resource == "groups":
            _prepare_gl_group_values(
                db,
                table,
                values,
                record_id=record_id,
                existing=dict(existing),
            )
        if resource == "delivery-challans-outward":
            values["delivery_challan_date"] = existing["delivery_challan_date"]
        elif resource == "delivery-challans-inward":
            values["delivery_challan_date"] = existing["delivery_challan_date"]
        _apply_inventory_workflow(resource, values, table, creating=False)
        if resource == "tax-applicability":
            _validate_tax_applicability(values, dict(existing), request.payload)
        if (
            module == "ar"
            and resource == "proforma-invoices"
            and "form_payload" in table.c
            and values.get("form_payload") is not None
        ):
            values["form_payload"] = {
                **(existing.get("form_payload") or {}),
                **values["form_payload"],
            }
        if resource in ("fixed-assets", "tax-applicability") and values.get("form_payload") == {}:
            values.pop("form_payload")
        if values:
            db.execute(update(table).where(table.c.id == record_id).values(**values))
        if config.children:
            child_name, foreign_key, _ = config.children
            child_table = _table(child_name, db.get_bind())
            db.execute(delete(child_table).where(child_table.c[foreign_key] == record_id))
            _insert_children(request.payload, config, record_id, db)
            _calculate_inventory_totals(config, record_id, db)
        db.commit()
        record = db.execute(select(table).where(table.c.id == record_id)).mappings().one()
        return _read_record(dict(record), config, db)
    except HTTPException as error:
        _rollback_as_http_error(db, error)
    except (ValueError, InvalidOperation, IntegrityError, SQLAlchemyError) as error:
        _rollback_as_http_error(db, error)


@router.delete("/{module}/{resource}/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_form_record(module: str, resource: str, record_id: int, db: Session = Depends(get_db)):
    config = _config(module, resource)
    table = _table(config.table, db.get_bind())
    try:
        if resource in ("fixed-assets", "tax-applicability"):
            raise HTTPException(
                status_code=status.HTTP_405_METHOD_NOT_ALLOWED,
                detail="This record belongs to a GL account; update the account instead of deleting it.",
            )
        if module == "gl" and resource == "groups":
            existing = db.execute(
                select(table).where(table.c.id == record_id)
            ).mappings().one_or_none()
            if existing is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Form record not found",
                )
            if _is_default_group(existing.get("is_default")):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Default GL groups cannot be deleted",
                )
            child_exists = db.execute(
                select(table.c.id)
                .where(table.c.parent_group_id == record_id)
                .limit(1)
            ).scalar_one_or_none()
            if child_exists is not None:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="A GL group with subgroups cannot be deleted",
                )
        result = db.execute(delete(table).where(table.c.id == record_id))
        if result.rowcount == 0:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Form record not found")
        db.commit()
        return Response(status_code=status.HTTP_204_NO_CONTENT)
    except HTTPException as error:
        _rollback_as_http_error(db, error)
    except (ValueError, InvalidOperation, IntegrityError, SQLAlchemyError) as error:
        _rollback_as_http_error(db, error)
