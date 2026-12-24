from collections.abc import Iterator
from datetime import datetime
from pathlib import Path
import tempfile

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    JSON,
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
)
import pytest
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.dialects.postgresql import JSONB

from app.api.deps import get_db
from app.api.v1.bulk_upload import router
from app.api.v1.purchases import router as purchases_router
from app.hr.forms.router import FORM_RULES, _validate_payload
from app.hr.forms.models import HRFormRecord
from app.hr.recruitment.models import UserEnquiry
from app.models.purchase_invoice import (
    PurchaseAdvanceRequisition,
    PurchaseOrder,
    PurchaseQuotationComparison,
    PurchaseVendor,
)
from app.modules.bank.models import (
    BankBook,
    BankPassbook,
    BankPayment,
    BankPaymentItem,
    BankReceipt,
    BankReceiptItem,
    BankReconciliation,
)
from app.modules.gl.models import (
    ContraEntry,
    CreditNote,
    CreditNoteAccount,
    CreditNoteItem,
    DebitNote,
    DebitNoteAccount,
    DebitNoteItem,
    JournalEntry,
    JournalEntryItem,
)
from app.modules.module_forms.router import FORMS, _table, router as module_forms_router
from app.modules.production.models import (
    Production,
    ProductionConsumption,
    ProductionEntry,
    ProductionInputItem,
)
from app.modules.profile.models import Profile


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
        UserEnquiry.__table__.create(engine)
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
            Column("account_holder_name", String(100), nullable=True),
            Column("branch", String(100), nullable=True),
            Column("ifsc_code", String(20), nullable=True),
            Column("swift_code", String(20), nullable=True),
            Column("enable_cheque_issue", String(10), nullable=True),
            Column("reconciliation_start_date", String(20), nullable=True),
            Column("enable_e_payments", String(10), nullable=True),
            Column("od_limit_enabled", String(10), nullable=True),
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
        app.include_router(module_forms_router, prefix="/api/v1")
        app.include_router(purchases_router, prefix="/api/v1")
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
            "inventory_gate_entries": {
                "vendor_name",
                "vendor_address",
                "vendor_id",
                "total",
                "creation",
                "approved",
                "status",
            },
            "inventory_gate_entry_items": {"amount"},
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
            },
            "inventory_material_receipt_note_items": {
                "amount",
                "fg_product_id",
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
                "job_worker",
                "job_worker_id",
                "vendor_address",
                "total",
                "gst",
                "grand_total",
                "creation",
                "checked",
                "approved",
                "status",
            },
            "inventory_delivery_challan_inward_items": {"amount"},
            "purchase_vendor_creation": {
                "street_no",
                "street_name",
                "city",
                "state",
                "country",
                "pin",
            },
            "purchase_order": {
                "purchase_order_no",
                "purchase_order_date",
            },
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
                columns.append(Column(column_name, column_type, nullable=True))
            tables[table_name] = Table(table_name, metadata, *columns)
        metadata.create_all(engine)

        with engine.begin() as connection:
            for table in tables.values():
                values = {"id": 1}
                for column in table.c:
                    if column.name == "id":
                        continue
                    if column.name == "form_payload":
                        values[column.name] = {}
                    elif isinstance(column.type, String) and (
                        column.name in {"name", "symbol", "account_number"}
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
        if column_name == "id" or key in config.lookups:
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
    client, _ = module_forms_client_and_session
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
    client, _ = module_forms_client_and_session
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
            {"item": "1", "quantity": "2", "rate": "5"},
            {"item": "1", "quantity": "4", "rate": "5"},
        ],
    }

    gate_response = client.post(
        "/api/v1/module-forms/inventory/gate-entries",
        json={"payload": gate_payload},
    )
    assert gate_response.status_code == 201, gate_response.text
    gate = gate_response.json()
    assert gate["payload"]["total"] == 30
    assert gate["payload"]["vendorName"] == 1
    assert len(gate["payload"]["items"]) == 2
    assert [item["amount"] for item in gate["payload"]["items"]] == [10, 20]

    mrn_payload = {
        "gateEntryNumber": str(gate["id"]),
        "purchaseOrderNumber": "1",
        "vendorInvoiceNumber": "OVERRIDE",
        "address": "Edited MRN Address",
        "creation": "Yes",
        "checked": "No",
        "approved": "No",
        "items": [
            {"item": "1", "quantity": "2", "rate": "5", "fgProduct": "1"},
            {"item": "1", "quantity": "4", "rate": "5", "fgProduct": "1"},
        ],
    }
    mrn_response = client.post(
        "/api/v1/module-forms/inventory/material-receipt-notes",
        json={"payload": mrn_payload},
    )
    assert mrn_response.status_code == 201, mrn_response.text
    mrn = mrn_response.json()
    assert mrn["payload"]["vendorInvoiceNumber"] == "VIN-1"
    assert mrn["payload"]["address"] == "Edited MRN Address"
    assert mrn["payload"]["purchaseOrderNumber"] == 1
    assert mrn["payload"]["total"] == 30
    assert len(mrn["payload"]["items"]) == 2

    update_response = client.put(
        f"/api/v1/module-forms/inventory/gate-entries/{gate['id']}",
        json={
            "payload": {
                **gate_payload,
                "items": [{"item": "1", "quantity": "3", "rate": "7"}],
            }
        },
    )
    assert update_response.status_code == 200, update_response.text
    updated = update_response.json()
    assert updated["payload"]["total"] == 21
    assert len(updated["payload"]["items"]) == 1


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
                "items": [{"item": "1", "quantity": "3"}],
                "total": "30",
                "creation": "Yes",
                "approved": "No",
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
    assert len(record["payload"]["items"]) == 1

    with sessions() as db:
        table = _table("inventory_indents", db.get_bind())
        saved = db.execute(
            select(table).where(table.c.id == record["id"])
        ).mappings().one()
        assert saved["indent_no"] == record["payload"]["indentNumber"]
        assert before <= saved["indent_date"] <= after


def test_quotation_number_is_generated_when_blank_and_editable(
    module_forms_client_and_session,
) -> None:
    client, _ = module_forms_client_and_session
    base_payload = {
        "quotationDate": "2026-12-22",
        "customer": "1",
        "items": [{"item": "1", "quantity": "2", "rate": "100", "amount": "200"}],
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
    assert manual.status_code == 201, manual.text
    assert manual.json()["payload"]["quotationNumber"] == "QT-MANUAL"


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
        db.add(passbook)
        db.commit()
        passbook_id = passbook.id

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
