from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
)
from sqlalchemy.sql import func

from app.core.database import Base


class UserEnquiry(Base):
    __tablename__ = "hr_candidate_enquiry"

    id = Column(Integer, primary_key=True, index=True)
    candidate_name = Column(String(200), nullable=False)
    father_name = Column(String(200), nullable=True)
    date_of_birth = Column(Date, nullable=True)
    blood_group = Column(String(20), nullable=True)
    marital_status = Column(String(50), nullable=True)
    address = Column(Text, nullable=True)
    phone = Column(String(30), nullable=True)
    pan = Column(String(30), nullable=True)
    aadhaar = Column(String(30), nullable=True)
    passport_no = Column(String(60), nullable=True)
    personal_email = Column(String(150), nullable=True)
    emergency_phone_1 = Column("emergency_phone", String(30), nullable=True)
    emergency_phone_2 = Column("emergency_phone2", String(30), nullable=True)
    mother_tongue = Column(String(50), nullable=True)
    other_languages_known = Column("other_languages", String(200), nullable=True)
    religion = Column(String(80), nullable=True)
    nationality = Column(String(80), nullable=True)
    street_number = Column("street_no", String(50), nullable=True)
    street_name = Column(String(200), nullable=True)
    city = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    country = Column(String(100), nullable=True)
    zip_code = Column(String(20), nullable=True)

    highest_qualification = Column(String(200), nullable=True)
    year_of_pass = Column(String(20), nullable=True)
    highest_qualification_document = Column(String(255), nullable=True)
    year_of_pass_document = Column(String(255), nullable=True)
    qualification_details = Column(JSON, nullable=True)

    employment_type = Column(String(50), nullable=True)
    current_employer = Column(String(200), nullable=True)
    current_position = Column("position", String(200), nullable=True)
    department = Column(String(200), nullable=True)
    current_working_from = Column(Date, nullable=True)
    working_period = Column(String(150), nullable=True)
    role_responsibilities = Column("role_responsibilities_achievements", Text, nullable=True)
    current_ctc = Column(String(50), nullable=True)
    current_take_home = Column(String(50), nullable=True)
    employer_documents = Column("employment_documents", String(255), nullable=True)

    previous_employer_name = Column(String(200), nullable=True)
    previous_employer_position = Column(String(200), nullable=True)
    previous_employer_department = Column(String(200), nullable=True)
    previous_working_from = Column(Date, nullable=True)
    previous_working_to = Column(Date, nullable=True)
    previous_employer_working_period = Column(String(150), nullable=True)
    previous_employer_role = Column(Text, nullable=True)
    previous_employer_ctc = Column(String(50), nullable=True)
    previous_take_home = Column(String(50), nullable=True)
    previous_employer_documents = Column(String(255), nullable=True)
    previous_employment_details = Column(JSON, nullable=True)

    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class PreviousEmployment(Base):
    __tablename__ = "hr_previous_employment"

    id = Column(BigInteger, primary_key=True, index=True)
    user_enquiry_id = Column(
        BigInteger,
        ForeignKey("hr_candidate_enquiry.id", ondelete="CASCADE"),
        nullable=False,
    )
    employer = Column(String(200), nullable=True)
    position = Column(String(200), nullable=True)
    department = Column(String(200), nullable=True)
    working_period = Column(String(150), nullable=True)
    ctc = Column(Numeric(12, 2), nullable=True)
    responsibilities = Column(Text, nullable=True)
    documents = Column(Text, nullable=True)
    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=True,
    )
