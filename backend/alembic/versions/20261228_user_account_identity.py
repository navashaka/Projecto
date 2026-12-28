"""Add missing identity columns to user accounts."""

from alembic import op
import sqlalchemy as sa

revision = "20261228_user_account_identity"
down_revision = "20261228_hr_employee_code_seq"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if not inspector.has_table("user_accounts"):
        return

    existing_columns = {
        column["name"] for column in inspector.get_columns("user_accounts")
    }
    for column_name, length in (("pan_number", 10), ("aadhaar_number", 12)):
        if column_name not in existing_columns:
            op.add_column(
                "user_accounts",
                sa.Column(column_name, sa.String(length=length), nullable=True),
            )


def downgrade() -> None:
    pass
