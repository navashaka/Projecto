"""Merge the Attendance fields migration with the existing schema revisions."""

from alembic import op

revision = "20261209_merge_attendance_and_schema"
down_revision = (
    "20261207_gen_not_null",
    "20261208_hr_attendance_fields",
)
branch_labels = None
depends_on = None


def upgrade() -> None:
    statements = (
        "ALTER TABLE inventory_indents ADD COLUMN IF NOT EXISTS indent_time TIME",
        "ALTER TABLE inventory_indent_items ADD COLUMN IF NOT EXISTS item_name VARCHAR(300)",
        "ALTER TABLE inventory_indent_items ADD COLUMN IF NOT EXISTS product VARCHAR(300)",
        "ALTER TABLE inventory_indent_items ADD COLUMN IF NOT EXISTS item_description VARCHAR(500)",
        (
            "UPDATE inventory_indent_items SET product = COALESCE("
            "product, item_name, "
            "(SELECT name FROM inventory_stock_items "
            "WHERE inventory_stock_items.id = inventory_indent_items.stock_item_id), "
            "'') WHERE product IS NULL"
        ),
        (
            "UPDATE inventory_indent_items SET item_description = "
            "COALESCE(item_description, product, '') "
            "WHERE item_description IS NULL"
        ),
        "ALTER TABLE inventory_indent_items ALTER COLUMN product SET NOT NULL",
        "ALTER TABLE inventory_indent_items ALTER COLUMN item_description SET NOT NULL",
        "ALTER TABLE inventory_indent_items ALTER COLUMN stock_item_id DROP NOT NULL",
        "ALTER TABLE inventory_gate_entry_items ADD COLUMN IF NOT EXISTS item_name VARCHAR(300)",
        (
            "UPDATE inventory_gate_entry_items SET item_name = "
            "(SELECT name FROM inventory_stock_items "
            "WHERE inventory_stock_items.id = inventory_gate_entry_items.stock_item_id) "
            "WHERE item_name IS NULL"
        ),
        "ALTER TABLE inventory_gate_entry_items ALTER COLUMN stock_item_id DROP NOT NULL",
        "ALTER TABLE inventory_material_receipt_notes ADD COLUMN IF NOT EXISTS gst NUMERIC(15, 2) NOT NULL DEFAULT 0",
        "ALTER TABLE inventory_material_receipt_notes ADD COLUMN IF NOT EXISTS grand_total NUMERIC(15, 2) NOT NULL DEFAULT 0",
        "ALTER TABLE inventory_material_receipt_note_items ADD COLUMN IF NOT EXISTS item_name VARCHAR(300)",
        "ALTER TABLE inventory_material_receipt_note_items ADD COLUMN IF NOT EXISTS gst NUMERIC(5, 2) NOT NULL DEFAULT 0",
        "ALTER TABLE inventory_material_receipt_note_items ADD COLUMN IF NOT EXISTS total_amount NUMERIC(15, 2) NOT NULL DEFAULT 0",
        (
            "UPDATE inventory_material_receipt_note_items SET item_name = "
            "(SELECT name FROM inventory_stock_items "
            "WHERE inventory_stock_items.id = inventory_material_receipt_note_items.stock_item_id) "
            "WHERE item_name IS NULL"
        ),
        "ALTER TABLE inventory_material_receipt_note_items ALTER COLUMN stock_item_id DROP NOT NULL",
        "ALTER TABLE inventory_delivery_challan_items ADD COLUMN IF NOT EXISTS item_name VARCHAR(300)",
        (
            "UPDATE inventory_delivery_challan_items SET item_name = "
            "(SELECT name FROM inventory_stock_items "
            "WHERE inventory_stock_items.id = inventory_delivery_challan_items.stock_item_id) "
            "WHERE item_name IS NULL"
        ),
        "ALTER TABLE inventory_delivery_challan_items ALTER COLUMN stock_item_id DROP NOT NULL",
        "ALTER TABLE inventory_delivery_challan_inward_items ADD COLUMN IF NOT EXISTS item_name VARCHAR(300)",
        (
            "UPDATE inventory_delivery_challan_inward_items SET item_name = "
            "(SELECT name FROM inventory_stock_items "
            "WHERE inventory_stock_items.id = inventory_delivery_challan_inward_items.stock_item_id) "
            "WHERE item_name IS NULL"
        ),
        "ALTER TABLE inventory_delivery_challan_inward_items ALTER COLUMN stock_item_id DROP NOT NULL",
        "ALTER TABLE inventory_delivery_challan_inwards ADD COLUMN IF NOT EXISTS district VARCHAR(100)",
        "ALTER TABLE inventory_goods_issue_items ADD COLUMN IF NOT EXISTS item_name VARCHAR(300)",
        "ALTER TABLE inventory_goods_issue_items ADD COLUMN IF NOT EXISTS item_description VARCHAR(500)",
        (
            "UPDATE inventory_goods_issue_items SET item_name = "
            "(SELECT name FROM inventory_stock_items "
            "WHERE inventory_stock_items.id = inventory_goods_issue_items.stock_item_id) "
            "WHERE item_name IS NULL"
        ),
        "ALTER TABLE inventory_goods_issue_items ALTER COLUMN stock_item_id DROP NOT NULL",
        "ALTER TABLE inventory_goods_issue_sale_items ADD COLUMN IF NOT EXISTS item_name VARCHAR(300)",
        "ALTER TABLE inventory_goods_issue_sale_items ADD COLUMN IF NOT EXISTS description VARCHAR(500)",
        "ALTER TABLE inventory_goods_issue_sale_items ADD COLUMN IF NOT EXISTS rate NUMERIC(15, 2)",
        "ALTER TABLE inventory_goods_issue_sale_items ADD COLUMN IF NOT EXISTS amount NUMERIC(15, 2)",
        "ALTER TABLE inventory_goods_issue_sale_items ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(5, 2)",
        "ALTER TABLE inventory_goods_issue_sale_items ADD COLUMN IF NOT EXISTS hsn VARCHAR(50)",
        "ALTER TABLE inventory_goods_issue_sale_items ADD COLUMN IF NOT EXISTS uom VARCHAR(100)",
        (
            "UPDATE inventory_goods_issue_sale_items SET item_name = "
            "(SELECT name FROM inventory_stock_items "
            "WHERE inventory_stock_items.id = inventory_goods_issue_sale_items.stock_item_id) "
            "WHERE item_name IS NULL"
        ),
        "ALTER TABLE inventory_goods_issue_sale_items ALTER COLUMN stock_item_id DROP NOT NULL",
    )
    for statement in statements:
        op.execute(statement)


def downgrade() -> None:
    pass
