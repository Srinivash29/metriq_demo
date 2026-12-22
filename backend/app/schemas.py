from datetime import date, datetime
from pydantic import BaseModel, EmailStr, ConfigDict, Field

class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=100)

class LoginIn(BaseModel):
    email: str
    password: str

class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict

class InstrumentIn(BaseModel):
    instrument_name: str
    instrument_type: str
    serial_number: str
    manufacturer: str = ""
    location: str = ""

class InstrumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    owner_id: int
    instrument_name: str
    instrument_type: str
    serial_number: str
    manufacturer: str
    location: str

class ApplicationIn(BaseModel):
    instrument_id: int
    purpose: str = "Initial verification"

class ApplicationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    instrument_id: int
    applicant_id: int
    assigned_gatc_id: int | None
    status: str
    purpose: str
    remarks: str
    created_at: datetime

class ReviewIn(BaseModel):
    decision: str
    remarks: str = ""
    gatc_id: int | None = None

class InspectionIn(BaseModel):
    result: str
    report: str = ""

class CertificateOut(BaseModel):
    id: int
    application_id: int
    certificate_number: str
    issue_date: date
    expiry_date: date
    verification_url: str
