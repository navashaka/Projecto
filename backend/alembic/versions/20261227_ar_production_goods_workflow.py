"""Add fields and links required by the AR to Inventory workflow."""

from alembic import op

revision = "20261227_ar_production_goods_workflow"
down_revision = "20261226_goods_issue_sale_optional_cost_element"
branch_labels = None
depends_on = None


def upgrade() -> None:
    statements = (
        "ALTER TABLE ar_quotation_items ADD COLUMN IF NOT EXISTS item_specification TEXT",
        "ALTER TABLE ar_quotation_items ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(6, 3)",
        "ALTER TABLE ar_quotation_items ADD COLUMN IF NOT EXISTS gst NUMERIC(14, 2)",
        "ALTER TABLE ar_quotation_items ADD COLUMN IF NOT EXISTS total_amount NUMERIC(14, 2)",
        "ALTER TABLE ar_quotations ADD COLUMN IF NOT EXISTS other_terms_conditions TEXT",
        "ALTER TABLE ar_proforma_invoices ADD COLUMN IF NOT EXISTS other_terms_conditions TEXT",
        "ALTER TABLE ar_invoices ADD COLUMN IF NOT EXISTS goods_issue_sale_id BIGINT",
        "ALTER TABLE ar_invoices ADD COLUMN IF NOT EXISTS other_terms_conditions TEXT",
        "ALTER TABLE ar_invoices ALTER COLUMN invoice_type DROP NOT NULL",
        "ALTER TABLE inventory_goods_issue_sales ADD COLUMN IF NOT EXISTS goods_issue_no VARCHAR(50)",
        "ALTER TABLE inventory_goods_issue_sales ADD COLUMN IF NOT EXISTS goods_issue_datetime TIMESTAMP",
        "UPDATE inventory_goods_issue_sales SET goods_issue_no = 'GIS-' || lpad(id::text, 6, '0') WHERE goods_issue_no IS NULL",
        "UPDATE inventory_goods_issue_sales SET goods_issue_datetime = created_at WHERE goods_issue_datetime IS NULL",
        "CREATE UNIQUE INDEX IF NOT EXISTS uq_inventory_goods_issue_sales_goods_issue_no ON inventory_goods_issue_sales (goods_issue_no) WHERE goods_issue_no IS NOT NULL",
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'ar_invoices_goods_issue_sale_id_fkey'
            ) THEN
                ALTER TABLE ar_invoices
                ADD CONSTRAINT ar_invoices_goods_issue_sale_id_fkey
                FOREIGN KEY (goods_issue_sale_id)
                REFERENCES inventory_goods_issue_sales (id)
                ON DELETE SET NULL NOT VALID;
            END IF;
            IF NOT EXISTS (
                SELECT 1
                FROM ar_invoices source
                LEFT JOIN inventory_goods_issue_sales issue
                    ON issue.id = source.goods_issue_sale_id
                WHERE source.goods_issue_sale_id IS NOT NULL
                    AND issue.id IS NULL
            ) THEN
                ALTER TABLE ar_invoices
                VALIDATE CONSTRAINT ar_invoices_goods_issue_sale_id_fkey;
            END IF;
        END $$;
        """,
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'inventory_goods_issue_sales_sale_order_id_fkey'
            ) THEN
                ALTER TABLE inventory_goods_issue_sales
                ADD CONSTRAINT inventory_goods_issue_sales_sale_order_id_fkey
                FOREIGN KEY (sale_order_id)
                REFERENCES ar_proforma_invoices (id)
                ON DELETE SET NULL NOT VALID;
            END IF;
            IF NOT EXISTS (
                SELECT 1
                FROM inventory_goods_issue_sales source
                LEFT JOIN ar_proforma_invoices invoice
                    ON invoice.id = source.sale_order_id
                WHERE source.sale_order_id IS NOT NULL
                    AND invoice.id IS NULL
            ) THEN
                ALTER TABLE inventory_goods_issue_sales
                VALIDATE CONSTRAINT inventory_goods_issue_sales_sale_order_id_fkey;
            END IF;
        END $$;
        """,
    )
    for statement in statements:
        op.execute(statement)


def downgrade() -> None:
    op.execute(
        "ALTER TABLE inventory_goods_issue_sales "
        "DROP CONSTRAINT IF EXISTS inventory_goods_issue_sales_sale_order_id_fkey"
    )
    op.execute(
        "ALTER TABLE ar_invoices "
        "DROP CONSTRAINT IF EXISTS ar_invoices_goods_issue_sale_id_fkey"
    )
    op.execute(
        "DROP INDEX IF EXISTS uq_inventory_goods_issue_sales_goods_issue_no"
    )
    op.execute(
        "ALTER TABLE inventory_goods_issue_sales "
        "DROP COLUMN IF EXISTS goods_issue_datetime, "
        "DROP COLUMN IF EXISTS goods_issue_no"
    )
    op.execute("ALTER TABLE ar_invoices DROP COLUMN IF EXISTS other_terms_conditions")
    op.execute("ALTER TABLE ar_invoices DROP COLUMN IF EXISTS goods_issue_sale_id")
    op.execute(
        "ALTER TABLE ar_proforma_invoices "
        "DROP COLUMN IF EXISTS other_terms_conditions"
    )
    op.execute(
        "ALTER TABLE ar_quotations "
        "DROP COLUMN IF EXISTS other_terms_conditions"
    )
    op.execute(
        "ALTER TABLE ar_quotation_items DROP COLUMN IF EXISTS item_specification"
    )
    op.execute(
        "ALTER TABLE ar_quotation_items "
        "DROP COLUMN IF EXISTS total_amount, "
        "DROP COLUMN IF EXISTS gst, "
        "DROP COLUMN IF EXISTS gst_rate"
    )
