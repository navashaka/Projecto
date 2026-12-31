from pathlib import Path
import argparse
import ast


LOOKUP_MODULES_BLOCK = '''
LOOKUP_MODULES = {
    "inventory": {
        "stock-items",
        "stock-groups",
        "units",
        "gate-entries",
        "indents",
        "accounts",
        "vendors",
        "purchase-orders",
        "departments",
        "hsn-masters",
        "sac-masters",
        "hsn-sac-masters",
        "stock-item-descriptions",
        "gst-rates",
        "countries",
        "states",
        "pincodes",
    },

    "hr": {
        "candidate-enquiry",
        "countries",
        "states",
        "pincodes",
    },

    "ar": {
        "customers",
        "quotations",
        "proforma-invoices",
        "countries",
        "states",
        "pincodes",
    },

    "gl": {
        "groups",
        "accounts",
        "tax-types",
        "bank-accounts",
        "hsn-masters",
        "sac-masters",
        "countries",
        "states",
        "pincodes",
    },
}
'''


LOOKUP_FUNCTION = '''
@router.get("/{module}/lookups/{resource}")
def list_form_lookups(
    module: str,
    resource: str,
    country_id: int | None = None,
    state_name: str | None = None,
    db: Session = Depends(get_db),
):

    if resource not in LOOKUP_MODULES.get(module, set()):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lookup resource not found",
        )

    # COUNTRY -> STATE
    if resource == "states":

        if country_id is None:
            return []

        table = _table("pincodes", db.get_bind())

        query = (
            select(table.c.state_name)
            .where(
                table.c.country_id == country_id,
                table.c.state_name.is_not(None),
            )
            .distinct()
            .order_by(table.c.state_name)
        )

        return _run_db(
            lambda: [
                {
                    "id": state,
                    "label": state,
                }
                for state in db.execute(query).scalars()
                if state
            ]
        )

    # STATE -> PIN CODE
    if resource == "pincodes":

        if country_id is None or not state_name:
            return []

        table = _table("pincodes", db.get_bind())

        query = (
            select(table.c.pincode)
            .where(
                table.c.country_id == country_id,
                table.c.state_name == state_name,
                table.c.pincode.is_not(None),
            )
            .distinct()
            .order_by(table.c.pincode)
        )

        return _run_db(
            lambda: [
                {
                    "id": str(code),
                    "label": str(code),
                }
                for code in db.execute(query).scalars()
            ]
        )

    # EXISTING DEPARTMENT LOOKUP
    if resource == "departments":

        if module != "inventory":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Lookup resource not found",
            )

        table = _table(
            "hr_designations",
            db.get_bind()
        )

        return _run_db(
            lambda: [
                {
                    "id": row.id,
                    "label": row.department,
                }
                for row in db.execute(
                    select(
                        func.min(table.c.id).label("id"),
                        table.c.department,
                    )
                    .where(table.c.department.is_not(None))
                    .group_by(table.c.department)
                    .order_by(table.c.department)
                ).mappings()
            ]
        )

    # EXISTING HSN / SAC LOOKUP
    if resource == "hsn-sac-masters":

        if module != "inventory":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Lookup resource not found",
            )

        hsn_table = _table(
            "gl_hsn_master",
            db.get_bind()
        )

        sac_table = _table(
            "gl_sac_master",
            db.get_bind()
        )

        hsn_query = select(
            hsn_table.c.id,
            hsn_table.c.hsn_code,
            hsn_table.c.description,
            hsn_table.c.sgst_utgst_rate,
        )

        sac_query = select(
            sac_table.c.id,
            sac_table.c.sac_code,
            sac_table.c.description,
            sac_table.c.sgst_utgst_rate,
        )

        if "is_active" in hsn_table.c:
            hsn_query = hsn_query.where(
                hsn_table.c.is_active.is_(True)
            )

        if "is_active" in sac_table.c:
            sac_query = sac_query.where(
                sac_table.c.is_active.is_(True)
            )

        hsn_rows = db.execute(
            hsn_query.order_by(hsn_table.c.hsn_code)
        ).mappings()

        sac_rows = db.execute(
            sac_query.order_by(sac_table.c.sac_code)
        ).mappings()

        return [
            {
                "id": f"HSN:{row['id']}",
                "label": f"HSN - {row['hsn_code']}",
                "description": row["description"],
                "gstRate": row["sgst_utgst_rate"],
            }
            for row in hsn_rows
        ] + [
            {
                "id": f"SAC:{row['id']}",
                "label": f"SAC - {row['sac_code']}",
                "description": row["description"],
                "gstRate": row["sgst_utgst_rate"],
            }
            for row in sac_rows
        ]

    # EXISTING STOCK LOOKUPS
    if resource in {
        "stock-item-descriptions",
        "gst-rates",
    }:

        if module != "inventory":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Lookup resource not found",
            )

        stock_items = _table(
            "inventory_stock_items",
            db.get_bind()
        )

        hsn_master = _table(
            "gl_hsn_master",
            db.get_bind()
        )

        sac_master = _table(
            "gl_sac_master",
            db.get_bind()
        )

        if resource == "stock-item-descriptions":
            source_columns = (
                (stock_items, "description"),
                (hsn_master, "description"),
                (sac_master, "description"),
            )
        else:
            source_columns = (
                (stock_items, "gst_rate"),
                (hsn_master, "sgst_utgst_rate"),
                (sac_master, "sgst_utgst_rate"),
            )

        values = {
            value
            for table, column_name in source_columns
            for value in db.execute(
                select(table.c[column_name])
                .where(table.c[column_name].is_not(None))
                .distinct()
                .limit(1000)
            ).scalars()
        }

        return [
            {
                "id": str(value),
                "label": str(value),
            }
            for value in sorted(values)
        ]

    # EXISTING DATABASE LOOKUPS
    lookup = LOOKUP_TABLES.get(resource)

    if lookup is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lookup resource not found",
        )

    table_name, id_column, label_column = lookup

    table = _table(
        table_name,
        db.get_bind()
    )

    query = select(
        table.c[id_column],
        table.c[label_column],
    )

    if resource == "countries":
        query = query.order_by(table.c[label_column])
    else:
        query = (
            query
            .order_by(table.c[label_column])
            .limit(1000)
        )

    return _run_db(
        lambda: [
            {
                "id": row[id_column],
                "label": row[label_column],
            }
            for row in db.execute(query).mappings()
        ]
    )
'''


def main():

    parser = argparse.ArgumentParser()

    parser.add_argument(
        "source",
        help="Existing backend module forms Python file",
    )

    args = parser.parse_args()

    path = Path(args.source)

    original = path.read_text(encoding="utf-8")

    tree = ast.parse(original)

    dictionary = next(
        (
            node
            for node in tree.body
            if isinstance(node, ast.Assign)
            and any(
                isinstance(target, ast.Name)
                and target.id == "LOOKUP_MODULES"
                for target in node.targets
            )
        ),
        None,
    )

    function = next(
        (
            node
            for node in tree.body
            if isinstance(node, ast.FunctionDef)
            and node.name == "list_form_lookups"
        ),
        None,
    )

    if (
        dictionary is None
        or function is None
        or not function.decorator_list
    ):
        raise SystemExit(
            "Required lookup configuration not found. "
            "No changes made."
        )

    lines = original.splitlines(keepends=True)

    lookup_start = min(
        decorator.lineno
        for decorator in function.decorator_list
    )

    lookup_end = function.end_lineno

    operations = [
        (
            dictionary.lineno - 1,
            dictionary.end_lineno,
            LOOKUP_MODULES_BLOCK + "\n",
        ),
        (
            lookup_start - 1,
            lookup_end,
            LOOKUP_FUNCTION + "\n",
        ),
    ]

    for start, end, replacement in sorted(
        operations,
        reverse=True,
    ):
        lines[start:end] = [replacement]

    updated = "".join(lines)

    # Validate Python syntax before replacing the file
    ast.parse(updated)

    backup = path.with_suffix(
        path.suffix + ".bak"
    )

    if backup.exists():
        raise SystemExit(
            f"Backup already exists: {backup}. "
            "No changes made."
        )

    backup.write_text(
        original,
        encoding="utf-8",
    )

    path.write_text(
        updated,
        encoding="utf-8",
    )

    print(
        f"Updated: {path}\n"
        f"Backup: {backup}"
    )


if __name__ == "__main__":
    main()