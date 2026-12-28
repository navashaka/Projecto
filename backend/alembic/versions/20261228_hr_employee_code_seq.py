"""Add a database sequence for generated HR employee codes."""

from alembic import op

revision = "20261228_hr_employee_code_seq"
down_revision = "20261228_gl_bank_account_type"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS hr_employee_code_sequence (
            id SERIAL PRIMARY KEY
        )
        """
    )
    op.execute(
        """
        INSERT INTO hr_employee_code_sequence (id)
        SELECT MAX(CAST(SUBSTRING(payload ->> 'employeeCode' FROM 4) AS INTEGER))
        FROM hr_form_records
        WHERE form_type = 'on-employment'
          AND payload ->> 'employeeCode' ~ '^EMP[0-9]{6,}$'
        HAVING COUNT(*) > 0
           AND NOT EXISTS (SELECT 1 FROM hr_employee_code_sequence)
        """
    )
    op.execute(
        """
        SELECT setval(
            pg_get_serial_sequence('hr_employee_code_sequence', 'id'),
            COALESCE(MAX(id), 1),
            MAX(id) IS NOT NULL
        )
        FROM hr_employee_code_sequence
        """
    )


def downgrade() -> None:
    pass
