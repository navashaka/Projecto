"""Add an optional account type to existing GL bank accounts."""

from alembic import op

revision = "20261228_gl_bank_account_type"
down_revision = "20261228_gl_default_group_hierarchy"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        "ALTER TABLE gl_bank_accounts "
        "ADD COLUMN IF NOT EXISTS account_type VARCHAR(50)"
    )


def downgrade() -> None:
    pass
