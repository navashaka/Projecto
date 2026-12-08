"""Resolve user-entered employee codes to existing candidate references."""

from sqlalchemy import text
from sqlalchemy.orm import Session


def resolve_candidate_reference(
    db: Session,
    employee_code: str | int,
) -> int | None:
    code = str(employee_code).strip()
    if not code:
        return None

    employment = db.execute(
        text(
            """
            SELECT employee_refno_id
            FROM hr_on_employment
            WHERE employee_code = :employee_code
            ORDER BY id DESC
            LIMIT 1
            """
        ),
        {"employee_code": code},
    ).first()
    if employment is not None and employment.employee_refno_id is not None:
        return int(employment.employee_refno_id)

    try:
        candidate_id = int(code)
    except ValueError:
        return None
    existing_id = db.execute(
        text("SELECT id FROM hr_candidate_enquiry WHERE id = :candidate_id"),
        {"candidate_id": candidate_id},
    ).scalar_one_or_none()
    return int(existing_id) if existing_id is not None else None


def get_candidate_employee_details(
    db: Session,
    candidate_id: int | None,
) -> dict[str, str | None] | None:
    if candidate_id is None:
        return None
    row = db.execute(
        text(
            """
            SELECT
                COALESCE(employment.employee_code, CAST(candidate.id AS VARCHAR)) AS employee_code,
                candidate.candidate_name AS employee_name
            FROM hr_candidate_enquiry AS candidate
            LEFT JOIN LATERAL (
                SELECT employee_code
                FROM hr_on_employment
                WHERE employee_refno_id = candidate.id
                ORDER BY id DESC
                LIMIT 1
            ) AS employment ON TRUE
            WHERE candidate.id = :candidate_id
            """
        ),
        {"candidate_id": candidate_id},
    ).mappings().first()
    if row is None:
        return None
    return {
        "employee_code": row["employee_code"],
        "employee_name": row["employee_name"],
    }
