"""Authentication endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.basic_registration import BasicRegistration
from app.schemas.auth import (
    LoginRequest,
    RegistrationRequest,
    RegistrationResponse,
    UserRead,
)
from app.services.auth_service import (
    authenticate_user,
    get_employee_profile,
    create_basic_registration,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/register",
    response_model=RegistrationResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    payload: RegistrationRequest,
    db: Session = Depends(get_db),
) -> RegistrationResponse:
    try:
        create_basic_registration(
            db,
            organization_name=payload.organization_name,
            authorized_person=payload.authorized_person,
            email=payload.email,
            mobile_number=payload.mobile_number,
            password=payload.password,
            organization_pan=payload.organization_pan,
        )
        db.commit()
    except ValueError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(error),
        ) from error
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="That username or email is already registered",
        ) from error
    return RegistrationResponse(message="Registration successful. You can now log in.")


@router.post("/login", response_model=UserRead)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> UserRead:
    user = authenticate_user(db, username=payload.username, password=payload.password)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Username or password is incorrect",
        )
    if isinstance(user, BasicRegistration):
        return UserRead(
            email=user.email,
            name=user.organization_name or user.username,
            role="customer",
        )
    profile = get_employee_profile(db, user)
    return UserRead.model_validate({**user.__dict__, **profile})
