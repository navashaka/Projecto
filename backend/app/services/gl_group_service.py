from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.gl_group import GLGroup
from app.repositories.gl_group_repository import (
    create_gl_group,
    get_gl_group_by_id,
    get_gl_groups,
    update_gl_group,
    delete_gl_group,
)
from app.schemas.gl_group import GLGroupCreate


class GLGroupValidationError(ValueError):
    pass


class GLGroupConflictError(ValueError):
    pass


def _validate_group(
    db: Session,
    data: GLGroupCreate,
    *,
    group_id: int | None = None,
) -> str:
    name = data.name.strip()
    if not name:
        raise GLGroupValidationError("Group name is required")

    duplicate_query = db.query(GLGroup.id).filter(
        func.lower(GLGroup.name) == name.lower()
    )
    if group_id is not None:
        duplicate_query = duplicate_query.filter(GLGroup.id != group_id)
    if duplicate_query.first() is not None:
        raise GLGroupConflictError("A GL group with this name already exists")

    parent_id = data.parent_group_id
    visited: set[int] = set()
    while parent_id is not None:
        if parent_id == group_id or parent_id in visited:
            raise GLGroupValidationError(
                "A GL group cannot be its own parent or create a hierarchy cycle"
            )
        visited.add(parent_id)
        parent = get_gl_group_by_id(db, parent_id)
        if parent is None:
            raise GLGroupValidationError("The selected parent GL group does not exist")
        parent_id = parent.parent_group_id
    return name


def create_group(
    db: Session,
    data: GLGroupCreate,
) -> GLGroup:
    name = _validate_group(db, data)
    gl_group = GLGroup(
        name=name,
        parent_group_id=data.parent_group_id,
        is_default=False,
        tax_applicable=data.tax_applicable,
        costing_applicable=data.costing_applicable,
    )

    return create_gl_group(db, gl_group)


def get_all_groups(
    db: Session,
) -> list[GLGroup]:
    return get_gl_groups(db)


def get_group(
    db: Session,
    group_id: int,
) -> GLGroup | None:
    return get_gl_group_by_id(db, group_id)


def update_group(
    db: Session,
    group_id: int,
    data: GLGroupCreate,
) -> GLGroup | None:
    gl_group = get_gl_group_by_id(db, group_id)

    if gl_group is None:
        return None

    if gl_group.is_default:
        raise GLGroupConflictError("Default GL groups cannot be changed")
    gl_group.name = _validate_group(db, data, group_id=group_id)
    gl_group.parent_group_id = data.parent_group_id
    gl_group.is_default = False
    gl_group.tax_applicable = data.tax_applicable
    gl_group.costing_applicable = data.costing_applicable

    return update_gl_group(db, gl_group)


def delete_group(
    db: Session,
    group_id: int,
) -> bool:
    gl_group = get_gl_group_by_id(db, group_id)

    if gl_group is None:
        return False

    if gl_group.is_default:
        raise GLGroupConflictError("Default GL groups cannot be deleted")
    if db.query(GLGroup.id).filter(GLGroup.parent_group_id == group_id).first():
        raise GLGroupConflictError("A GL group with subgroups cannot be deleted")

    delete_gl_group(db, gl_group)
    return True