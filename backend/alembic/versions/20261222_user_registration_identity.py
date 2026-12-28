"""Add PAN and Aadhaar fields to user accounts."""

from alembic import op
import sqlalchemy as sa

revision = "20261222_user_registration_identity"
down_revision = "20261112_gl_transactions"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if not inspector.has_table("user_accounts"):
        from app.models.user import User

        User.__table__.create(bind=bind, checkfirst=True)
        return

    existing_columns = {
        column["name"] for column in inspector.get_columns("user_accounts")
    }
    if "pan_number" not in existing_columns:
        op.add_column(
            "user_accounts",
            sa.Column("pan_number", sa.String(length=10), nullable=True),
        )
    if "aadhaar_number" not in existing_columns:
        op.add_column(
            "user_accounts",
            sa.Column("aadhaar_number", sa.String(length=12), nullable=True),
        )


def downgrade() -> None:
    pass
