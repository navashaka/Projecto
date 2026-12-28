"""Create the BasicRegistration table."""

from alembic import op
import sqlalchemy as sa

revision = "20261223_basic_registration"
down_revision = "20261222_user_registration_identity"
branch_labels = None
depends_on = None


def upgrade() -> None:
    if sa.inspect(op.get_bind()).has_table("BasicRegistration"):
        return

    op.create_table(
        "BasicRegistration",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("username", sa.String(length=200), nullable=False, unique=True),
        sa.Column("email", sa.String(length=320), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(length=256), nullable=False),
        sa.Column("pan_number", sa.String(length=10), nullable=False),
        sa.Column("aadhaar_number", sa.String(length=12), nullable=False),
    )


def downgrade() -> None:
    pass
