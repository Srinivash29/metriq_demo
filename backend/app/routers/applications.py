from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select
from datetime import date, timedelta
import secrets
from ..database import get_db
from ..models import Application, Instrument, User, Inspection, Certificate
from ..schemas import ApplicationIn, ReviewIn, InspectionIn
from ..security import get_current_user, require_roles

router = APIRouter(prefix="/api/applications", tags=["Applications"])

@router.get("")
def list_applications(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    q = select(Application)
    if user.role == "APPLICANT":
        q = q.where(Application.applicant_id == user.id)
    elif user.role == "GATC":
        q = q.where(Application.assigned_gatc_id == user.id)
    return db.scalars(q.order_by(Application.id.desc())).all()

@router.post("")
def create_application(data: ApplicationIn, db: Session = Depends(get_db), user: User = Depends(require_roles("APPLICANT"))):
    instrument = db.get(Instrument, data.instrument_id)
    if not instrument or instrument.owner_id != user.id:
        raise HTTPException(404, "Instrument not found for this applicant")
    app = Application(instrument_id=instrument.id, applicant_id=user.id, purpose=data.purpose)
    db.add(app); db.commit(); db.refresh(app)
    return app

@router.patch("/{application_id}/review")
def review_application(application_id: int, data: ReviewIn, db: Session = Depends(get_db), user: User = Depends(require_roles("LMO", "ADMIN"))):
    app = db.get(Application, application_id)
    if not app: raise HTTPException(404, "Application not found")
    decision = data.decision.upper()
    if decision == "ASSIGN":
        if not data.gatc_id or not db.get(User, data.gatc_id) or db.get(User, data.gatc_id).role != "GATC":
            raise HTTPException(400, "Choose a valid GATC user")
        app.assigned_gatc_id = data.gatc_id
        app.status = "ASSIGNED_TO_GATC"
    elif decision == "REJECT":
        app.status = "REJECTED"
    elif decision == "APPROVE":
        inspection = db.scalar(select(Inspection).where(Inspection.application_id == app.id).order_by(Inspection.id.desc()))
        if not inspection or inspection.result.upper() != "PASS":
            raise HTTPException(400, "A PASS inspection is required before approval")
        app.status = "APPROVED"
        if not db.scalar(select(Certificate).where(Certificate.application_id == app.id)):
            cert = Certificate(
                application_id=app.id,
                certificate_number=f"METRIQ-{date.today().year}-{app.id:05d}",
                verification_token=secrets.token_urlsafe(24),
                issue_date=date.today(),
                expiry_date=date.today() + timedelta(days=365),
                is_valid=True
            )
            db.add(cert)
    else:
        raise HTTPException(400, "Decision must be ASSIGN, REJECT or APPROVE")
    app.remarks = data.remarks
    db.commit(); db.refresh(app)
    return {"message": "Application updated", "application": app}

@router.post("/{application_id}/inspection")
def submit_inspection(application_id: int, data: InspectionIn, db: Session = Depends(get_db), user: User = Depends(require_roles("GATC"))):
    app = db.get(Application, application_id)
    if not app: raise HTTPException(404, "Application not found")
    if app.assigned_gatc_id != user.id:
        raise HTTPException(403, "This application is not assigned to your GATC account")
    result = data.result.upper()
    if result not in ("PASS", "FAIL"):
        raise HTTPException(400, "Result must be PASS or FAIL")
    record = Inspection(application_id=app.id, gatc_id=user.id, result=result, report=data.report)
    app.status = "INSPECTION_SUBMITTED"
    db.add(record); db.commit(); db.refresh(record)
    return {"message": "Inspection submitted", "inspection": record}
