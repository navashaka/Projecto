"""Advance PostgreSQL ID sequences past existing records."""

from alembic import op
from sqlalchemy import inspect, text

revision = "20261207_sync_id_sequences"
down_revision = "20261207_form_schema_columns"
branch_labels = None
depends_on = None


def upgrade() -> None:
    connection = op.get_bind()
    if connection.dialect.name != "postgresql":
        return

    inspector = inspect(connection)
    preparer = connection.dialect.identifier_preparer
    for schema in inspector.get_schema_names():
        if schema in ("information_schema", "pg_catalog"):
            continue
        for table_name in inspector.get_table_names(schema=schema):
            qualified_table = (
                f"{preparer.quote_schema(schema)}.{preparer.quote(table_name)}"
            )
            for column in inspector.get_columns(table_name, schema=schema):
                sequence_name = connection.execute(
                    text(
                        "SELECT pg_get_serial_sequence(:table_name, :column_name)"
                    ),
                    {
                        "table_name": f'"{schema}"."{table_name}"',
                        "column_name": column["name"],
                    },
                ).scalar_one_or_none()
                if sequence_name is None:
                    continue

                sequence_schema, _, local_sequence_name = sequence_name.rpartition(".")
                if not sequence_schema or not local_sequence_name:
                    continue
                quoted_sequence = (
                    f"{preparer.quote_schema(sequence_schema)}."
                    f"{preparer.quote(local_sequence_name)}"
                )
                quoted_column = preparer.quote(column["name"])
                maximum = connection.execute(
                    text(f"SELECT MAX({quoted_column}) FROM {qualified_table}")
                ).scalar_one_or_none()
                sequence_state = connection.execute(
                    text(f"SELECT last_value, is_called FROM {quoted_sequence}")
                ).one()
                if maximum is None or (
                    sequence_state.last_value >= maximum
                    and (sequence_state.last_value != maximum or sequence_state.is_called)
                ):
                    continue

                connection.execute(
                    text(f"LOCK TABLE {qualified_table} IN SHARE ROW EXCLUSIVE MODE")
                )
                maximum = connection.execute(
                    text(f"SELECT MAX({quoted_column}) FROM {qualified_table}")
                ).scalar_one_or_none()
                sequence_state = connection.execute(
                    text(f"SELECT last_value, is_called FROM {quoted_sequence}")
                ).one()
                if maximum is not None and (
                    sequence_state.last_value < maximum
                    or (
                        sequence_state.last_value == maximum
                        and not sequence_state.is_called
                    )
                ):
                    connection.execute(
                        text(
                            "SELECT setval(CAST(:sequence_name AS regclass), "
                            ":maximum, true)"
                        ),
                        {"sequence_name": sequence_name, "maximum": maximum},
                    )


def downgrade() -> None:
    pass
