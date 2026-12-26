"""Allow Goods Issue (Sale) items without a cost element."""

from alembic import op

revision = "20261226_goods_issue_sale_optional_cost_element"
down_revision = "20261209_merge_attendance_and_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        "ALTER TABLE inventory_goods_issue_sale_items "
        "ALTER COLUMN cost_element_id DROP NOT NULL"
    )


def downgrade() -> None:
    op.execute(
        "ALTER TABLE inventory_goods_issue_sale_items "
        "ALTER COLUMN cost_element_id SET NOT NULL"
    )
