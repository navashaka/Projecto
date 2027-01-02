import json
import tempfile
from collections.abc import Iterator
from datetime import datetime, time
from pathlib import Path

import pytest
from app.api.deps import get_db
from app.api.v1.bulk_upload import router
from app.api.v1.purchases import router as purchases_router
from app.hr.company_holidays.models import CompanyHoliday
from app.hr.company_holidays.router import router as company_holidays_router
from app.hr.designations.models import Designation
from app.hr.designations.router import router as designations_router
from app.hr.forms.models import EmployeeCodeSequence, HRFormRecord
from app.hr.forms.router import FORM_RULES, _validate_payload
from app.hr.forms.router import router as hr_forms_router
from app.hr.recruitment.models import UserEnquiry
from app.hr.salary_details.models import SalaryDetails
from app.hr.salary_details.router import router as salary_details_router
from app.models.purchase_invoice import (
    PurchaseAdvanceRequisition,
    PurchaseOrder,
    PurchaseQuotationComparison,
    PurchaseVendor,
)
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
from app.modules.bank.router import router as bank_router
from app.modules.gl.models import (
    ContraEntry,
    CostElement,
    CreditNote,
    CreditNoteAccount,
    CreditNoteItem,
    DebitNote,
    DebitNoteAccount,
    DebitNoteItem,
    JournalEntry,
    JournalEntryItem,
)
from app.modules.module_forms.router import FORMS, _table
from app.modules.module_forms.router import router as module_forms_router
from app.modules.production.models import (
    Production,
    ProductionConsumption,
    ProductionEntry,
    ProductionInputItem,
)
from app.modules.profile.models import Profile
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    Computed,
    Date,
    DateTime,
    Integer,
    MetaData,
    Numeric,
    String,
    Table,
    Time,
    create_engine,
    func,
    insert,
    select,
    text,
    update,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Session, sessionmaker


def create_sqlite_identity_table(engine, model) -> None:
    metadata = MetaData()
    columns = []
    for column in model.__table__.columns:
        options = {
            "primary_key": column.primary_key,
            "nullable": column.nullable,
        }
        server_default = getattr(column.server_default, "arg", None)
        if server_default is not None and "::jsonb" not in str(server_default):
            options["server_default"] = server_default
        column_type = JSON() if isinstance(column.type, JSONB) else column.type
        columns.append(
            Column(
                column.name,
                Integer
                if column.primary_key and column.name == "id"
                else column_type,
                **options,
            )
        )
    Table(model.__tablename__, metadata, *columns).create(engine)


def module_form_column_type(name: str):
    if name == "gstn" or name.endswith("_gstn"):
        return String()
    if name == "is_default":
        return Boolean()
    if name == "id" or name.endswith("_id"):
        return Integer()
    if name in {"number_of_decimals", "default_credit_days", "item_count", "sl_no"}:
        return Integer()
    if name == "indent_date":
        return DateTime()
    if name == "date" or name.endswith("_date"):
        return Date()
    if name == "time" or name.endswith("_time"):
        return Time()
    if any(term in name for term in ("applicable", "enabled", "required", "reconciled", "is_active")):
        return Boolean()
    if name == "value" or any(
        term in name
        for term in ("amount", "rate", "quantity", "qty", "total", "balance", "limit", "gst", "tax")
    ):
        return Numeric(15, 2)
    return String(255)


@pytest.fixture
def client_and_session() -> Iterator[tuple[TestClient, sessionmaker[Session]]]:
    with tempfile.TemporaryDirectory() as temporary_directory:
        db_path = Path(temporary_directory) / "bulk-upload-test.db"
        engine = create_engine(
            f"sqlite:///{db_path}",
            connect_args={"check_same_thread": False},
        )
        HRFormRecord.__table__.create(engine)
        EmployeeCodeSequence.__table__.create(engine)
        UserEnquiry.__table__.create(engine)
        create_sqlite_identity_table(engine, ARCustomer)
        for model in (
            PurchaseVendor,
            PurchaseAdvanceRequisition,
            PurchaseQuotationComparison,
            PurchaseOrder,
            ContraEntry,
            JournalEntry,
            JournalEntryItem,
            CreditNote,
            CreditNoteItem,
            CreditNoteAccount,
            DebitNote,
            DebitNoteItem,
            DebitNoteAccount,
            CompanyHoliday,
            Designation,
            SalaryDetails,
            Profile,
            BankPassbook,
            BankBook,
            BankReceipt,
            BankReceiptItem,
            BankPayment,
            BankPaymentItem,
            BankReconciliation,
        ):
            create_sqlite_identity_table(engine, model)
        CostElement.__table__.create(engine)
        on_employment = Table(
            "hr_on_employment",
            MetaData(),
            Column("id", Integer, primary_key=True),
            Column("employee_refno_id", Integer, nullable=False),
            Column("employee_code", String(50), nullable=False),
        )
        on_employment.create(engine)
        production_tables = [
            Production.__table__,
            ProductionInputItem.__table__,
            ProductionEntry.__table__,
            ProductionConsumption.__table__,
        ]
        MetaData().create_all(engine, tables=production_tables)
        units = Table(
            "inventory_unit_of_measures",
            MetaData(),
            Column("id", Integer, primary_key=True),
            Column("symbol", String(20), nullable=False, unique=True),
            Column("name", String(100), nullable=False),
            Column("number_of_decimals", Integer, nullable=False),
        )
        units.create(engine)
        bank_accounts = Table(
            "gl_bank_accounts",
            MetaData(),
            Column("id", Integer, primary_key=True),
            Column("bank_name", String(100), nullable=False),
            Column("account_number", String(50), nullable=False),
            Column("account_type", String(50), nullable=True),
            Column("account_holder_name", String(100), nullable=True),
            Column("branch", String(100), nullable=True),
            Column("ifsc_code", String(20), nullable=True),
            Column("swift_code", String(20), nullable=True),
            Column("enable_cheque_issue", String(10), nullable=True),
            Column("reconciliation_start_date", String(20), nullable=True),
            Column("enable_e_payments", String(10), nullable=True),
            Column("od_limit_enabled", String(10), nullable=True),
            Column("default_company_name", String(150), nullable=True),
        )
        bank_accounts.create(engine)
        gl_groups = Table(
            "gl_groups",
            MetaData(),
            Column("id", Integer, primary_key=True),
            Column("name", String(100), nullable=False),
            Column("parent_group_id", Integer, nullable=True),
        )
        gl_groups.create(engine)
        gl_accounts = Table(
            "gl_accounts",
            MetaData(),
            Column("id", Integer, primary_key=True),
            Column("name", String(100), nullable=False),
            Column("group_id", Integer, nullable=False),
            Column("costing_applicable", Integer, nullable=False, default=0),
            Column("is_active", Integer, nullable=False, default=1),
        )
        gl_accounts.create(engine)
        with engine.begin() as connection:
            connection.execute(
                insert(bank_accounts),
                [
                    {"id": 1, "bank_name": "Test Bank", "account_number": "001"},
                    {"id": 2, "bank_name": "Test Bank", "account_number": "002"},
                ],
            )
            connection.execute(
                insert(gl_groups),
                [{"id": 1, "name": "Assets", "parent_group_id": None}],
            )
            connection.execute(
                insert(gl_accounts),
                [
                    {
                        "id": 1,
                        "name": "Cash",
                        "group_id": 1,
                        "costing_applicable": 0,
                        "is_active": 1,
                    },
                    {
                        "id": 2,
                        "name": "Payable",
                        "group_id": 1,
                        "costing_applicable": 0,
                        "is_active": 1,
                    },
                ],
            )
        sessions = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

        def test_db() -> Iterator[Session]:
            with sessions() as db:
                yield db

        app = FastAPI()
        app.include_router(router, prefix="/api/v1")
        app.include_router(bank_router, prefix="/api/v1")
        app.include_router(hr_forms_router, prefix="/api/v1")
        app.include_router(module_forms_router, prefix="/api/v1")
        app.include_router(purchases_router, prefix="/api/v1")
        app.include_router(company_holidays_router, prefix="/api/v1")
        app.include_router(designations_router, prefix="/api/v1")
        app.include_router(salary_details_router, prefix="/api/v1")
        app.dependency_overrides[get_db] = test_db
        try:
            with TestClient(app) as client:
                yield client, sessions
        finally:
            app.dependency_overrides.clear()
            engine.dispose()


@pytest.fixture
def module_forms_client_and_session() -> Iterator[
    tuple[TestClient, sessionmaker[Session]]
]:
    with tempfile.TemporaryDirectory() as temporary_directory:
        db_path = Path(temporary_directory) / "all-module-forms.db"
        engine = create_engine(
            f"sqlite:///{db_path}",
            connect_args={"check_same_thread": False},
        )
        metadata = MetaData()
        columns_by_table: dict[str, set[str]] = {}
        for resources in FORMS.values():
            for config in resources.values():
                columns_by_table.setdefault(config.table, set()).update(
                    config.aliases.values()
                )
                columns_by_table[config.table].add("form_payload")
                for lookup_table, lookup_column in config.lookups.values():
                    columns_by_table.setdefault(lookup_table, set()).add(lookup_column)
                    columns_by_table[lookup_table].add("form_payload")
                if config.lookup_table and config.lookup_name:
                    columns_by_table.setdefault(config.lookup_table, set()).add(
                        config.lookup_name
                    )
                    columns_by_table[config.lookup_table].add("form_payload")
                if config.children:
                    child_table, foreign_key, child_aliases = config.children
                    columns_by_table.setdefault(child_table, set()).update(
                        {foreign_key, *child_aliases.values()}
                    )
                    columns_by_table[child_table].add("form_payload")

        columns_by_table["ar_customers"].difference_update(
            {"ship_to_region", "ship_to_pan"}
        )

        inventory_columns = {
            "inventory_stock_items": {
                "hsn_sac_type",
                "hsn_master_id",
                "sac_master_id",
                "description",
                "gst_rate",
                "bom",
            },
            "inventory_indents": {
                "total",
                "creation",
                "checked",
                "approved",
                "status",
            },
            "inventory_indent_items": {
                "item_name",
                "product",
                "item_description",
            },
            "inventory_gate_entries": {
                "vendor_name",
                "vendor_address",
                "vendor_id",
                "street_no",
                "street_name",
                "city",
                "state",
                "country",
                "zip_code",
                "total",
                "creation",
                "approved",
                "status",
            },
            "inventory_gate_entry_items": {"amount"},
            "inventory_goods_issue_sale_items": {"stock_item_id"},
            "inventory_material_receipt_notes": {
                "gate_entry_date",
                "gate_entry_time",
                "purchase_order_no",
                "purchase_order_date",
                "purchase_order_id",
                "vendor_address",
                "total",
                "creation",
                "checked",
                "approved",
                "status",
                "gst",
                "grand_total",
            },
            "inventory_material_receipt_note_items": {
                "stock_item_id",
                "amount",
                "fg_product_id",
                "gst",
                "total_amount",
            },
            "inventory_delivery_challans": {
                "total",
                "gst",
                "grand_total",
                "creation",
                "checked",
                "approved",
                "status",
            },
            "inventory_delivery_challan_items": {"amount"},
            "inventory_delivery_challan_inwards": {
                "purpose",
                "job_worker",
                "job_worker_id",
                "vendor_address",
                "street_name",
                "city",
                "state",
                "country",
                "district",
                "total",
                "gst",
                "grand_total",
                "creation",
                "checked",
                "approved",
                "status",
            },
            "inventory_delivery_challan_inward_items": {
                "stock_item_id",
                "amount",
            },
            "purchase_vendor_creation": {
                "street_no",
                "street_name",
                "district",
                "city",
                "state",
                "country",
                "pin",
            },
            "purchase_order": {
                "purchase_order_no",
                "purchase_order_date",
            },
            "pincodes": {
                "country_id",
                "state_name",
                "district",
            },
            "gl_groups": {"is_default"},
            "ar_invoices": {
                "gst",
                "grand_total",
            },
        }
        for table_name, column_names in inventory_columns.items():
            columns_by_table.setdefault(table_name, set()).update(column_names)

        tables = {}
        for table_name, column_names in columns_by_table.items():
            columns = [Column("id", Integer, primary_key=True)]
            for column_name in sorted(column_names - {"id"}):
                column_type = (
                    JSON()
                    if column_name == "form_payload"
                    else module_form_column_type(column_name)
                )
                if (
                    table_name == "inventory_delivery_challans"
                    and column_name == "delivery_challan_no"
                ):
                    columns.append(
                        Column(
                            column_name,
                            column_type,
                            Computed(
                                "'DC-' || printf('%06d', id)",
                                persisted=True,
                            ),
                            nullable=False,
                        )
                    )
                else:
                    columns.append(Column(column_name, column_type, nullable=True))
            tables[table_name] = Table(table_name, metadata, *columns)
        metadata.create_all(engine)

        with engine.begin() as connection:
            for table in tables.values():
                values = {"id": 1}
                for column in table.c:
                    if column.name == "id" or column.computed is not None:
                        continue
                    if column.name == "form_payload":
                        values[column.name] = {}
                    elif isinstance(column.type, String) and (
                        column.name in {"name", "symbol", "account_number"}
                        or column.name == "pincode"
                        or column.name == "department"
                        or column.name.endswith("_name")
                        or column.name.endswith("_code")
                        or column.name.endswith("_no")
                    ):
                        values[column.name] = "Reference"
                    elif isinstance(column.type, Boolean):
                        values[column.name] = True
                connection.execute(insert(table).values(**values))

        sessions = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

        def test_db() -> Iterator[Session]:
            with sessions() as db:
                yield db

        app = FastAPI()
        app.include_router(router, prefix="/api/v1")
        app.include_router(module_forms_router, prefix="/api/v1")
        app.dependency_overrides[get_db] = test_db
        try:
            with TestClient(app) as client:
                yield client, sessions
        finally:
            app.dependency_overrides.clear()
            engine.dispose()


def employee_payload(employee_id: str) -> dict[str, str]:
    return {
        "employeeId": employee_id,
        "name": "Test Employee",
        "dateOfBirth": "1990-01-01",
        "maritalStatus": "Single",
        "phone": "1234567890",
        "personalEmail": "employee@example.com",
        "address": "4 Main Road, Pune",
        "pan": "ABCDE1234F",
        "aadhaar": "123456789012",
        "emergencyContact": "1234567890",
        "nationality": "Indian",
        "highestQualification": "Graduate",
        "yearOfPass": "2012",
        "department": "Operations",
        "designation": "Analyst",
    }


def valid_hr_payload(form_type: str) -> dict[str, str]:
    values = {}
    for name, rule in FORM_RULES[form_type].items():
        if rule.kind == "number":
            value = "1"
        elif rule.kind == "date":
            value = "2026-12-01"
        elif rule.kind == "time":
            value = "09:00"
        elif rule.kind == "month":
            value = "2026-12"
        elif rule.kind == "email":
            value = "test@example.com"
        elif rule.kind == "select":
            value = rule.options[0]
        else:
            value = f"{name} value"
        values[name] = value
    return values


def valid_module_form_payload(module: str, resource: str) -> dict[str, str]:
    config = FORMS[module][resource]
    payload: dict[str, str] = {}
    for key, column_name in config.aliases.items():
        if module == "gl" and resource == "groups" and key == "groupName":
            value = "Bulk Test GL Group"
        elif column_name == "id" or key in config.lookups:
            value = "1"
        elif resource == "tax-applicability" and key == "hsnSacType":
            value = "Not Applicable"
        else:
            column_type = module_form_column_type(column_name)
            if isinstance(column_type, DateTime):
                value = "2026-12-01T09:00:00"
            elif isinstance(column_type, Date):
                value = "2026-12-01"
            elif isinstance(column_type, Time):
                value = "09:00"
            elif isinstance(column_type, Boolean):
                value = "true"
            elif isinstance(column_type, (Integer, Numeric)):
                value = "1"
            else:
                value = "Reference"
        payload[key] = value

    if config.children:
        _, _, child_aliases = config.children
        for key, column_name in child_aliases.items():
            column_type = module_form_column_type(column_name)
            if isinstance(column_type, DateTime):
                value = "2026-12-01T09:00:00"
            elif isinstance(column_type, Date):
                value = "2026-12-01"
            elif isinstance(column_type, Time):
                value = "09:00"
            elif isinstance(column_type, Boolean):
                value = "true"
            elif isinstance(column_type, (Integer, Numeric)):
                value = "1"
            else:
                value = "Reference"
            payload[key] = value

    if resource == "tax-applicability":
        payload["hsnSacApplicable"] = "Not Applicable"
    return payload


def test_hr_signature_upload_api(
    module_forms_client_and_session,
    monkeypatch,
    tmp_path,
) -> None:
    client, sessions = module_forms_client_and_session
    monkeypatch.setattr(
        "app.modules.module_forms.router.UPLOAD_DIRECTORY",
        tmp_path,
    )

    response = client.post(
        "/api/v1/module-forms/hr/uploads",
        files={"file": ("signature.png", b"test-image", "image/png")},
    )

    assert response.status_code == 201, response.text
    path = response.json()["path"]
    assert path.startswith("/api/v1/module-forms/hr/uploads/")
    assert (tmp_path / path.rsplit("/", 1)[1]).is_file()
    assert client.get(path).status_code == 200


def test_each_generic_module_form_resource_persists(
    module_forms_client_and_session,
) -> None:
    client, sessions = module_forms_client_and_session
    rows = [
        {
            "operation": "module-form",
            "module": module,
            "resource": resource,
            "payload": valid_module_form_payload(module, resource),
        }
        for module, resources in FORMS.items()
        for resource in resources
    ]

    response = client.post("/api/v1/bulk-upload/", json={"rows": rows})

    assert response.status_code == 201, response.text
    assert response.json() == {"count": len(rows)}
    with sessions() as db:
        expected_counts: dict[str, int] = {}
        expected_child_counts: dict[str, int] = {}
        for resources in FORMS.values():
            for resource, config in resources.items():
                if resource not in {"fixed-assets", "tax-applicability"}:
                    expected_counts[config.table] = (
                        expected_counts.get(config.table, 1) + 1
                    )
                if config.children:
                    child_table = config.children[0]
                    expected_child_counts[child_table] = (
                        expected_child_counts.get(child_table, 1) + 1
                    )
        for table_name, expected_count in expected_counts.items():
            table = _table(table_name, db.get_bind())
            assert db.scalar(select(func.count()).select_from(table)) == expected_count
        for table_name, expected_count in expected_child_counts.items():
            table = _table(table_name, db.get_bind())
            assert db.scalar(select(func.count()).select_from(table)) == expected_count


def test_inventory_multi_item_totals_and_gate_derivation(
    module_forms_client_and_session,
) -> None:
    client, sessions = module_forms_client_and_session
    with sessions() as db:
        vendor_table = _table("purchase_vendor_creation", db.get_bind())
        db.execute(
            update(vendor_table)
            .where(vendor_table.c.id == 1)
            .values(
                vendor_name="Test Vendor",
                street_no="12",
                street_name="Main Road",
                city="Hyderabad",
                state="Telangana",
                country="India",
                pin="500001",
            )
        )
        db.commit()

    before = datetime.now()
    gate_payload = {
        "gateNumber": "GE-TEST",
        "date": "2026-12-01",
        "entryTime": "09:30",
        "vendorInvoiceNumber": "VIN-1",
        "vendorInvoiceDate": "2026-12-01",
        "vendorName": "1",
        "address": "",
        "transporterName": "Transporter",
        "vehicleNumber": "AP01AA0001",
        "creation": "Yes",
        "items": [
            {"item": "Manual Item 1", "quantity": "2", "rate": "5"},
            {"item": "Manual Item 2", "quantity": "4", "rate": "5"},
        ],
    }

    gate_response = client.post(
        "/api/v1/module-forms/inventory/gate-entries",
        json={"payload": gate_payload},
    )
    assert gate_response.status_code == 201, gate_response.text
    gate = gate_response.json()
    after = datetime.now()
    assert gate["payload"]["gateNumber"].startswith("GE-")
    assert gate["payload"]["gateNumber"] != "GE-TEST"
    gate_date = datetime.fromisoformat(str(gate["payload"]["date"]))
    assert before.date() <= gate_date.date() <= after.date()
    gate_time = time.fromisoformat(str(gate["payload"]["entryTime"]))
    assert before.replace(microsecond=0).time() <= gate_time <= after.time()
    assert gate["payload"]["total"] == 30
    assert gate["payload"]["vendorName"] == 1
    assert gate["payload"]["streetNumber"] == "12"
    assert gate["payload"]["streetName"] == "Main Road"
    assert gate["payload"]["city"] == "Hyderabad"
    assert gate["payload"]["state"] == "Telangana"
    assert gate["payload"]["country"] == "India"
    assert gate["payload"]["zipCode"] == "500001"
    assert gate["payload"]["address"] == "12, Main Road, Hyderabad, Telangana, India, 500001"
    assert len(gate["payload"]["items"]) == 2
    assert gate["payload"]["items"][0]["item"] == "Manual Item 1"
    assert gate["payload"]["items"][1]["item"] == "Manual Item 2"
    assert [item["amount"] for item in gate["payload"]["items"]] == [10, 20]

    mrn_before = datetime.now()
    mrn_payload = {
        "gateEntryNumber": str(gate["id"]),
        "purchaseOrderNumber": "1",
        "vendorInvoiceNumber": "OVERRIDE",
        "address": "Edited MRN Address",
    }
    mrn_response = client.post(
        "/api/v1/module-forms/inventory/material-receipt-notes",
        json={"payload": mrn_payload},
    )
    assert mrn_response.status_code == 201, mrn_response.text
    mrn = mrn_response.json()
    mrn_after = datetime.now()
    assert mrn["payload"]["receiptNumber"].startswith("MRN-")
    mrn_date = datetime.fromisoformat(str(mrn["payload"]["receiptDate"]))
    assert mrn_before.date() <= mrn_date.date() <= mrn_after.date()
    mrn_time = time.fromisoformat(str(mrn["payload"]["receiptTime"]))
    assert mrn_before.replace(microsecond=0).time() <= mrn_time <= mrn_after.time()
    assert mrn["payload"]["vendorInvoiceNumber"] == "OVERRIDE"
    assert mrn["payload"]["address"] == "Edited MRN Address"
    assert mrn["payload"]["purchaseOrderNumber"] == 1
    assert mrn["payload"]["total"] == 30
    assert mrn["payload"]["gst"] == 0
    assert mrn["payload"]["grandTotal"] == 30
    assert len(mrn["payload"]["items"]) == 2
    assert mrn["payload"]["items"][0]["item"] == "Manual Item 1"
    assert mrn["payload"]["items"][1]["item"] == "Manual Item 2"
    assert not mrn["payload"].get("createdBy")
    assert not mrn["payload"].get("approvedBy")

    mrn_loaded_response = client.get(
        f"/api/v1/module-forms/inventory/material-receipt-notes/{mrn['id']}"
    )
    assert mrn_loaded_response.status_code == 200, mrn_loaded_response.text
    mrn_loaded = mrn_loaded_response.json()["payload"]
    assert mrn_loaded["total"] == 30
    assert mrn_loaded["gst"] == 0
    assert mrn_loaded["grandTotal"] == 30
    assert mrn_loaded["items"][0]["item"] == "Manual Item 1"
    assert mrn_loaded["items"][1]["item"] == "Manual Item 2"

    mrn_update_response = client.put(
        f"/api/v1/module-forms/inventory/material-receipt-notes/{mrn['id']}",
        json={
            "payload": {
                **mrn_payload,
                "createdBy": "Creator",
                "items": [
                    {
                        "item": "Manual MRN Item",
                        "quantity": "2",
                        "rate": "5",
                        "gst": "18",
                        "fgProduct": "1",
                    },
                    {
                        "item": "1",
                        "quantity": "4",
                        "rate": "5",
                        "gst": "18",
                        "fgProduct": "1",
                    },
                ],
            }
        },
    )
    assert mrn_update_response.status_code == 200, mrn_update_response.text
    mrn_updated = mrn_update_response.json()
    assert mrn_updated["payload"]["gst"] == 5.4
    assert mrn_updated["payload"]["grandTotal"] == 35.4
    assert mrn_updated["payload"]["items"][0]["item"] == "Manual MRN Item"
    assert mrn_updated["payload"]["items"][0]["totalAmount"] == 11.8
    assert mrn_updated["payload"]["createdBy"] == "Creator"

    update_response = client.put(
        f"/api/v1/module-forms/inventory/gate-entries/{gate['id']}",
        json={
            "payload": {
                **gate_payload,
                "items": [{"item": "Updated Manual Item", "quantity": "3", "rate": "7"}],
            }
        },
    )
    assert update_response.status_code == 200, update_response.text
    updated = update_response.json()
    assert updated["payload"]["total"] == 21
    assert len(updated["payload"]["items"]) == 1
    assert updated["payload"]["items"][0]["item"] == "Updated Manual Item"

    loaded_response = client.get(
        f"/api/v1/module-forms/inventory/gate-entries/{gate['id']}"
    )
    assert loaded_response.status_code == 200, loaded_response.text
    loaded = loaded_response.json()["payload"]
    assert loaded["gateNumber"].startswith("GE-")
    assert loaded["vendorName"] == 1
    assert loaded["streetNumber"] == "12"
    assert loaded["streetName"] == "Main Road"
    assert loaded["city"] == "Hyderabad"
    assert loaded["state"] == "Telangana"
    assert loaded["country"] == "India"
    assert loaded["zipCode"] == "500001"
    assert loaded["total"] == 21
    assert len(loaded["items"]) == 1
    assert loaded["items"][0]["item"] == "Updated Manual Item"


def test_delivery_challan_outward_generation_editability_and_totals(
    module_forms_client_and_session,
) -> None:
    client, _ = module_forms_client_and_session
    before = datetime.now()
    payload = {
        "challanNumber": "MANUAL-DC",
        "challanDate": "2000-01-01",
        "purpose": "Delivery",
        "transporterName": "Transporter",
        "vehicleNumber": "AP01AA0001",
        "ewayBill": "Required",
        "ewayBillNumber": "EWB-1",
        "ewayBillDate": "2026-12-26",
        "items": [
            {
                "item": "Manual DC Item",
                "quantity": "2",
                "rate": "5",
                "gst": "18",
                "vendorInvoiceNumber": "VIN-1",
                "vendorInvoiceDate": "2026-12-01",
            }
        ],
    }
    response = client.post(
        "/api/v1/module-forms/inventory/delivery-challans-outward",
        json={"payload": payload},
    )
    after = datetime.now()
    assert response.status_code == 201, response.text
    record = response.json()
    assert record["payload"]["challanNumber"].startswith("DC-")
    assert record["payload"]["challanNumber"] != "MANUAL-DC"
    challan_date = datetime.fromisoformat(
        str(record["payload"]["challanDate"])
    )
    assert before.date() <= challan_date.date() <= after.date()
    assert record["payload"]["purpose"] == "Delivery"
    assert record["payload"]["transporterName"] == "Transporter"
    assert record["payload"]["vehicleNumber"] == "AP01AA0001"
    assert record["payload"]["ewayBill"] == "Required"
    assert record["payload"]["ewayBillNumber"] == "EWB-1"
    assert record["payload"]["total"] == 10
    assert record["payload"]["gst"] == 1.8
    assert record["payload"]["grandTotal"] == 11.8
    assert record["payload"]["items"][0]["item"] == "Manual DC Item"
    assert record["payload"]["items"][0]["amount"] == 10
    assert record["payload"].get("createdBy", "") == ""
    assert record["payload"].get("approvedBy", "") == ""

    loaded_response = client.get(
        f"/api/v1/module-forms/inventory/delivery-challans-outward/{record['id']}"
    )
    assert loaded_response.status_code == 200, loaded_response.text
    loaded = loaded_response.json()["payload"]
    assert loaded["total"] == 10
    assert loaded["gst"] == 1.8
    assert loaded["grandTotal"] == 11.8
    assert loaded["items"][0]["item"] == "Manual DC Item"

    update_response = client.put(
        f"/api/v1/module-forms/inventory/delivery-challans-outward/{record['id']}",
        json={
            "payload": {
                **payload,
                "ewayBill": "Not Required",
                "ewayBillNumber": "",
                "ewayBillDate": "",
                "createdBy": "Creator",
                "approvedBy": "Approver",
                "items": [
                    {
                        **payload["items"][0],
                        "item": "Edited DC Item",
                        "quantity": "3",
                        "rate": "7",
                    }
                ],
            }
        },
    )
    assert update_response.status_code == 200, update_response.text
    updated = update_response.json()
    assert updated["payload"]["total"] == 21
    assert updated["payload"]["gst"] == 3.78
    assert updated["payload"]["grandTotal"] == 24.78
    assert updated["payload"]["challanDate"] == record["payload"]["challanDate"]
    assert updated["payload"]["items"][0]["item"] == "Edited DC Item"
    assert updated["payload"]["items"][0]["amount"] == 21
    assert updated["payload"]["ewayBill"] == "Not Required"
    assert updated["payload"].get("ewayBillNumber") in (None, "")
    assert updated["payload"].get("ewayBillDate") in (None, "")
    assert updated["payload"]["createdBy"] == "Creator"
    assert updated["payload"]["approvedBy"] == "Approver"

    bulk_response = client.post(
        "/api/v1/bulk-upload/",
        json={
            "rows": [
                {
                    "operation": "module-form",
                    "module": "inventory",
                    "resource": "delivery-challans-outward",
                    "payload": {
                        "challanNumber": "IMPORT-DC",
                        "challanDate": "2000-01-01",
                        "purpose": "Jobwork",
                        "ewayBill": "Not Required",
                        "items": json.dumps(
                            [
                                {
                                    "item": "Imported DC Item",
                                    "quantity": "4",
                                    "rate": "2.5",
                                    "vendorInvoiceNumber": "VIN-2",
                                    "vendorInvoiceDate": "2026-12-02",
                                }
                            ]
                        ),
                    },
                }
            ]
        },
    )
    assert bulk_response.status_code == 201, bulk_response.text
    assert bulk_response.json() == {"count": 1}
    imported_response = client.get(
        "/api/v1/module-forms/inventory/delivery-challans-outward"
    )
    assert imported_response.status_code == 200, imported_response.text
    imported = next(
        record["payload"]
        for record in imported_response.json()
        if record["payload"]["purpose"] == "Jobwork"
    )
    assert imported["challanNumber"].startswith("DC-")
    assert imported["total"] == 10
    assert imported["gst"] == 1.8
    assert imported["grandTotal"] == 11.8
    assert imported["items"][0]["item"] == "Imported DC Item"
    assert imported["items"][0]["vendorInvoiceNumber"] == "VIN-2"


def test_delivery_challan_inward_gate_details_gst_and_bulk_upload(
    module_forms_client_and_session,
) -> None:
    client, sessions = module_forms_client_and_session
    with sessions() as db:
        vendor_table = _table("purchase_vendor_creation", db.get_bind())
        db.execute(
            update(vendor_table)
            .where(vendor_table.c.id == 1)
            .values(
                vendor_name="Test Jobworker",
                street_no="12",
                street_name="Main Road",
                city="Hyderabad",
                state="Telangana",
                country="India",
                pin="500001",
            )
        )
        for table_name, column_name, value in (
            ("countries", "country", "India"),
            ("states", "state", "Telangana"),
            ("pincodes", "pincode", "500001"),
        ):
            reference_table = _table(table_name, db.get_bind())
            db.execute(
                update(reference_table)
                .where(reference_table.c.id == 1)
                .values({column_name: value})
            )
        pincode_table = _table("pincodes", db.get_bind())
        db.execute(
            update(pincode_table)
            .where(pincode_table.c.id == 1)
            .values(
                country_id=1,
                state_name="Telangana",
                district="Ranga Reddy",
                pincode="500001",
            )
        )
        stock_table = _table("inventory_stock_items", db.get_bind())
        db.execute(
            update(stock_table)
            .where(stock_table.c.id == 1)
            .values(name="Manual Item 1", gst_rate=12)
        )
        db.execute(
            insert(stock_table).values(id=2, name="Manual Item 2", gst_rate=5)
        )
        db.commit()

    gate_response = client.post(
        "/api/v1/module-forms/inventory/gate-entries",
        json={
            "payload": {
                "vendorName": "1",
                "vendorInvoiceNumber": "VIN-IN-1",
                "vendorInvoiceDate": "2026-01-14",
                "transporterName": "Test Transporter",
                "vehicleNumber": "AP01AA0001",
                "items": [
                    {"item": "Manual Item 1", "quantity": "2", "rate": "5"},
                    {"item": "Manual Item 2", "quantity": "4", "rate": "5"},
                ],
            }
        },
    )
    assert gate_response.status_code == 201, gate_response.text

    before = datetime.now()
    response = client.post(
        "/api/v1/module-forms/inventory/delivery-challans-inward",
        json={
            "payload": {
                "challanNumber": "MANUAL-DCI",
                "challanDate": "2000-01-01",
                "purpose": "Jobwork",
                "jobWorker": "1",
                "ewayBill": "Not Required",
                "createdBy": "",
                "approvedBy": "",
                "items": [
                    {
                        "item": "Manual Item 1",
                        "quantity": "2",
                        "rate": "5",
                        "vendorInvoiceNumber": "VIN-IN-1",
                        "vendorInvoiceDate": "2026-01-14",
                    },
                    {
                        "item": "Manual Item 2",
                        "quantity": "4",
                        "rate": "5",
                        "vendorInvoiceNumber": "VIN-IN-1",
                        "vendorInvoiceDate": "2026-01-14",
                    },
                ],
            }
        },
    )
    after = datetime.now()
    assert response.status_code == 201, response.text
    record = response.json()
    payload = record["payload"]
    assert payload["challanNumber"].startswith("DCI-")
    assert payload["challanNumber"] != "MANUAL-DCI"
    challan_date = datetime.fromisoformat(str(payload["challanDate"]))
    assert before.date() <= challan_date.date() <= after.date()
    assert payload["jobWorker"] == 1
    assert payload["streetNumber"] == "12"
    assert payload["streetName"] == "Main Road"
    assert payload["district"] == "Ranga Reddy"
    assert payload["city"] == "Hyderabad"
    assert payload["transporterName"] == "Test Transporter"
    assert payload["vehicleNumber"] == "AP01AA0001"
    assert payload["ewayBill"] == "Not Required"
    assert payload["total"] == 30
    assert payload["gst"] == 2.2
    assert payload["grandTotal"] == 32.2
    assert [item["gst"] for item in payload["items"]] == [12, 5]
    assert [item["amount"] for item in payload["items"]] == [10, 20]

    loaded_response = client.get(
        f"/api/v1/module-forms/inventory/delivery-challans-inward/{record['id']}"
    )
    assert loaded_response.status_code == 200, loaded_response.text
    loaded = loaded_response.json()["payload"]
    assert loaded["items"][1]["item"] == "Manual Item 2"
    assert loaded["grandTotal"] == 32.2

    update_response = client.put(
        f"/api/v1/module-forms/inventory/delivery-challans-inward/{record['id']}",
        json={
            "payload": {
                **payload,
                "zipCode": "500001",
                "createdBy": "",
                "approvedBy": "",
                "items": [
                    {
                        "item": "Edited Manual Item",
                        "quantity": "3",
                        "rate": "7",
                        "gst": "10",
                        "vendorInvoiceNumber": "VIN-IN-1",
                    }
                ],
            }
        },
    )
    assert update_response.status_code == 200, update_response.text
    updated = update_response.json()["payload"]
    assert updated["total"] == 21
    assert updated["gst"] == 2.1
    assert updated["grandTotal"] == 23.1
    assert updated["items"][0]["item"] == "Edited Manual Item"
    assert updated["createdBy"] == ""
    assert updated["approvedBy"] == ""

    imported_response = client.post(
        "/api/v1/bulk-upload/",
        json={
            "rows": [
                {
                    "operation": "module-form",
                    "module": "inventory",
                    "resource": "delivery-challans-inward",
                    "payload": {
                        "purpose": "Delivery",
                        "items": json.dumps(
                            [
                                {
                                    "item": "Imported Inward Item",
                                    "quantity": "2",
                                    "rate": "5",
                                    "gst": "10",
                                    "vendorInvoiceNumber": "VIN-IN-1",
                                }
                            ]
                        ),
                    },
                }
            ]
        },
    )
    assert imported_response.status_code == 201, imported_response.text
    assert imported_response.json() == {"count": 1}


def test_stock_item_hsn_sac_reflection_and_deduplication(
    module_forms_client_and_session,
) -> None:
    client, sessions = module_forms_client_and_session
    hsn_payload = {
        "nameOfItem": "HSN Item",
        "unitOfMeasurement": "1",
        "underGroup": "1",
        "selectCosting": "Yes",
        "glAccount": "1",
        "hsnSacType": "HSN",
        "createHsnSac": "NEW-HSN",
        "createDescription": "HSN Description",
        "createGstRate": "18",
        "bom": '{"components":[{"item":"Raw Material","quantity":1}]}',
    }
    hsn_response = client.post(
        "/api/v1/module-forms/inventory/stock-items",
        json={"payload": hsn_payload},
    )
    assert hsn_response.status_code == 201, hsn_response.text
    hsn_record = hsn_response.json()
    assert hsn_record["payload"]["description"] == "HSN Description"
    assert hsn_record["payload"]["gstRate"] == 18
    hsn_value = hsn_record["payload"]["hsnSac"]
    assert hsn_value.startswith("HSN:")

    sac_payload = {
        **hsn_payload,
        "nameOfItem": "SAC Item",
        "hsnSacType": "SAC",
        "createHsnSac": "NEW-SAC",
        "createDescription": "SAC Description",
        "createGstRate": "12",
    }
    sac_response = client.post(
        "/api/v1/module-forms/inventory/stock-items",
        json={"payload": sac_payload},
    )
    assert sac_response.status_code == 201, sac_response.text
    sac_record = sac_response.json()
    assert sac_record["payload"]["description"] == "SAC Description"
    assert sac_record["payload"]["gstRate"] == 12
    sac_value = sac_record["payload"]["hsnSac"]
    assert sac_value.startswith("SAC:")

    selected_hsn_payload = {
        **hsn_payload,
        "nameOfItem": "Selected HSN Item",
        "hsnSac": hsn_value,
        "createHsnSac": "",
        "createDescription": "",
        "createGstRate": "",
    }
    selected_hsn_response = client.post(
        "/api/v1/module-forms/inventory/stock-items",
        json={"payload": selected_hsn_payload},
    )
    assert selected_hsn_response.status_code == 201, selected_hsn_response.text
    selected_hsn = selected_hsn_response.json()
    assert selected_hsn["payload"]["description"] == "HSN Description"
    assert selected_hsn["payload"]["gstRate"] == 18

    duplicate_hsn_payload = {
        **hsn_payload,
        "nameOfItem": "Duplicate HSN Item",
        "createHsnSac": "new-hsn",
        "createDescription": "Other Description",
        "createGstRate": "5",
    }
    duplicate_hsn_response = client.post(
        "/api/v1/module-forms/inventory/stock-items",
        json={"payload": duplicate_hsn_payload},
    )
    assert duplicate_hsn_response.status_code == 201, duplicate_hsn_response.text

    lookup_response = client.get(
        "/api/v1/module-forms/inventory/lookups/hsn-sac-masters"
    )
    assert lookup_response.status_code == 200
    lookup = lookup_response.json()
    hsn_option = next(option for option in lookup if option["id"] == hsn_value)
    sac_option = next(option for option in lookup if option["id"] == sac_value)
    assert hsn_option["description"] == "HSN Description"
    assert hsn_option["gstRate"] == 18
    assert sac_option["description"] == "SAC Description"
    assert sac_option["gstRate"] == 12

    with sessions() as db:
        hsn_table = _table("gl_hsn_master", db.get_bind())
        sac_table = _table("gl_sac_master", db.get_bind())
        assert db.scalar(
            select(func.count()).select_from(hsn_table).where(
                func.lower(hsn_table.c.hsn_code) == "new-hsn"
            )
        ) == 1
        assert db.scalar(
            select(func.count()).select_from(sac_table).where(
                func.lower(sac_table.c.sac_code) == "new-sac"
            )
        ) == 1


def test_indent_confirmation_generates_number_and_server_timestamp(
    module_forms_client_and_session,
) -> None:
    client, sessions = module_forms_client_and_session
    before = datetime.now()
    response = client.post(
        "/api/v1/module-forms/inventory/indents",
        json={
            "payload": {
                "indentNumber": "MANUAL-NUMBER",
                "indentDate": "2000-01-01",
                "indentTime": "00:00:00",
                "department": "1",
                "items": [
                    {
                        "product": "Product 1",
                        "itemDescription": "Description 1",
                        "quantity": "3",
                    },
                    {
                        "product": "Product 2",
                        "itemDescription": "Description 2",
                        "quantity": "4",
                    },
                ],
                "total": "30",
                "creation": "",
                "approved": "",
            }
        },
    )
    after = datetime.now()

    assert response.status_code == 201, response.text
    record = response.json()
    assert record["payload"]["indentNumber"].startswith("IND-")
    assert record["payload"]["indentNumber"] != "MANUAL-NUMBER"
    indent_date = datetime.fromisoformat(str(record["payload"]["indentDate"]))
    assert before <= indent_date <= after, (
        f"before={before!r}, indent_date={indent_date!r}, after={after!r}"
    )
    assert record["payload"]["department"] == 1
    assert record["payload"]["creation"] == "1"
    assert record["payload"]["approved"] == "0"
    assert record["payload"]["total"] == 7
    assert len(record["payload"]["items"]) == 2
    assert record["payload"]["items"][1]["product"] == "Product 2"
    assert record["payload"]["items"][1]["itemDescription"] == "Description 2"
    indent_time = time.fromisoformat(str(record["payload"]["indentTime"]))
    assert before.replace(microsecond=0).time() <= indent_time <= after.time()

    loaded_response = client.get(
        f"/api/v1/module-forms/inventory/indents/{record['id']}"
    )
    assert loaded_response.status_code == 200, loaded_response.text
    loaded = loaded_response.json()["payload"]
    assert loaded["total"] == 7
    assert loaded["creation"] == "1"
    assert loaded["approved"] == "0"
    assert len(loaded["items"]) == 2

    with sessions() as db:
        table = _table("inventory_indents", db.get_bind())
        saved = db.execute(
            select(table).where(table.c.id == record["id"])
        ).mappings().one()
        assert saved["indent_no"] == record["payload"]["indentNumber"]
        assert before <= saved["indent_date"] <= after
        assert saved["total"] == 7
        assert saved["indent_time"] == indent_time
        item_table = _table("inventory_indent_items", db.get_bind())
        saved_items = db.execute(
            select(item_table).where(item_table.c.indent_id == record["id"])
            .order_by(item_table.c.id)
        ).mappings().all()
        assert saved_items[1]["product"] == "Product 2"
        assert saved_items[1]["item_description"] == "Description 2"


def test_goods_issue_uses_indent_items_department_lookup_and_persists_totals(
    module_forms_client_and_session,
) -> None:
    client, sessions = module_forms_client_and_session
    indent_response = client.post(
        "/api/v1/module-forms/inventory/indents",
        json={
            "payload": {
                "indentDate": "2026-12-01",
                "department": "1",
                "items": [
                    {
                        "product": "Copper Wire",
                        "itemDescription": "2mm wire",
                        "quantity": "2.5",
                    },
                    {
                        "product": "Insulation Tape",
                        "itemDescription": "Black tape",
                        "quantity": "4",
                    },
                ],
            }
        },
    )
    assert indent_response.status_code == 201, indent_response.text
    indent = indent_response.json()

    indent_lookup = client.get(
        "/api/v1/module-forms/inventory/lookups/indents"
    )
    department_lookup = client.get(
        "/api/v1/module-forms/inventory/lookups/departments"
    )
    assert indent_lookup.status_code == 200
    assert any(
        option["id"] == indent["id"]
        for option in indent_lookup.json()
    )
    assert department_lookup.status_code == 200
    assert any(option["id"] == 1 for option in department_lookup.json())

    issue_response = client.post(
        "/api/v1/module-forms/inventory/goods-issues",
        json={
            "payload": {
                "issueNumber": "GI-TEST-1",
                "indentId": str(indent["id"]),
                "department": "1",
                "issueDate": "1999-01-01",
                "items": [
                    {
                        "item": "Copper Wire",
                        "itemDescription": "2mm wire",
                        "quantity": "2.5",
                    },
                    {
                        "item": "Insulation Tape",
                        "itemDescription": "Black tape",
                        "quantity": "4",
                    },
                ],
            }
        },
    )
    assert issue_response.status_code == 201, issue_response.text
    issue = issue_response.json()
    assert issue["payload"]["indentId"] == indent["id"]
    assert str(issue["payload"]["issueDate"])[:10] == str(
        indent["payload"]["indentDate"]
    )[:10]
    assert issue["payload"]["department"] == 1
    assert issue["payload"]["totalQuantity"] == 6.5
    assert issue["payload"]["items"] == [
        {
            "item": "Copper Wire",
            "itemDescription": "2mm wire",
            "quantity": 2.5,
        },
        {
            "item": "Insulation Tape",
            "itemDescription": "Black tape",
            "quantity": 4,
        },
    ]
    assert "createdBy" not in issue["payload"]
    assert "approvedBy" not in issue["payload"]

    update_response = client.put(
        f"/api/v1/module-forms/inventory/goods-issues/{issue['id']}",
        json={
            "payload": {
                "issueNumber": "GI-TEST-1",
                "indentId": str(indent["id"]),
                "department": "1",
                "issueDate": "2026-12-01",
                "createdBy": "",
                "approvedBy": "",
                "items": [
                    {
                        "item": "Copper Wire",
                        "itemDescription": "2mm wire",
                        "quantity": "3",
                    },
                    {
                        "item": "Insulation Tape",
                        "itemDescription": "Black tape",
                        "quantity": "4",
                    },
                ],
            }
        },
    )
    assert update_response.status_code == 200, update_response.text
    assert update_response.json()["payload"]["totalQuantity"] == 7
    assert len(update_response.json()["payload"]["items"]) == 2

    loaded_response = client.get(
        f"/api/v1/module-forms/inventory/goods-issues/{issue['id']}"
    )
    assert loaded_response.status_code == 200, loaded_response.text
    loaded = loaded_response.json()["payload"]
    assert loaded["totalQuantity"] == 7
    assert loaded["items"][0]["item"] == "Copper Wire"
    assert loaded["items"][0]["itemDescription"] == "2mm wire"
    assert loaded["items"][0]["quantity"] == 3
    with sessions() as db:
        table = _table("inventory_goods_issue_items", db.get_bind())
        saved_items = db.execute(
            select(table)
            .where(table.c.goods_issue_id == issue["id"])
            .order_by(table.c.id)
        ).mappings().all()
        assert saved_items[0]["item_name"] == "Copper Wire"
        assert saved_items[0]["quantity"] == 3


def test_quotation_number_is_generated_when_blank_and_editable(
    module_forms_client_and_session,
) -> None:
    client, _ = module_forms_client_and_session
    base_payload = {
        "quotationDate": "2026-12-22",
        "customer": "1",
        "otherTermsAndConditions": "First page\n\nSecond page",
        "items": [{
            "item": "1",
            "specification": "Customer-specific finish",
            "quantity": "2",
            "rate": "100",
            "amount": "200",
            "gstRate": "18",
        }],
    }

    generated = client.post(
        "/api/v1/module-forms/ar/quotations",
        json={"payload": {"quotationNumber": "", **base_payload}},
    )
    manual = client.post(
        "/api/v1/module-forms/ar/quotations",
        json={
            "payload": {
                "quotationNumber": "QT-MANUAL",
                **base_payload,
            }
        },
    )

    assert generated.status_code == 201, generated.text
    assert generated.json()["payload"]["quotationNumber"].startswith("QUO-")
    assert generated.json()["payload"]["otherTermsAndConditions"] == (
        "First page\n\nSecond page"
    )
    assert generated.json()["payload"]["items"][0]["specification"] == (
        "Customer-specific finish"
    )
    generated_item = generated.json()["payload"]["items"][0]
    assert generated_item["gstRate"] == 18
    assert "gst" in generated_item, generated_item
    assert generated_item["gst"] == 36
    assert generated_item["totalAmount"] == 236
    assert manual.status_code == 201, manual.text
    assert manual.json()["payload"]["quotationNumber"] == "QT-MANUAL"


def test_gl_group_bulk_upload_preserves_parent_relationships(
    module_forms_client_and_session,
) -> None:
    client, _ = module_forms_client_and_session
    upload = client.post(
        "/api/v1/bulk-upload/",
        json={
            "rows": [
                {
                    "operation": "module-form",
                    "module": "gl",
                    "resource": "groups",
                    "payload": {
                        "groupName": "Reserves & Surplus",
                        "parentGroup": "Capital Account",
                        "groupCode": "",
                    },
                },
                {
                    "operation": "module-form",
                    "module": "gl",
                    "resource": "groups",
                    "payload": {
                        "groupName": "Capital Account",
                        "parentGroup": "",
                        "groupCode": "",
                    },
                },
            ]
        },
    )

    assert upload.status_code == 201, upload.text
    groups = client.get("/api/v1/module-forms/gl/groups")
    assert groups.status_code == 200, groups.text
    by_name = {
        group["payload"]["groupName"]: group
        for group in groups.json()
    }
    parent = by_name["Capital Account"]
    subgroup = by_name["Reserves & Surplus"]
    assert subgroup["payload"]["parentGroup"] == parent["id"]
    assert parent["payload"]["isDefault"] == "No"
    assert subgroup["payload"]["isDefault"] == "No"

    updated = client.put(
        f"/api/v1/module-forms/gl/groups/{subgroup['id']}",
        json={
            "payload": {
                "groupName": "Reserves and Surplus",
                "parentGroup": str(parent["id"]),
                "groupCode": "",
            }
        },
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["payload"]["parentGroup"] == parent["id"]

    default_group = next(
        group for group in groups.json()
        if group["payload"]["isDefault"] == "Yes"
    )
    protected_update = client.put(
        f"/api/v1/module-forms/gl/groups/{default_group['id']}",
        json={"payload": {"groupName": "Changed default", "parentGroup": ""}},
    )
    protected_delete = client.delete(
        f"/api/v1/module-forms/gl/groups/{default_group['id']}"
    )
    assert protected_update.status_code == 422
    assert protected_delete.status_code == 409


def test_gl_bank_account_type_crud_and_bulk_upload(
    module_forms_client_and_session,
) -> None:
    client, _ = module_forms_client_and_session
    payload = {
        "accountHolderName": "Bank Type Round Trip",
        "accountNumber": "BANK-TYPE-001",
        "accountType": "Bank OCC Account",
        "bankName": "Test Bank",
        "branch": "Main",
        "ifscCode": "TEST000001",
        "swiftCode": "",
        "enableChequeIssue": "Yes",
        "reconciliationStartDate": "2026-12-01",
        "enableEpayments": "No",
        "odLimitEnabled": "Yes",
        "defaultCompanyName": "Projecto Demo",
    }

    created = client.post(
        "/api/v1/module-forms/gl/bank-accounts",
        json={"payload": payload},
    )
    assert created.status_code == 201, created.text
    created_payload = created.json()["payload"]
    assert created_payload["accountHolderName"] == "Bank Type Round Trip"
    assert created_payload["accountNumber"] == "BANK-TYPE-001"
    assert created_payload["accountType"] == "Bank OCC Account"
    assert created_payload["bankName"] == "Test Bank"
    assert created_payload["branch"] == "Main"
    assert created_payload["ifscCode"] == "TEST000001"
    assert created_payload["swiftCode"] == ""
    assert created_payload["enableChequeIssue"] == "Yes"
    assert created_payload["reconciliationStartDate"] == "2026-12-01"
    assert created_payload["enableEpayments"] == "No"
    assert created_payload["odLimitEnabled"] == "Yes"
    assert created_payload["defaultCompanyName"] == "Projecto Demo"

    loaded = client.get(
        f"/api/v1/module-forms/gl/bank-accounts/{created.json()['id']}"
    )
    assert loaded.status_code == 200, loaded.text
    assert loaded.json()["payload"]["accountType"] == "Bank OCC Account"
    assert loaded.json()["payload"]["odLimitEnabled"] == "Yes"

    updated = client.put(
        f"/api/v1/module-forms/gl/bank-accounts/{created.json()['id']}",
        json={"payload": {**payload, "accountType": "OD Account", "odLimitEnabled": "No"}},
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["payload"]["accountType"] == "OD Account"
    assert updated.json()["payload"]["odLimitEnabled"] == "No"

    uploaded = client.post(
        "/api/v1/bulk-upload/",
        json={
            "rows": [
                {
                    "operation": "module-form",
                    "module": "gl",
                    "resource": "bank-accounts",
                    "payload": {**payload, "accountNumber": "BANK-TYPE-002", "accountType": "CC Account"},
                }
            ]
        },
    )
    assert uploaded.status_code == 201, uploaded.text
    bank_accounts = client.get("/api/v1/module-forms/gl/bank-accounts")
    assert bank_accounts.status_code == 200, bank_accounts.text
    uploaded_record = next(
        row for row in bank_accounts.json()
        if row["payload"]["accountNumber"] == "BANK-TYPE-002"
    )
    assert uploaded_record["payload"]["accountType"] == "CC Account"
    assert uploaded_record["payload"]["odLimitEnabled"] == "Yes"
    assert uploaded_record["payload"]["accountHolderName"] == "Bank Type Round Trip"
    assert uploaded_record["payload"]["bankName"] == "Test Bank"
    assert uploaded_record["payload"]["enableChequeIssue"] == "Yes"
    assert uploaded_record["payload"]["reconciliationStartDate"] == "2026-12-01"


def test_customer_bill_to_and_ship_to_addresses_round_trip(
    module_forms_client_and_session,
) -> None:
    client, _ = module_forms_client_and_session
    payload = {
        "customerName": "Address Round Trip",
        "billToStreetNumber": "10",
        "billToStreetName": "Market Road",
        "billToCity": "Pune",
        "billToState": "Maharashtra",
        "billToCountry": "India",
        "billToPin": "411001",
        "region": "West",
        "billToPan": "ABCDE1234F",
        "billToGstin": "27ABCDE1234F1Z5",
        "shipToAddress": "20 Warehouse Road",
        "shipToStreetNumber": "20",
        "shipToStreetName": "Warehouse Road",
        "shipToCity": "Mumbai",
        "shipToState": "Maharashtra",
        "shipToCountry": "India",
        "shipToPin": "400001",
        "shipToRegion": "West",
        "shipToPan": "FGHIJ5678K",
        "shipToGstin": "27FGHIJ5678K1Z5",
    }

    created = client.post(
        "/api/v1/module-forms/ar/customers",
        json={"payload": payload},
    )

    assert created.status_code == 201, created.text
    record_id = created.json()["id"]
    loaded = client.get(f"/api/v1/module-forms/ar/customers/{record_id}")

    assert loaded.status_code == 200, loaded.text
    assert {
        key: loaded.json()["payload"][key]
        for key in payload
    } == payload

    updated = client.put(
        f"/api/v1/module-forms/ar/customers/{record_id}",
        json={
            "payload": {
                **payload,
                "shipToCity": "Nashik",
            }
        },
    )

    assert updated.status_code == 200, updated.text
    assert updated.json()["payload"]["billToCity"] == "Pune"
    assert updated.json()["payload"]["shipToCity"] == "Nashik"


def test_goods_issue_sale_uses_proforma_items_and_persists_editable_details(
    module_forms_client_and_session,
) -> None:
    client, _ = module_forms_client_and_session
    proforma_response = client.post(
        "/api/v1/module-forms/ar/proforma-invoices",
        json={
            "payload": {
                "proformaNumber": "",
                "issueDate": "2026-12-22",
                "invoiceType": "Goods",
                "items": [
                    {
                        "item": "Copper Wire",
                        "description": "2mm wire",
                        "hsn": "8544",
                        "quantity": "2",
                        "rate": "10",
                        "uom": "Mtr",
                        "amount": "20",
                        "gstrate": "5",
                    },
                    {
                        "item": "Insulation Tape",
                        "description": "Black tape",
                        "hsn": "3919",
                        "quantity": "3",
                        "rate": "4",
                        "uom": "Roll",
                        "amount": "12",
                        "gstrate": "18",
                    },
                ],
            }
        },
    )
    assert proforma_response.status_code == 201, proforma_response.text
    proforma = proforma_response.json()

    submitted_response = client.post(
        f"/api/v1/module-forms/ar/proforma-invoices/{proforma['id']}/send-to-production"
    )
    assert submitted_response.status_code == 200, submitted_response.text
    submitted = submitted_response.json()
    assert submitted["payload"]["sentToProductionAt"]
    assert len(submitted["payload"]["items"]) == 2

    duplicate_submission = client.post(
        f"/api/v1/module-forms/ar/proforma-invoices/{proforma['id']}/send-to-production"
    )
    assert duplicate_submission.status_code == 200, duplicate_submission.text
    assert (
        duplicate_submission.json()["payload"]["sentToProductionAt"]
        == submitted["payload"]["sentToProductionAt"]
    )

    pending_orders = client.get(
        "/api/v1/module-forms/production/pending-orders"
    )
    assert pending_orders.status_code == 200, pending_orders.text
    pending = pending_orders.json()
    assert [item["id"] for item in pending] == [proforma["id"]]
    assert len(pending[0]["payload"]["items"]) == 2

    lookup_response = client.get(
        "/api/v1/module-forms/inventory/lookups/proforma-invoices"
    )
    assert lookup_response.status_code == 200, lookup_response.text
    assert any(
        option["id"] == proforma["id"]
        for option in lookup_response.json()
    )

    sale_payload = {
        "saleNumber": str(proforma["id"]),
        "saleOrderDate": "1999-01-01",
        "createdBy": "",
        "approvedBy": "",
        "items": [
            {
                "item": "Copper Wire",
                "description": "Updated wire description",
                "quantity": "4",
                "rate": "10",
                "amount": "41",
                "gstRate": "5",
                "hsn": "8544",
                "uom": "Mtr",
            },
            {
                "item": "Insulation Tape",
                "description": "Black tape",
                "quantity": "3",
                "rate": "4",
                "amount": "12",
                "gstRate": "18",
                "hsn": "3919",
                "uom": "Roll",
            },
        ],
    }
    response = client.post(
        "/api/v1/module-forms/inventory/goods-issue-sales",
        json={"payload": sale_payload},
    )
    assert response.status_code == 201, response.text
    sale = response.json()
    assert sale["payload"]["goodsIssueNumber"].startswith("GIS-")
    assert sale["payload"]["goodsIssueDateTime"]
    assert sale["payload"]["saleNumber"] == proforma["id"]
    assert str(sale["payload"]["saleOrderDate"])[:10] == "2026-12-22"
    assert sale["payload"]["totalQuantity"] == 7
    assert sale["payload"]["createdBy"] == ""
    assert sale["payload"]["approvedBy"] == ""
    assert sale["payload"]["items"][0]["description"] == "Updated wire description"
    assert sale["payload"]["items"][0]["amount"] == 41

    update_response = client.put(
        f"/api/v1/module-forms/inventory/goods-issue-sales/{sale['id']}",
        json={
            "payload": {
                **sale_payload,
                "items": [
                    {
                        **sale_payload["items"][0],
                        "quantity": "5",
                        "amount": "57",
                    },
                    sale_payload["items"][1],
                ],
            }
        },
    )
    assert update_response.status_code == 200, update_response.text
    updated = update_response.json()["payload"]
    assert updated["totalQuantity"] == 8
    assert updated["items"][0]["quantity"] == 5
    assert updated["items"][0]["amount"] == 57

    loaded_response = client.get(
        f"/api/v1/module-forms/inventory/goods-issue-sales/{sale['id']}"
    )
    assert loaded_response.status_code == 200, loaded_response.text
    assert loaded_response.json()["payload"]["items"] == updated["items"]

    invoice_response = client.post(
        "/api/v1/module-forms/ar/invoices",
        json={
            "payload": {
                "invoiceDate": "2026-12-23",
                "invoiceType": "Goods",
                "proformaInvoiceNumber": str(proforma["id"]),
                "goodsIssueSaleNumber": str(sale["id"]),
                "items": [
                    {
                        "serialNumber": "1",
                        "item": "Copper Wire",
                        "description": "Updated wire description",
                        "quantity": "5",
                        "rate": "10",
                        "uom": "Mtr",
                        "value": "50",
                        "gstrate": "5",
                        "gst": "2.5",
                        "totalAmount": "52.5",
                        "inventoryIssueId": str(sale["id"]),
                    },
                    {
                        "serialNumber": "2",
                        "item": "Insulation Tape",
                        "description": "Black tape",
                        "quantity": "3",
                        "rate": "4",
                        "uom": "Roll",
                        "value": "12",
                        "gstrate": "18",
                        "gst": "2.16",
                        "totalAmount": "14.16",
                        "inventoryIssueId": str(sale["id"]),
                    },
                ],
            }
        },
    )
    assert invoice_response.status_code == 201, invoice_response.text
    invoice = invoice_response.json()
    assert invoice["payload"]["goodsIssueSaleNumber"] == sale["id"]
    assert invoice["payload"]["items"][0]["inventoryIssueId"] == sale["id"]
    assert invoice["payload"]["items"][0]["quantity"] == 5


def test_proforma_number_is_generated_without_oc_number(
    module_forms_client_and_session,
) -> None:
    client, _ = module_forms_client_and_session
    response = client.post(
        "/api/v1/module-forms/ar/proforma-invoices",
        json={
            "payload": {
                "proformaNumber": "",
                "issueDate": "2026-12-22",
                "invoiceType": "Goods",
            }
        },
    )

    assert response.status_code == 201, response.text
    assert response.json()["payload"]["proformaNumber"].startswith("PRO-")
    assert "ocNumber" not in response.json()["payload"]


def test_invoice_number_is_generated_and_items_persist(
    module_forms_client_and_session,
) -> None:
    client, _ = module_forms_client_and_session
    response = client.post(
        "/api/v1/module-forms/ar/invoices",
        json={
            "payload": {
                "invoiceNumber": "",
                "invoiceDate": "2026-12-22",
                "invoiceType": "Goods",
                "items": [{
                    "serialNumber": "1",
                    "item": "1",
                    "description": "Test item",
                    "hsn": "HSN-1",
                    "quantity": "2",
                    "rate": "100",
                    "uom": "Nos",
                    "amount": "200",
                    "gstrate": "18",
                    "gst": "36",
                    "totalAmount": "236",
                }],
            }
        },
    )

    assert response.status_code == 201, response.text
    payload = response.json()["payload"]
    assert payload["invoiceNumber"].startswith("INV-")
    assert float(payload["items"][0]["amount"]) == 200.0
    assert payload["amountDue"] == 200.0
    assert float(payload["gst"]) == 36.0
    assert float(payload["grandTotal"]) == 236.0


def test_each_hr_template_persists_through_bulk_upload(client_and_session) -> None:
    client, sessions = client_and_session
    rows = [
        {
            "operation": "hr-form",
            "resource": form_type,
            "payload": valid_hr_payload(form_type),
        }
        for form_type in FORM_RULES
    ]
    rows.append(
        {
            "operation": "hr-form",
            "resource": "travelling-advance",
            "payload": {
                "employee_code": "EMP-TRAVEL",
                "employee_name": "Travel Employee",
                "designation": "Analyst",
                "department": "Operations",
                "from_date": "2026-12-01",
                "to_date": "2026-12-02",
                "place_to_be_visited": "Pune",
                "purpose_of_visit": "Client meeting",
                "budget_items": [{"type_of_budget": "Travel", "amount": 100}],
                "other_expense_type": "",
                "other_expense_amount": 0,
                "total_advance": 100,
                "total_advance_words": "One Hundred Rupees Only",
            },
        }
    )

    response = client.post("/api/v1/bulk-upload/", json={"rows": rows})

    assert response.status_code == 201, response.text
    assert response.json() == {"count": len(rows)}
    with sessions() as db:
        records = db.scalars(select(HRFormRecord)).all()
        assert {record.form_type for record in records} == {
            *FORM_RULES,
            "travelling-advance",
        }
        assert len(records) == len(rows)


def test_hr_form_payload_accepts_frontend_attendance_and_signature_fields() -> None:
    _validate_payload(
        "attendance",
        {
            "employeeCode": "E1",
            "employeeName": "Test Employee",
            "attendanceDate": "2026-12-24",
            "company holidays": "",
            "casualLeave": "",
            "earnedLeave": "",
            "paidLeave": "",
            "lossOfPay": "",
            "nationalHoliday": "",
            "sunday": "",
            "otherPaidHolidays": "",
            "net present days": "1",
            "checkIn": "",
            "checkOut": "",
            "status": "Present",
            "remarks": "",
        },
    )
    _validate_payload(
        "on-employment",
        {
            "employeeCode": "E1",
            "designation": "1",
            "department": "Operations",
            "reportingHead": "Manager",
            "departmentHead": "Head",
            "accountName": "Test Employee",
            "accountNumber": "123",
            "bank": "Test Bank",
            "branch": "Main",
            "ifsc": "TEST0001",
            "salaryOfferedCtc": "0",
            "basic": "0",
            "gross": "0",
            "totalDeductions": "0",
            "netSalary": "0",
            "totalCtc": "0",
            "workEmail": "employee@example.com",
            "employeeSignature": "/api/v1/module-forms/hr/uploads/test.png",
        },
    )


def test_hr_bulk_upload_persists_all_rows(client_and_session) -> None:
    client, sessions = client_and_session
    response = client.post(
        "/api/v1/bulk-upload/",
        json={
            "rows": [
                {
                    "operation": "hr-form",
                    "resource": "employees",
                    "payload": employee_payload("EMP-1"),
                },
                {
                    "operation": "hr-form",
                    "resource": "employees",
                    "payload": employee_payload("EMP-2"),
                },
            ]
        },
    )

    assert response.status_code == 201
    assert response.json() == {"count": 2}
    with sessions() as db:
        records = db.scalars(
            select(HRFormRecord).order_by(HRFormRecord.id)
        ).all()
        assert [record.payload["employeeId"] for record in records] == [
            "EMP-1",
            "EMP-2",
        ]


def test_purchase_list_api_loads_each_resource(client_and_session) -> None:
    client, sessions = client_and_session
    with sessions() as db:
        vendor = PurchaseVendor(
            vendor_name="List API Vendor",
            bank_name="Test Bank",
            bank_details="Account",
            msme_details="Registered",
        )
        db.add(vendor)
        db.commit()
        vendor_id = vendor.id

    for resource in (
        "vendors",
        "advance-requisitions",
        "quotation-comparisons",
        "orders",
    ):
        response = client.get(f"/api/v1/purchases/{resource}")

        assert response.status_code == 200, response.text
        records = response.json()
        if resource == "vendors":
            assert records == [{
                "id": vendor_id,
                "form_type": "vendors",
                "payload": {
                    "vendorName": "List API Vendor",
                    "email": "",
                    "phone": "",
                    "streetNumber": "",
                    "streetName": "",
                    "city": "",
                    "state": "",
                    "country": "",
                    "zipcode": "",
                    "pan": "",
                    "gstin": "",
                    "bankDetails": "Account",
                    "bankName": "Test Bank",
                    "accountNumber": "",
                    "ifscCode": "",
                    "msmeDetails": "Registered",
                    "msmeStatus": "",
                    "msmeNumber": "",
                    "activity": "",
                },
            }]
        else:
            assert records == []


def test_purchase_order_blank_gst_rate_defaults_to_18(client_and_session) -> None:
    client, sessions = client_and_session
    payload = {
        "orderNumber": "",
        "orderDate": "2026-12-22",
        "indentNumber": "IND-1",
        "indentDate": "2026-12-21",
        "quotationNumber": "QUO-1",
        "quotationDate": "2026-12-21",
        "vendorname": "Test Vendor",
        "streetNumber": "1",
        "streetName": "Main Road",
        "city": "Hyderabad",
        "state": "Telangana",
        "country": "India",
        "zipcode": "500001",
        "bankName": "Test Bank",
        "accountNumber": "123456",
        "ifscCode": "TEST0001",
        "item": "Item A",
        "description": "Test item",
        "quantity": "2",
        "uom": "EA",
        "rate": "10",
        "amount": "20",
        "totalAmount": "23.60",
        "Deliveryterms": "Standard",
        "Paymentterms": "Net 30",
        "defaultTerms&Conditions": "None",
        "additionalTerms&Conditions": "None",
        "createdBy": "",
        "checkedBy": "",
        "approvedBy": "",
        "items": '[{"item":"Item A","description":"Test item","quantity":"2","uom":"EA","rate":"10","gstRate":"","amount":"20","tax":"","totalAmount":"23.60"}]',
    }

    response = client.post("/api/v1/purchases/orders", json={"payload": payload})

    assert response.status_code == 201, response.text
    with sessions() as db:
        order = db.scalar(select(PurchaseOrder))
        assert order is not None
        assert float(order.tax_amount) == 3.6
        assert order.items[0]["gstRate"] == 18.0


def test_advance_requisition_without_bank_details_field_persists(
    client_and_session,
) -> None:
    client, sessions = client_and_session
    payload = {
        "vendorname": "Test Vendor",
        "streetNumber": "1",
        "streetName": "Main Road",
        "city": "Hyderabad",
        "state": "Telangana",
        "country": "India",
        "zipcode": "500001",
        "bankName": "Test Bank",
        "accountNumber": "123456",
        "ifscCode": "TEST0001",
        "purchaseOrderNumber": "PO-ADV-1",
        "purchaseOrderDate": "2026-12-22",
        "priority": "High",
        "payBy": "2026-12-30",
        "PurchaseOrderValueBeforeGST": "100",
        "purchaseOrderValueAfterGST": "118",
        "advanceRequestedAmount": "10",
        "createdBy": "Tester",
        "checkedBy": "Tester",
        "approvedBy": "Tester",
    }

    response = client.post(
        "/api/v1/purchases/advance-requisitions",
        json={"payload": payload},
    )

    assert response.status_code == 201, response.text
    with sessions() as db:
        record = db.scalar(select(PurchaseAdvanceRequisition))
        assert record is not None
        assert record.vendor_bank_details["bankName"] == "Test Bank"
        assert record.priority == "High"
        assert str(record.pay_by) == "2026-12-30"


def test_each_purchase_template_persists_through_bulk_upload(client_and_session) -> None:
    client, sessions = client_and_session
    address = {
        "streetNumber": "1",
        "streetName": "Main Road",
        "city": "Pune",
        "state": "Maharashtra",
        "country": "India",
        "zipcode": "411001",
    }
    bank = {
        "bankDetails": "Bank",
        "bankName": "Test Bank",
        "accountNumber": "001",
        "ifscCode": "TEST0000001",
    }
    rows = [
        {
            "operation": "purchase-form",
            "resource": "vendors",
            "payload": {
                "vendorName": "Test Vendor",
                "email": "vendor@example.com",
                "phone": "1234567890",
                **address,
                "pan": "ABCDE1234F",
                "gstin": "27ABCDE1234F1Z5",
                **bank,
                "msmeDetails": "No",
                "msmeStatus": "Unregistered",
                "msmeNumber": "NA",
                "activity": "Manufacturing",
            },
        },
        {
            "operation": "purchase-form",
            "resource": "advance-requisitions",
            "payload": {
                "vendorname": "Test Vendor",
                **address,
                **bank,
                "purchaseOrderNumber": "PO-ADV-1",
                "purchaseOrderDate": "2026-12-01",
                "priority": "Medium",
                "payBy": "2026-12-10",
                "PurchaseOrderValueBeforeGST": "100",
                "purchaseOrderValueAfterGST": "118",
                "advanceRequestedAmount": "10",
                "createdBy": "Tester",
                "checkedBy": "Tester",
                "approvedBy": "Tester",
            },
        },
        {
            "operation": "purchase-form",
            "resource": "quotation-comparisons",
            "payload": {
                "vendorname": "Test Vendor",
                **address,
                "quotationNumber": "QUO-1",
                "quotationDate": "2026-12-01",
                "validityTill": "2026-12-10",
                "item": "Item A",
                "description": "Test item",
                "quantity": "2",
                "uom": "EA",
                "rate": "10",
                "amount": "20",
                "totalAmount": "20",
                "deliveryterms": "Standard",
                "paymentterms": "Net 30",
                "additionalTerms&Conditions": "None",
            },
        },
        {
            "operation": "purchase-form",
            "resource": "orders",
            "payload": {
                "orderNumber": "PO-1",
                "orderDate": "2026-12-01",
                "indentNumber": "IND-1",
                "indentDate": "2026-11-30",
                "quotationNumber": "QUO-1",
                "quotationDate": "2026-11-30",
                "vendorname": "Test Vendor",
                **address,
                **bank,
                "item": "Item A",
                "description": "Test item",
                "quantity": "2",
                "uom": "EA",
                "rate": "10",
                "amount": "20",
                "totalAmount": "20",
                "Deliveryterms": "Standard",
                "Paymentterms": "Net 30",
                "defaultTerms&Conditions": "None",
                "additionalTerms&Conditions": "None",
                "createdBy": "Tester",
                "checkedBy": "Tester",
                "approvedBy": "Tester",
            },
        },
    ]

    response = client.post("/api/v1/bulk-upload/", json={"rows": rows})

    assert response.status_code == 201, response.text
    assert response.json() == {"count": 4}
    with sessions() as db:
        for model in (
            PurchaseVendor,
            PurchaseAdvanceRequisition,
            PurchaseQuotationComparison,
            PurchaseOrder,
        ):
            assert db.scalar(select(func.count()).select_from(model)) == 1


def test_each_bank_transaction_resource_persists_parent_and_lines(client_and_session) -> None:
    client, sessions = client_and_session
    with sessions() as db:
        passbook = BankPassbook(bank_name="Test Bank")
        employee = UserEnquiry(candidate_name="Bulk Employee")
        db.add_all([passbook, employee])
        db.flush()
        db.execute(
            text(
                "INSERT INTO hr_on_employment "
                "(employee_refno_id, employee_code) VALUES (:employee_id, :code)"
            ),
            {"employee_id": employee.id, "code": "BULK-EMP-1"},
        )
        db.commit()
        passbook_id = passbook.id
        employee_id = employee.id

    rows = [
        {
            "operation": "bank-record",
            "resource": "books",
            "payload": {
                "bank_name": "Test Bank",
                "voucher_date": "2026-12-01",
                "voucher_number": "BB-1",
                "gl_account": "Cash",
                "debit_amount": 10,
            },
        },
        {
            "operation": "bank-record",
            "resource": "reconciliations",
            "payload": {
                "bank_name": "Test Bank",
                "closing_balance_bank_book": 100,
                "unreconciled_transaction_from_bank": 5,
                "unreconciled_transaction_from_bank_book": 2,
                "closing_balance_bank": 103,
                "reconciliation_date": "2026-12-01",
            },
        },
        {
            "operation": "bank-transaction",
            "resource": "payments",
            "payload": {
                "bank_passbook_id": passbook_id,
                "bank_name": "Test Bank",
                "payment_voucher_date": "2026-12-01",
                "total_bank_amount": 15,
            },
            "line_payload": {
                "recipient_gl_account": "Payable",
                "recipient_employee_id": employee_id,
                "bill_reference": "BILL-1",
                "debit_amount": 15,
            },
        },
    ]

    response = client.post("/api/v1/bulk-upload/", json={"rows": rows})

    assert response.status_code == 201, response.text
    assert response.json() == {"count": 3}
    with sessions() as db:
        assert db.scalar(select(func.count()).select_from(BankBook)) == 1
        assert db.scalar(select(func.count()).select_from(BankReconciliation)) == 1
        payments = db.scalars(select(BankPayment)).all()
        payment_items = db.scalars(select(BankPaymentItem)).all()
        assert len(payments) == len(payment_items) == 1
        assert payments[0].bank_passbook_id == passbook_id
        assert payment_items[0].payment_id == payments[0].id
        assert payment_items[0].debit_amount == 15
        assert payment_items[0].recipient_employee_id == employee_id


def test_bank_party_lookup_and_receipt_payment_references(client_and_session) -> None:
    client, sessions = client_and_session
    with sessions() as db:
        customer = ARCustomer(
            customer_name="Bank Customer",
            pan="ABCDE1234F",
            email_id="customer@example.com",
            contact_no="1234567890",
            bill_to_address="1 Customer Road",
        )
        employee = UserEnquiry(
            candidate_name="Bank Employee",
            personal_email="employee@example.com",
            phone="0987654321",
            address="2 Employee Road",
        )
        candidate = UserEnquiry(candidate_name="Not Onboarded")
        inactive_employee = UserEnquiry(
            candidate_name="Inactive Employee",
            is_active=False,
        )
        db.add_all([customer, employee, candidate, inactive_employee])
        db.flush()
        db.execute(
            text(
                "INSERT INTO hr_on_employment "
                "(employee_refno_id, employee_code) VALUES (:employee_id, :code)"
            ),
            {"employee_id": employee.id, "code": "EMP-1"},
        )
        db.execute(
            text(
                "INSERT INTO hr_on_employment "
                "(employee_refno_id, employee_code) VALUES (:employee_id, :code)"
            ),
            {"employee_id": inactive_employee.id, "code": "EMP-2"},
        )
        db.commit()
        customer_id = customer.id
        employee_id = employee.id
        inactive_employee_id = inactive_employee.id

    parties = client.get("/api/v1/bank/parties")
    assert parties.status_code == 200, parties.text
    assert {
        (party["party_type"], party["id"], party["name"])
        for party in parties.json()
    } == {
        ("customer", customer_id, "Bank Customer"),
        ("employee", employee_id, "Bank Employee"),
    }
    assert client.get(
        f"/api/v1/bank/parties/customer/{customer_id}"
    ).json()["email"] == "customer@example.com"
    assert client.get(
        f"/api/v1/bank/parties/employee/{inactive_employee_id}"
    ).status_code == 404

    passbook = client.post(
        "/api/v1/bank/passbooks",
        json={"bank_name": "Test Bank", "credit_amount": 50},
    )
    assert passbook.status_code == 201, passbook.text
    passbook_id = passbook.json()["id"]
    receipt = client.post(
        "/api/v1/bank/receipts",
        json={
            "bank_passbook_id": passbook_id,
            "bank_name": "Test Bank",
            "receipt_voucher_date": "2026-12-01",
            "total_bank_amount": 50,
        },
    )
    assert receipt.status_code == 201, receipt.text
    receipt_item = client.post(
        "/api/v1/bank/receipt-items",
        json={
            "receipt_id": receipt.json()["id"],
            "payer_gl_account": "Bank Customer",
            "payer_customer_id": customer_id,
            "credit_amount": 50,
        },
    )
    assert receipt_item.status_code == 201, receipt_item.text

    payment = client.post(
        "/api/v1/bank/payments",
        json={
            "bank_passbook_id": passbook_id,
            "bank_name": "Test Bank",
            "payment_voucher_date": "2026-12-01",
            "total_bank_amount": 25,
        },
    )
    assert payment.status_code == 201, payment.text
    payment_item = client.post(
        "/api/v1/bank/payment-items",
        json={
            "payment_id": payment.json()["id"],
            "recipient_gl_account": "Bank Employee",
            "recipient_employee_id": employee_id,
            "debit_amount": 25,
        },
    )
    assert payment_item.status_code == 201, payment_item.text

    with sessions() as db:
        saved_receipt = db.get(BankReceipt, receipt.json()["id"])
        saved_receipt_item = db.get(BankReceiptItem, receipt_item.json()["id"])
        saved_payment = db.get(BankPayment, payment.json()["id"])
        saved_payment_item = db.get(BankPaymentItem, payment_item.json()["id"])
        assert saved_receipt.bank_passbook_id == passbook_id
        assert saved_receipt_item.payer_customer_id == customer_id
        assert saved_payment.bank_passbook_id == passbook_id
        assert saved_payment_item.recipient_employee_id == employee_id

    invalid_party = client.post(
        "/api/v1/bank/receipt-items",
        json={
            "receipt_id": receipt.json()["id"],
            "payer_gl_account": "Invalid dual reference",
            "payer_customer_id": customer_id,
            "payer_employee_id": employee_id,
        },
    )
    assert invalid_party.status_code == 422
    inactive_party = client.post(
        "/api/v1/bank/payment-items",
        json={
            "payment_id": payment.json()["id"],
            "recipient_gl_account": "Inactive employee",
            "recipient_employee_id": inactive_employee_id,
            "debit_amount": 1,
        },
    )
    assert inactive_party.status_code == 422


def test_each_gl_transaction_resource_persists_details(client_and_session) -> None:
    client, sessions = client_and_session
    rows = [
        {
            "operation": "gl-transaction",
            "resource": "journal-entries",
            "payload": {
                "date": "2026-12-01",
                "total": 20,
                "items": [
                    {
                        "gl_account": "Cash",
                        "debit_amount": 20,
                        "credit_amount": 0,
                    },
                    {
                        "gl_account": "Payable",
                        "debit_amount": 0,
                        "credit_amount": 20,
                    },
                ],
            },
        },
        {
            "operation": "gl-transaction",
            "resource": "credit-notes",
            "payload": {
                "credit_note_number": "CN-1",
                "date": "2026-12-01",
                "party_name": "Test Party",
                "inventory_related": False,
                "total": 10,
                "rupees_in_words": "Ten Rupees Only",
                "items": [],
                "accounts": [
                    {
                        "gl_account": "Cash",
                        "amount": 10,
                        "gst": 0,
                        "total_amount": 10,
                    }
                ],
            },
        },
        {
            "operation": "gl-transaction",
            "resource": "debit-notes",
            "payload": {
                "debit_note_number": "DN-1",
                "date": "2026-12-01",
                "party_name": "Test Party",
                "inventory_related": False,
                "total": 12,
                "rupees_in_words": "Twelve Rupees Only",
                "items": [],
                "accounts": [
                    {
                        "gl_account": "Payable",
                        "amount": 10,
                        "gst": 2,
                        "total_amount": 12,
                    }
                ],
            },
        },
    ]

    response = client.post("/api/v1/bulk-upload/", json={"rows": rows})

    assert response.status_code == 201, response.text
    assert response.json() == {"count": 3}
    with sessions() as db:
        assert db.scalar(select(func.count()).select_from(JournalEntry)) == 1
        assert db.scalar(select(func.count()).select_from(JournalEntryItem)) == 2
        assert db.scalar(select(func.count()).select_from(CreditNote)) == 1
        assert db.scalar(select(func.count()).select_from(CreditNoteAccount)) == 1
        assert db.scalar(select(func.count()).select_from(DebitNote)) == 1
        assert db.scalar(select(func.count()).select_from(DebitNoteAccount)) == 1


def test_invalid_hr_row_rolls_back_the_whole_batch(client_and_session) -> None:
    client, sessions = client_and_session
    invalid_employee = employee_payload("EMP-2")
    invalid_employee["personalEmail"] = "not-an-email"

    response = client.post(
        "/api/v1/bulk-upload/",
        json={
            "rows": [
                {
                    "operation": "hr-form",
                    "resource": "employees",
                    "payload": employee_payload("EMP-1"),
                },
                {
                    "operation": "hr-form",
                    "resource": "employees",
                    "payload": invalid_employee,
                },
            ]
        },
    )

    assert response.status_code == 422
    assert "Row 3" in response.json()["detail"]
    with sessions() as db:
        assert db.scalar(select(func.count()).select_from(HRFormRecord)) == 0


def test_database_conflict_rolls_back_the_whole_batch(client_and_session) -> None:
    client, sessions = client_and_session
    unit_row = {
        "operation": "module-form",
        "module": "inventory",
        "resource": "units",
        "payload": {
            "symbol": "EA",
            "formalName": "Each",
            "numberOfDecimals": "0",
        },
    }

    response = client.post(
        "/api/v1/bulk-upload/",
        json={
            "rows": [
                {
                    "operation": "candidate-enquiry",
                    "payload": {
                        "candidate_name": "Must Roll Back",
                        "phone": "1234567890",
                        "personal_email": "rollback@example.com",
                        "pan": "ABCDE1234F",
                        "aadhaar": "123456789012",
                    },
                },
                unit_row,
                unit_row,
            ]
        },
    )

    assert response.status_code == 409
    with sessions() as db:
        table = _table("inventory_unit_of_measures", db.get_bind())
        assert db.scalar(select(func.count()).select_from(table)) == 0
        assert db.scalar(select(func.count()).select_from(UserEnquiry)) == 0


def test_bulk_upload_dispatch_persists_module_records(client_and_session) -> None:
    client, sessions = client_and_session
    rows = [
        {
            "operation": "candidate-enquiry",
            "payload": {
                "candidate_name": "Test Candidate",
                "phone": "1234567890",
                "personal_email": "candidate@example.com",
                "pan": "ABCDE1234F",
                "aadhaar": "123456789012",
            },
        },
        {
            "operation": "purchase-form",
            "resource": "vendors",
            "payload": {
                "vendorName": "Test Vendor",
                "email": "vendor@example.com",
                "phone": "1234567890",
                "streetNumber": "1",
                "streetName": "Main Road",
                "city": "Pune",
                "state": "Maharashtra",
                "country": "India",
                "zipcode": "411001",
                "pan": "ABCDE1234F",
                "gstin": "27ABCDE1234F1Z5",
                "bankDetails": "Bank",
                "bankName": "Test Bank",
                "accountNumber": "001",
                "ifscCode": "TEST0000001",
                "msmeDetails": "No",
                "msmeStatus": "Unregistered",
                "msmeNumber": "NA",
                "activity": "Manufacturing",
            },
        },
        {
            "operation": "module-form",
            "module": "inventory",
            "resource": "units",
            "payload": {
                "symbol": "EA",
                "formalName": "Each",
                "numberOfDecimals": "0",
            },
        },
        {
            "operation": "bank-record",
            "resource": "passbooks",
            "payload": {
                "bank_name": "Test Bank",
                "reference_number": "REF-1",
            },
        },
        {
            "operation": "bank-transaction",
            "resource": "receipts",
            "payload": {
                "bank_passbook_id": 1,
                "bank_name": "Test Bank",
                "receipt_voucher_date": "2026-12-01",
                "total_bank_amount": 25,
            },
            "line_payload": {
                "payer_gl_account": "Customer",
                "credit_amount": 25,
            },
        },
        {
            "operation": "gl-transaction",
            "resource": "contra-entries",
            "payload": {
                "bank_cash_account_1": "bank:1",
                "bank_cash_account_2": "bank:2",
                "debit_amount": 10,
                "credit_amount": 10,
                "total": 10,
            },
        },
        {
            "operation": "production-product",
            "payload": {
                "output_product_name": "Test Product",
                "input_items": [{"input_item_name": "Test Input"}],
            },
        },
        {
            "operation": "profile",
            "payload": {"name_of_organization": "Test Organization"},
        },
    ]

    with sessions() as db:
        passbook = BankPassbook(bank_name="Test Bank")
        production = Production(output_product_name="Existing Product")
        db.add_all([passbook, production])
        db.commit()
        rows[4]["payload"]["bank_passbook_id"] = passbook.id
        rows.append(
            {
                "operation": "production-entry",
                "payload": {
                    "production_id": production.id,
                    "production_date": "2026-12-01",
                    "shift_a": 1,
                    "shift_b": 2,
                    "shift_c": 3,
                    "consumption": [],
                },
            }
        )

    response = client.post("/api/v1/bulk-upload/", json={"rows": rows})

    assert response.status_code == 201, response.text
    assert response.json() == {"count": 9}
    with sessions() as db:
        assert db.scalar(select(func.count()).select_from(UserEnquiry)) == 1
        assert db.scalar(select(func.count()).select_from(PurchaseVendor)) == 1
        units = _table("inventory_unit_of_measures", db.get_bind())
        assert db.scalar(select(func.count()).select_from(units)) == 1
        assert db.scalar(select(func.count()).select_from(BankPassbook)) == 2
        assert db.scalar(select(func.count()).select_from(BankReceipt)) == 1
        assert db.scalar(select(func.count()).select_from(BankReceiptItem)) == 1
        assert db.scalar(select(func.count()).select_from(ContraEntry)) == 1
        assert db.scalar(select(func.count()).select_from(Production)) == 2
        assert db.scalar(select(func.count()).select_from(ProductionInputItem)) == 1
        assert db.scalar(select(func.count()).select_from(ProductionEntry)) == 1
        assert db.scalar(select(func.count()).select_from(Profile)) == 1


def test_create_organization_bulk_operation_persists_profile(
    client_and_session,
) -> None:
    client, sessions = client_and_session
    response = client.post(
        "/api/v1/bulk-upload/",
        json={
            "rows": [
                {
                    "operation": "create-organization",
                    "payload": {"name_of_organization": "Test Organization"},
                }
            ]
        },
    )

    assert response.status_code == 201, response.text
    assert response.json() == {"count": 1}
    with sessions() as db:
        profile = db.scalar(select(Profile))
        assert profile is not None
        assert profile.name_of_organization == "Test Organization"


def test_hr_operational_templates_persist_to_their_module_tables(
    client_and_session,
) -> None:
    client, sessions = client_and_session
    with sessions() as db:
        db.execute(
            insert(_table("hr_candidate_enquiry", db.get_bind())).values(
                id=7,
                candidate_name="Test Employee",
            )
        )
        db.execute(
            insert(_table("hr_on_employment", db.get_bind())).values(
                id=1,
                employee_refno_id=7,
                employee_code="EMP-7",
            )
        )
        db.commit()

    rows = [
        {
            "operation": "company-holiday",
            "payload": {
                "holidayName": "Founders Day",
                "holidayDate": "2026-01-01",
                "location": "Head Office",
                "holidayType": "Company holiday",
                "description": "Annual holiday",
            },
        },
        {
            "operation": "designation",
            "payload": {
                "designationCode": "DES-1",
                "designation": "Analyst",
                "department": "Finance",
                "reportingHead": "Manager",
                "responsibilities": "Analysis",
                "description": "Finance analyst",
            },
        },
        {
            "operation": "salary-details",
            "payload": {
                "employeeCode": "EMP-7",
                "employeeName": "Test Employee",
                "month": "2026-01",
                "salaryOfferedCtc": "120000",
                "basic": "10000",
                "gross": "10000",
                "totalDeductions": "1000",
                "netSalary": "9000",
                "totalCtc": "120000",
                "epf": "500",
                "employerEpf": "500",
            },
        },
    ]

    response = client.post("/api/v1/bulk-upload/", json={"rows": rows})

    assert response.status_code == 201, response.text
    assert response.json() == {"count": 3}
    holidays_response = client.get("/api/v1/company-holidays/")
    designations_response = client.get("/api/v1/hr/designations/")
    assert holidays_response.status_code == 200, holidays_response.text
    assert designations_response.status_code == 200, designations_response.text
    assert holidays_response.json()[0]["holiday_name"] == "Founders Day"
    assert designations_response.json()[0]["designation_code"] == "DES-1"
    with sessions() as db:
        holiday = db.scalar(select(CompanyHoliday))
        designation = db.scalar(select(Designation))
        salary = db.scalar(select(SalaryDetails))
        assert holiday is not None
        assert holiday.holiday_name == "Founders Day"
        assert designation is not None
        assert designation.designation_code == "DES-1"
        assert salary is not None
        assert salary.employee_code == 7
        assert salary.effective_date.isoformat() == "2026-01-01"
        assert float(salary.epf_deduction) == 500
        assert db.scalar(select(func.count()).select_from(HRFormRecord)) == 0


def test_on_employment_generates_codes_and_travelling_lookup_uses_employment(
    client_and_session,
) -> None:
    client, sessions = client_and_session
    with sessions() as db:
        designation = Designation(
            designation_code="EMP-TEST",
            designation_name="Analyst",
            department="Finance",
        )
        db.add(designation)
        db.commit()
        designation_id = designation.id

    def employment_payload(name: str, supplied_code: str = "") -> dict[str, str]:
        payload: dict[str, str] = {}
        for field, rule in FORM_RULES["on-employment"].items():
            if not rule.required:
                payload[field] = ""
            elif rule.kind == "number":
                payload[field] = "1"
            elif rule.kind == "date":
                payload[field] = "2026-01-01"
            elif rule.kind == "email":
                payload[field] = "employee@example.com"
            else:
                payload[field] = "value"
        payload.update(
            {
                "employeeCode": supplied_code,
                "designation": str(designation_id),
                "department": "People",
                "accountName": name,
            }
        )
        return payload

    created = client.post(
        "/api/v1/hr/forms/on-employment",
        json={"payload": employment_payload("First Employee")},
    )
    assert created.status_code == 201, created.text
    assert created.json()["payload"]["employeeCode"] == "EMP000001"

    lookup = client.get("/api/v1/hr/forms/employees/by-code/emp000001")
    assert lookup.status_code == 200, lookup.text
    assert lookup.json() == {
        "employee_code": "EMP000001",
        "employee_name": "First Employee",
        "designation": "Analyst",
        "department": "People",
    }
    travel_advance = client.post(
        "/api/v1/hr/forms/travelling-advance",
        json={
            "payload": {
                "employee_code": lookup.json()["employee_code"],
                "employee_name": lookup.json()["employee_name"],
                "designation": lookup.json()["designation"],
                "department": lookup.json()["department"],
                "from_date": "2026-12-29",
                "to_date": "2026-12-30",
                "place_to_be_visited": "Hyderabad",
                "purpose_of_visit": "Client meeting",
                "budget_items": [{"type_of_budget": "Travel", "amount": 100}],
                "other_expense_type": "",
                "other_expense_amount": 0,
                "total_advance": 100,
                "total_advance_words": "One hundred rupees only",
            }
        },
    )
    assert travel_advance.status_code == 201, travel_advance.text
    assert travel_advance.json()["payload"]["employee_code"] == "EMP000001"
    assert travel_advance.json()["payload"]["designation"] == "Analyst"

    update = client.put(
        f"/api/v1/hr/forms/on-employment/{created.json()['id']}",
        json={"payload": employment_payload("First Employee", "EMP999999")},
    )
    assert update.status_code == 200, update.text
    assert update.json()["payload"]["employeeCode"] == "EMP000001"

    imported = client.post(
        "/api/v1/bulk-upload/",
        json={
            "rows": [
                {
                    "operation": "hr-form",
                    "resource": "on-employment",
                    "payload": employment_payload("Imported Employee", "EMP999998"),
                }
            ]
        },
    )
    assert imported.status_code == 201, imported.text
    with sessions() as db:
        employee_records = db.scalars(
            select(HRFormRecord)
            .where(HRFormRecord.form_type == "on-employment")
            .order_by(HRFormRecord.id)
        ).all()
    assert [record.payload["employeeCode"] for record in employee_records] == [
        "EMP000001",
        "EMP000002",
    ]


def test_gl_cost_element_bulk_upload_rolls_back_the_entire_batch(
    client_and_session,
) -> None:
    client, sessions = client_and_session
    response = client.post(
        "/api/v1/bulk-upload/",
        json={
            "rows": [
                {
                    "operation": "gl-cost-element",
                    "payload": {"name": "New Cost Element"},
                },
                {
                    "operation": "gl-cost-element",
                    "payload": {"name": "New Cost Element"},
                },
            ]
        },
    )

    assert response.status_code == 409, response.text
    with sessions() as db:
        assert db.scalar(select(func.count()).select_from(CostElement)) == 0


def test_production_entry_bulk_upload_persists_three_consumption_items(
    client_and_session,
) -> None:
    client, sessions = client_and_session
    with sessions() as db:
        production = Production(
            output_product_name="Three-input product",
            input_items=[
                ProductionInputItem(input_item_name="Input one"),
                ProductionInputItem(input_item_name="Input two"),
                ProductionInputItem(input_item_name="Input three"),
            ],
        )
        db.add(production)
        db.commit()
        production_id = production.id

    response = client.post(
        "/api/v1/bulk-upload/",
        json={
            "rows": [
                {
                    "operation": "production-entry",
                    "payload": {
                        "production_id": production_id,
                        "production_date": "2026-12-01",
                        "shift_a": 1,
                        "shift_b": 2,
                        "shift_c": 3,
                        "consumption": [
                            {"input_item_name": "Input one", "qty_consumed": 4},
                            {"input_item_name": "Input two", "qty_consumed": 5},
                            {"input_item_name": "Input three", "qty_consumed": 6},
                        ],
                    },
                }
            ]
        },
    )

    assert response.status_code == 201, response.text
    with sessions() as db:
        entry = db.scalar(select(ProductionEntry))
        assert entry is not None
        assert [
            (item.input_item_name, float(item.qty_consumed))
            for item in entry.consumption
        ] == [("Input one", 4.0), ("Input two", 5.0), ("Input three", 6.0)]
