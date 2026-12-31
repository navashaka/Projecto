"""Merge the Attendance fields migration with the existing schema revisions."""

revision = "20261209_merge_attendance_and_schema"
down_revision = (
    "20261207_gen_not_null",
    "20261208_hr_attendance_fields",
)
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
