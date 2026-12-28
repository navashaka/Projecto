"""Seed the requested GL default groups without replacing existing rows."""

from alembic import op
from sqlalchemy import text

revision = "20261228_gl_default_group_hierarchy"
down_revision = "20261227_ar_workflow_detail_schema_alignment"
branch_labels = None
depends_on = None

MAIN_GROUPS = (
    "Capital Account",
    "Loans (Liability)",
    "Current Liabilities",
    "Fixed Assets",
    "Current Assets",
    "Misc. Expenses (ASSET)",
    "Branch / Divisions",
    "Sales Accounts",
    "Direct Incomes",
    "Indirect Incomes",
    "Purchase Accounts",
    "Direct Expenses",
    "Indirect Expenses",
)

SUBGROUPS = (
    ("Reserves & Surplus", "Capital Account"),
    ("Bank OCC Account / OD Account / CC Account", "Loans (Liability)"),
    ("Secured Loans", "Loans (Liability)"),
    ("Unsecured Loans", "Loans (Liability)"),
    ("Duties & Taxes", "Current Liabilities"),
    ("Provisions", "Current Liabilities"),
    ("Sundry Creditors", "Current Liabilities"),
    ("Bank Accounts", "Current Assets"),
    ("Cash-in-Hand", "Current Assets"),
    ("Deposits (Asset)", "Current Assets"),
    ("Loans & Advances (Asset)", "Current Assets"),
    ("Stock-in-Hand", "Current Assets"),
    ("Sundry Debtors", "Current Assets"),
    ("Investments", "Current Assets"),
)


def _insert_group(name: str, parent_name: str | None) -> None:
    if parent_name is None:
        op.get_bind().execute(
            text(
                """
                INSERT INTO gl_groups (name, parent_group_id, is_default)
                SELECT CAST(:name AS VARCHAR(150)), NULL, TRUE
                WHERE NOT EXISTS (
                    SELECT 1 FROM gl_groups
                    WHERE lower(name) = lower(CAST(:name AS VARCHAR))
                )
                """
            ),
            {"name": name},
        )
        return

    op.get_bind().execute(
        text(
            """
            INSERT INTO gl_groups (name, parent_group_id, is_default)
            SELECT CAST(:name AS VARCHAR(150)), parent.id, TRUE
            FROM gl_groups AS parent
            WHERE lower(parent.name) = lower(CAST(:parent_name AS VARCHAR))
              AND parent.id = (
                  SELECT MIN(id) FROM gl_groups
                  WHERE lower(name) = lower(CAST(:parent_name AS VARCHAR))
              )
              AND NOT EXISTS (
                  SELECT 1 FROM gl_groups
                  WHERE lower(name) = lower(CAST(:name AS VARCHAR))
              )
            """
        ),
        {"name": name, "parent_name": parent_name},
    )


def upgrade() -> None:
    for name in MAIN_GROUPS:
        _insert_group(name, None)

    for name, parent_name in SUBGROUPS:
        _insert_group(name, parent_name)

    op.get_bind().execute(
        text(
            """
            UPDATE gl_groups AS child
            SET parent_group_id = parent.id
            FROM gl_groups AS parent
            WHERE lower(child.name) = lower(CAST(:child_name AS VARCHAR))
              AND child.is_default = TRUE
              AND lower(parent.name) = lower(CAST(:parent_name AS VARCHAR))
              AND parent.id = (
                  SELECT MIN(id) FROM gl_groups
                  WHERE lower(name) = lower(CAST(:parent_name AS VARCHAR))
              )
              AND child.parent_group_id IS DISTINCT FROM parent.id
            """
        ),
        {
            "child_name": "Sundry Creditors",
            "parent_name": "Current Liabilities",
        },
    )
    op.get_bind().execute(
        text(
            """
            UPDATE gl_groups AS child
            SET parent_group_id = parent.id
            FROM gl_groups AS parent
            WHERE lower(child.name) = lower(:child_name)
              AND child.is_default = TRUE
              AND lower(parent.name) = lower(:parent_name)
              AND parent.id = (
                  SELECT MIN(id) FROM gl_groups
                  WHERE lower(name) = lower(:parent_name)
              )
              AND child.parent_group_id IS DISTINCT FROM parent.id
            """
        ),
        {
            "child_name": "Sundry Debtors",
            "parent_name": "Current Assets",
        },
    )


def downgrade() -> None:
    pass
