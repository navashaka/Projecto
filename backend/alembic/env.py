import importlib
import os
from pathlib import Path

from alembic import context
from sqlalchemy import Table, engine_from_config, inspect, pool, text

from app.core.database import Base

config = context.config
database_url = os.getenv("DATABASE_URL")
if database_url:
    config.set_main_option("sqlalchemy.url", database_url.replace("%", "%%"))

model_root = Path(__file__).resolve().parents[1] / "app"
for model_file in sorted(model_root.rglob("*.py")):
    if "model" in model_file.stem.lower():
        module = ".".join(
            model_file.relative_to(model_root.parent).with_suffix("").parts
        )
        importlib.import_module(module)

target_metadata = Base.metadata


def include_object(_object, _name, _type, reflected, compare_to):
    _ = _object, _name, _type
    if reflected and compare_to is None:
        return False
    return True


def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        include_object=include_object,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        inspector = inspect(connection)
        default_schema = connection.execute(text("SELECT current_schema()")).scalar_one()
        for schema in inspector.get_schema_names():
            if schema in ("information_schema", "pg_catalog"):
                continue
            metadata_schema = None if schema == default_schema else schema
            for table_name in inspector.get_table_names(schema=schema):
                key = (
                    table_name
                    if metadata_schema is None
                    else f"{metadata_schema}.{table_name}"
                )
                if key not in target_metadata.tables:
                    Table(
                        table_name,
                        target_metadata,
                        schema=metadata_schema,
                        autoload_with=connection,
                    )
        connection.commit()
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            include_object=include_object,
            compare_type=True,
        )
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
