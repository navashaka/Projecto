"""Match generated inventory number nullability to the ORM models."""

from alembic import op

revision = "20261207_gen_not_null"
down_revision = "20261207_sync_id_sequences"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        "ALTER TABLE inventory_gate_entries "
        "ALTER COLUMN gate_entry_no SET NOT NULL"
    )
    op.execute(
        "ALTER TABLE inventory_delivery_challans "
        "ALTER COLUMN delivery_challan_no SET NOT NULL"
    )
    op.execute(
        "ALTER TABLE inventory_delivery_challan_inwards "
        "ALTER COLUMN delivery_challan_no SET NOT NULL"
    )


def downgrade() -> None:
    pass
