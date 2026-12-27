"""Align persisted workflow item and PDF-path fields with the ORM models."""

from alembic import op

revision = "20261227_ar_workflow_detail_schema_alignment"
down_revision = "20261227_ar_production_goods_workflow"
branch_labels = None
depends_on = None


def upgrade() -> None:
    statements = (
        (
            "ALTER TABLE ar_proforma_invoices "
            "ADD COLUMN IF NOT EXISTS other_terms_pdf_path TEXT"
        ),
        (
            "ALTER TABLE inventory_goods_issue_sale_items "
            "ADD COLUMN IF NOT EXISTS item_name VARCHAR(300)"
        ),
        (
            "ALTER TABLE inventory_goods_issue_sale_items "
            "ADD COLUMN IF NOT EXISTS description VARCHAR(500)"
        ),
        (
            "ALTER TABLE inventory_goods_issue_sale_items "
            "ADD COLUMN IF NOT EXISTS rate NUMERIC(15, 2)"
        ),
        (
            "ALTER TABLE inventory_goods_issue_sale_items "
            "ADD COLUMN IF NOT EXISTS amount NUMERIC(15, 2)"
        ),
        (
            "ALTER TABLE inventory_goods_issue_sale_items "
            "ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(5, 2)"
        ),
        (
            "ALTER TABLE inventory_goods_issue_sale_items "
            "ADD COLUMN IF NOT EXISTS hsn VARCHAR(50)"
        ),
        (
            "ALTER TABLE inventory_goods_issue_sale_items "
            "ADD COLUMN IF NOT EXISTS uom VARCHAR(100)"
        ),
        (
            "ALTER TABLE inventory_goods_issue_sale_items "
            "ALTER COLUMN stock_item_id DROP NOT NULL"
        ),
    )
    for statement in statements:
        op.execute(statement)


def downgrade() -> None:
    raise RuntimeError(
        "This additive migration is intentionally irreversible to preserve data."
    )
