"""Add organization registration details to BasicRegistration."""

from alembic import op
import sqlalchemy as sa

revision = "20261224_basic_registration_org_details"
down_revision = "20261223_basic_registration"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if not inspector.has_table("BasicRegistration"):
        from app.models.basic_registration import BasicRegistration

        BasicRegistration.__table__.create(bind=bind, checkfirst=True)
        return

    columns = {
        column["name"]: column for column in inspector.get_columns("BasicRegistration")
    }
    if "organization_name" not in columns:
        op.add_column(
            "BasicRegistration",
            sa.Column("organization_name", sa.String(length=200), nullable=True),
        )
        bind.execute(
            sa.text(
                'UPDATE "BasicRegistration" '
                "SET organization_name = username WHERE organization_name IS NULL"
            )
        )
        op.alter_column(
            "BasicRegistration",
            "organization_name",
            existing_type=sa.String(length=200),
            nullable=False,
        )

    for column_name, length in (
        ("authorized_person", 200),
        ("mobile_number", 10),
    ):
        if column_name not in columns:
            op.add_column(
                "BasicRegistration",
                sa.Column(column_name, sa.String(length=length), nullable=True),
            )

    if "aadhaar_number" in columns and not columns["aadhaar_number"]["nullable"]:
        op.alter_column(
            "BasicRegistration",
            "aadhaar_number",
            existing_type=sa.String(length=12),
            nullable=True,
        )

    unique_constraints = inspector.get_unique_constraints("BasicRegistration")
    has_organization_name_unique = any(
        constraint["column_names"] == ["organization_name"]
        for constraint in unique_constraints
    )
    if not has_organization_name_unique:
        op.create_unique_constraint(
            "uq_basic_registration_organization_name",
            "BasicRegistration",
            ["organization_name"],
        )


def downgrade() -> None:
    pass
