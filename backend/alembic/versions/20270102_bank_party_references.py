"""Add customer and employee references to bank transaction items."""

import sqlalchemy as sa
from alembic import op

revision = "20270102_bank_party_references"
down_revision = "20261228_user_account_identity"
branch_labels = None
depends_on = None


def _add_party_reference(
    table_name: str,
    column_name: str,
    target_table: str,
    constraint_name: str,
) -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if not inspector.has_table(table_name):
        return
    if not inspector.has_table(target_table):
        raise RuntimeError(
            f"Cannot add {table_name}.{column_name}: "
            f"referenced table {target_table} does not exist."
        )

    existing_columns = {
        column["name"] for column in inspector.get_columns(table_name)
    }
    if column_name not in existing_columns:
        op.add_column(
            table_name,
            sa.Column(
                column_name,
                sa.Integer()
                if target_table == "hr_candidate_enquiry"
                else sa.BigInteger(),
                nullable=True,
            ),
        )

    foreign_keys = {
        foreign_key["name"]
        for foreign_key in sa.inspect(bind).get_foreign_keys(table_name)
    }
    if constraint_name not in foreign_keys:
        op.create_foreign_key(
            constraint_name,
            table_name,
            target_table,
            [column_name],
            ["id"],
            ondelete="RESTRICT",
        )


def upgrade() -> None:
    _add_party_reference(
        "bank_receipt_items",
        "payer_customer_id",
        "ar_customers",
        "fk_bank_receipt_items_payer_customer",
    )
    _add_party_reference(
        "bank_receipt_items",
        "payer_employee_id",
        "hr_candidate_enquiry",
        "fk_bank_receipt_items_payer_employee",
    )
    _add_party_reference(
        "bank_payment_items",
        "recipient_customer_id",
        "ar_customers",
        "fk_bank_payment_items_recipient_customer",
    )
    _add_party_reference(
        "bank_payment_items",
        "recipient_employee_id",
        "hr_candidate_enquiry",
        "fk_bank_payment_items_recipient_employee",
    )

    for table_name, constraint_name, expression in (
        (
            "bank_receipt_items",
            "ck_bank_receipt_item_single_party",
            "payer_customer_id IS NULL OR payer_employee_id IS NULL",
        ),
        (
            "bank_payment_items",
            "ck_bank_payment_item_single_party",
            "recipient_customer_id IS NULL OR recipient_employee_id IS NULL",
        ),
    ):
        inspector = sa.inspect(op.get_bind())
        if not inspector.has_table(table_name):
            continue
        existing_constraints = {
            constraint["name"]
            for constraint in inspector.get_check_constraints(table_name)
        }
        columns = {
            column["name"] for column in inspector.get_columns(table_name)
        }
        reference_columns = (
            {"payer_customer_id", "payer_employee_id"}
            if table_name == "bank_receipt_items"
            else {"recipient_customer_id", "recipient_employee_id"}
        )
        if (
            constraint_name not in existing_constraints
            and reference_columns <= columns
        ):
            op.create_check_constraint(
                constraint_name,
                table_name,
                expression,
            )


def downgrade() -> None:
    pass