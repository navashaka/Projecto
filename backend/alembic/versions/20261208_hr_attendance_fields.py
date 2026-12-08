"""Persist the complete monthly attendance form in the existing table."""

from alembic import op

revision = "20261208_hr_attendance_fields"
down_revision = "20261112_gl_transactions"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        "ALTER TABLE hr_attendance "
        "ADD COLUMN IF NOT EXISTS employee_name VARCHAR(200)"
    )
    op.execute(
        "ALTER TABLE hr_attendance "
        "ADD COLUMN IF NOT EXISTS net_payable_days NUMERIC(5, 2)"
    )
    op.execute(
        "ALTER TABLE hr_attendance "
        "ADD COLUMN IF NOT EXISTS cost_item VARCHAR(200)"
    )
    op.execute(
        "ALTER TABLE hr_attendance "
        "ADD COLUMN IF NOT EXISTS cost_item_1 VARCHAR(200)"
    )


def downgrade() -> None:
    pass
