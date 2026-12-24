"""Additive schema columns required by the existing module forms."""

from alembic import op

revision = "20261207_form_schema_columns"
down_revision = "20261112_gl_transactions"
branch_labels = None
depends_on = None


def upgrade() -> None:
    statements = (
        "ALTER TABLE hr_user_enquiries ADD COLUMN IF NOT EXISTS street_number VARCHAR(50)",
        "ALTER TABLE hr_user_enquiries ADD COLUMN IF NOT EXISTS street_name VARCHAR(200)",
        "ALTER TABLE hr_user_enquiries ADD COLUMN IF NOT EXISTS city VARCHAR(100)",
        "ALTER TABLE hr_user_enquiries ADD COLUMN IF NOT EXISTS state VARCHAR(100)",
        "ALTER TABLE hr_user_enquiries ADD COLUMN IF NOT EXISTS country VARCHAR(100)",
        "ALTER TABLE hr_user_enquiries ADD COLUMN IF NOT EXISTS zip_code VARCHAR(20)",
        "ALTER TABLE hr_user_enquiries ADD COLUMN IF NOT EXISTS qualification_details JSON",
        "ALTER TABLE hr_user_enquiries ADD COLUMN IF NOT EXISTS employment_type VARCHAR(50)",
        "ALTER TABLE hr_user_enquiries ADD COLUMN IF NOT EXISTS current_working_from DATE",
        "ALTER TABLE hr_user_enquiries ADD COLUMN IF NOT EXISTS current_take_home VARCHAR(50)",
        "ALTER TABLE hr_user_enquiries ADD COLUMN IF NOT EXISTS previous_working_from DATE",
        "ALTER TABLE hr_user_enquiries ADD COLUMN IF NOT EXISTS previous_working_to DATE",
        "ALTER TABLE hr_user_enquiries ADD COLUMN IF NOT EXISTS previous_take_home VARCHAR(50)",
        "ALTER TABLE hr_user_enquiries ADD COLUMN IF NOT EXISTS previous_employment_details JSON",
        "ALTER TABLE purchase_vendor_creation ADD COLUMN IF NOT EXISTS bank_name VARCHAR(150)",
        "ALTER TABLE purchase_vendor_creation ADD COLUMN IF NOT EXISTS bank_details TEXT",
        "ALTER TABLE purchase_vendor_creation ADD COLUMN IF NOT EXISTS msme_details TEXT",
        "ALTER TABLE inventory_gate_entries ADD COLUMN IF NOT EXISTS street_no VARCHAR(50)",
        "ALTER TABLE inventory_gate_entries ADD COLUMN IF NOT EXISTS street_name VARCHAR(200)",
        "ALTER TABLE inventory_gate_entries ADD COLUMN IF NOT EXISTS city VARCHAR(100)",
        "ALTER TABLE inventory_gate_entries ADD COLUMN IF NOT EXISTS state VARCHAR(100)",
        "ALTER TABLE inventory_gate_entries ADD COLUMN IF NOT EXISTS zip_code VARCHAR(20)",
        "ALTER TABLE inventory_gate_entries ADD COLUMN IF NOT EXISTS country VARCHAR(100)",
        "ALTER TABLE inventory_material_receipt_notes ADD COLUMN IF NOT EXISTS street_no VARCHAR(50)",
        "ALTER TABLE inventory_material_receipt_notes ADD COLUMN IF NOT EXISTS street_name VARCHAR(200)",
        "ALTER TABLE inventory_material_receipt_notes ADD COLUMN IF NOT EXISTS city VARCHAR(100)",
        "ALTER TABLE inventory_material_receipt_notes ADD COLUMN IF NOT EXISTS state VARCHAR(100)",
        "ALTER TABLE inventory_material_receipt_notes ADD COLUMN IF NOT EXISTS zip_code VARCHAR(20)",
        "ALTER TABLE inventory_material_receipt_notes ADD COLUMN IF NOT EXISTS country VARCHAR(100)",
        "ALTER TABLE inventory_delivery_challan_inwards ADD COLUMN IF NOT EXISTS street_no VARCHAR(50)",
        "ALTER TABLE inventory_delivery_challan_inwards ADD COLUMN IF NOT EXISTS street_name VARCHAR(200)",
        "ALTER TABLE inventory_delivery_challan_inwards ADD COLUMN IF NOT EXISTS city VARCHAR(100)",
        "ALTER TABLE inventory_delivery_challan_inwards ADD COLUMN IF NOT EXISTS state VARCHAR(100)",
        "ALTER TABLE inventory_delivery_challan_inwards ADD COLUMN IF NOT EXISTS zip_code VARCHAR(20)",
        "ALTER TABLE inventory_delivery_challan_inwards ADD COLUMN IF NOT EXISTS country VARCHAR(100)",
        "ALTER TABLE inventory_stock_items ADD COLUMN IF NOT EXISTS hsn_sac_type VARCHAR(10)",
        "ALTER TABLE inventory_stock_items ADD COLUMN IF NOT EXISTS description VARCHAR(500)",
        "ALTER TABLE inventory_stock_items ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(5, 2)",
        "ALTER TABLE inventory_stock_items ADD COLUMN IF NOT EXISTS bom JSONB",
        "ALTER TABLE inventory_indents ADD COLUMN IF NOT EXISTS total NUMERIC(15, 2) NOT NULL DEFAULT 0",
        "ALTER TABLE inventory_indents ADD COLUMN IF NOT EXISTS creation BOOLEAN NOT NULL DEFAULT TRUE",
        "ALTER TABLE inventory_indents ADD COLUMN IF NOT EXISTS approved BOOLEAN NOT NULL DEFAULT FALSE",
        "ALTER TABLE inventory_gate_entries ADD COLUMN IF NOT EXISTS vendor_id INTEGER",
        "ALTER TABLE inventory_gate_entries ADD COLUMN IF NOT EXISTS vendor_address VARCHAR(500)",
        "ALTER TABLE inventory_gate_entries ADD COLUMN IF NOT EXISTS total NUMERIC(15, 2) NOT NULL DEFAULT 0",
        "ALTER TABLE inventory_gate_entries ADD COLUMN IF NOT EXISTS creation BOOLEAN NOT NULL DEFAULT TRUE",
        "ALTER TABLE inventory_gate_entry_items ADD COLUMN IF NOT EXISTS amount NUMERIC(15, 2) NOT NULL DEFAULT 0",
        "ALTER TABLE inventory_material_receipt_notes ADD COLUMN IF NOT EXISTS gate_entry_date DATE",
        "ALTER TABLE inventory_material_receipt_notes ADD COLUMN IF NOT EXISTS gate_entry_time TIME",
        "ALTER TABLE inventory_material_receipt_notes ADD COLUMN IF NOT EXISTS purchase_order_id INTEGER",
        "ALTER TABLE inventory_material_receipt_notes ADD COLUMN IF NOT EXISTS vendor_address VARCHAR(500)",
        "ALTER TABLE inventory_material_receipt_notes ADD COLUMN IF NOT EXISTS total NUMERIC(15, 2) NOT NULL DEFAULT 0",
        "ALTER TABLE inventory_material_receipt_notes ADD COLUMN IF NOT EXISTS creation BOOLEAN NOT NULL DEFAULT TRUE",
        "ALTER TABLE inventory_material_receipt_notes ADD COLUMN IF NOT EXISTS checked BOOLEAN NOT NULL DEFAULT FALSE",
        "ALTER TABLE inventory_material_receipt_notes ADD COLUMN IF NOT EXISTS approved BOOLEAN NOT NULL DEFAULT FALSE",
        "ALTER TABLE inventory_material_receipt_note_items ADD COLUMN IF NOT EXISTS fg_product_id INTEGER",
        "ALTER TABLE inventory_material_receipt_note_items ADD COLUMN IF NOT EXISTS amount NUMERIC(15, 2) NOT NULL DEFAULT 0",
        "ALTER TABLE inventory_delivery_challans ADD COLUMN IF NOT EXISTS total NUMERIC(15, 2) NOT NULL DEFAULT 0",
        "ALTER TABLE inventory_delivery_challans ADD COLUMN IF NOT EXISTS gst NUMERIC(15, 2) NOT NULL DEFAULT 0",
        "ALTER TABLE inventory_delivery_challans ADD COLUMN IF NOT EXISTS grand_total NUMERIC(15, 2) NOT NULL DEFAULT 0",
        "ALTER TABLE inventory_delivery_challans ADD COLUMN IF NOT EXISTS creation BOOLEAN NOT NULL DEFAULT TRUE",
        "ALTER TABLE inventory_delivery_challans ADD COLUMN IF NOT EXISTS checked BOOLEAN NOT NULL DEFAULT FALSE",
        "ALTER TABLE inventory_delivery_challans ADD COLUMN IF NOT EXISTS approved BOOLEAN NOT NULL DEFAULT FALSE",
        "ALTER TABLE inventory_delivery_challan_items ADD COLUMN IF NOT EXISTS amount NUMERIC(15, 2) NOT NULL DEFAULT 0",
        "ALTER TABLE inventory_delivery_challan_inwards ADD COLUMN IF NOT EXISTS job_worker_id INTEGER",
        "ALTER TABLE inventory_delivery_challan_inwards ADD COLUMN IF NOT EXISTS vendor_address VARCHAR(500)",
        "ALTER TABLE inventory_delivery_challan_inwards ADD COLUMN IF NOT EXISTS total NUMERIC(15, 2) NOT NULL DEFAULT 0",
        "ALTER TABLE inventory_delivery_challan_inwards ADD COLUMN IF NOT EXISTS gst NUMERIC(15, 2) NOT NULL DEFAULT 0",
        "ALTER TABLE inventory_delivery_challan_inwards ADD COLUMN IF NOT EXISTS grand_total NUMERIC(15, 2) NOT NULL DEFAULT 0",
        "ALTER TABLE inventory_delivery_challan_inwards ADD COLUMN IF NOT EXISTS creation BOOLEAN NOT NULL DEFAULT TRUE",
        "ALTER TABLE inventory_delivery_challan_inwards ADD COLUMN IF NOT EXISTS checked BOOLEAN NOT NULL DEFAULT FALSE",
        "ALTER TABLE inventory_delivery_challan_inwards ADD COLUMN IF NOT EXISTS approved BOOLEAN NOT NULL DEFAULT FALSE",
        "ALTER TABLE inventory_delivery_challan_inward_items ADD COLUMN IF NOT EXISTS amount NUMERIC(15, 2) NOT NULL DEFAULT 0",
        "ALTER TABLE inventory_unit_of_measures ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE inventory_stock_groups ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE inventory_stock_items ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE inventory_indents ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE inventory_gate_entries ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE inventory_material_receipt_notes ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE inventory_delivery_challans ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE inventory_delivery_challan_inwards ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE inventory_goods_issues ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE inventory_goods_issue_sales ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE ar_customers ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE ar_quotations ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE ar_proforma_invoices ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE ar_invoices ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE ar_tax_invoices ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE ar_invoice_items ADD COLUMN IF NOT EXISTS item_name VARCHAR(250)",
        "ALTER TABLE ar_proforma_invoice_items ADD COLUMN IF NOT EXISTS item_name VARCHAR(250)",
        "ALTER TABLE ar_tax_invoice_items ADD COLUMN IF NOT EXISTS item_name VARCHAR(250)",
        "ALTER TABLE ar_invoices ADD COLUMN IF NOT EXISTS consignee_customer_id BIGINT REFERENCES ar_customers(id) ON DELETE SET NULL",
        "ALTER TABLE ar_proforma_invoices ADD COLUMN IF NOT EXISTS consignee_customer_id BIGINT REFERENCES ar_customers(id) ON DELETE SET NULL",
        "ALTER TABLE gl_tax_types ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE gl_groups ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE gl_accounts ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE gl_hsn_master ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE gl_sac_master ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE gl_bank_accounts ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE gl_cheque_ranges ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE gl_od_limits ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE gl_secured_loans ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE gl_unsecured_loans ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE gl_sundry_creditors ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE gl_sundry_debtors ADD COLUMN IF NOT EXISTS form_payload JSONB NOT NULL DEFAULT '{}'::jsonb",
        "ALTER TABLE purchase_quotation_comparison ADD COLUMN IF NOT EXISTS validity_till DATE",
        "ALTER TABLE purchase_advance_requisition ADD COLUMN IF NOT EXISTS priority VARCHAR(20)",
        "ALTER TABLE purchase_advance_requisition ADD COLUMN IF NOT EXISTS pay_by DATE",
    )
    for statement in statements:
        op.execute(statement)

    constraints = (
        (
            "inventory_indents_department_id_fkey",
            "inventory_indents",
            "department_id",
            "hr_designations",
            "id",
            "NO ACTION",
        ),
        (
            "inventory_gate_entries_vendor_id_fkey",
            "inventory_gate_entries",
            "vendor_id",
            "purchase_vendor_creation",
            "id",
            "NO ACTION",
        ),
        (
            "inventory_material_receipt_notes_purchase_order_id_fkey",
            "inventory_material_receipt_notes",
            "purchase_order_id",
            "purchase_order",
            "id",
            "NO ACTION",
        ),
        (
            "inventory_material_receipt_note_items_fg_product_id_fkey",
            "inventory_material_receipt_note_items",
            "fg_product_id",
            "inventory_stock_items",
            "id",
            "SET NULL",
        ),
        (
            "inventory_delivery_challan_inwards_job_worker_id_fkey",
            "inventory_delivery_challan_inwards",
            "job_worker_id",
            "purchase_vendor_creation",
            "id",
            "NO ACTION",
        ),
    )
    for constraint_name, table_name, column_name, referenced_table, referenced_column, delete_rule in constraints:
        op.execute(
            f"""
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = '{constraint_name}'
                ) THEN
                    ALTER TABLE {table_name}
                    ADD CONSTRAINT {constraint_name}
                    FOREIGN KEY ({column_name})
                    REFERENCES {referenced_table} ({referenced_column})
                    ON DELETE {delete_rule}
                    NOT VALID;
                END IF;

                IF NOT EXISTS (
                    SELECT 1
                    FROM {table_name} source
                    LEFT JOIN {referenced_table} referenced
                        ON referenced.{referenced_column} = source.{column_name}
                    WHERE source.{column_name} IS NOT NULL
                        AND referenced.{referenced_column} IS NULL
                ) THEN
                    ALTER TABLE {table_name}
                    VALIDATE CONSTRAINT {constraint_name};
                END IF;
            END $$;
            """
        )


def downgrade() -> None:
    pass
