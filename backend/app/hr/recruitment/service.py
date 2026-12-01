from sqlalchemy.orm import Session

from app.hr.recruitment.models import UserEnquiry
from app.hr.recruitment.repository import UserEnquiryRepository
from app.hr.recruitment.schemas import UserEnquiryCreate


class UserEnquiryService:
    @staticmethod
    def create_enquiry(
        db: Session,
        payload: UserEnquiryCreate,
        *,
        commit: bool = True,
    ) -> UserEnquiry:
        enquiry = UserEnquiry(**payload.model_dump())
        return UserEnquiryRepository.create(db, enquiry, commit=commit)

    @staticmethod
    def update_enquiry(
        db: Session,
        enquiry_id: int,
        payload: UserEnquiryCreate,
    ) -> UserEnquiry | None:
        return UserEnquiryRepository.update(db, enquiry_id, payload.model_dump())

    @staticmethod
    def get_enquiries(db: Session):
        return UserEnquiryRepository.get_all(db)

    @staticmethod
    def get_enquiry(db: Session, enquiry_id: int):
        return UserEnquiryRepository.get_by_id(db, enquiry_id)
