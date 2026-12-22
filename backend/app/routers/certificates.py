from io import BytesIO
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import select
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
import qrcode
from ..database import get_db
from ..models import Certificate, Application, User

router = APIRouter(prefix="/api/certificates", tags=["Certificates"])

@router.get("")
def list_certificates(db: Session = Depends(get_db), user: User = Depends(__import__("app.security", fromlist=["get_current_user"]).get_current_user)):
    q = select(Certificate).join(Application)
    if user.role == "APPLICANT":
        q = q.where(Application.applicant_id == user.id)
    rows = db.scalars(q.order_by(Certificate.id.desc())).all()
    return [{
        "id": c.id, "application_id": c.application_id,
        "certificate_number": c.certificate_number,
        "issue_date": c.issue_date, "expiry_date": c.expiry_date,
        "verification_url": f"http://127.0.0.1:8000/api/certificates/verify/{c.verification_token}"
    } for c in rows]

@router.get("/verify/{token}")
def verify_certificate(token: str, db: Session = Depends(get_db)):
    cert = db.scalar(select(Certificate).where(Certificate.verification_token == token))
    if not cert:
        raise HTTPException(404, "Certificate not found")
    app = db.get(Application, cert.application_id)
    return {
        "valid": bool(cert.is_valid),
        "certificate_number": cert.certificate_number,
        "issue_date": cert.issue_date,
        "expiry_date": cert.expiry_date,
        "application_status": app.status if app else "UNKNOWN",
        "message": "Certificate record found. Confirm legal validity with the issuing authority."
    }

@router.get("/{certificate_id}/pdf")
def download_pdf(certificate_id: int, db: Session = Depends(get_db), user: User = Depends(__import__("app.security", fromlist=["get_current_user"]).get_current_user)):
    cert = db.get(Certificate, certificate_id)
    if not cert:
        raise HTTPException(404, "Certificate not found")
    app = db.get(Application, cert.application_id)
    if user.role == "APPLICANT" and app.applicant_id != user.id:
        raise HTTPException(403, "Not your certificate")
    buffer = BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=A4)
    pdf.setTitle(cert.certificate_number)
    pdf.setFont("Helvetica-Bold", 18)
    pdf.drawString(60, 790, "METRIQ — DIGITAL CERTIFICATE")
    pdf.setFont("Helvetica", 11)
    pdf.drawString(60, 745, f"Certificate Number: {cert.certificate_number}")
    pdf.drawString(60, 720, f"Instrument: {app.instrument.instrument_name}")
    pdf.drawString(60, 695, f"Serial Number: {app.instrument.serial_number}")
    pdf.drawString(60, 670, f"Issued On: {cert.issue_date}")
    pdf.drawString(60, 645, f"Valid Until: {cert.expiry_date}")
    qr_url = f"http://127.0.0.1:8000/api/certificates/verify/{cert.verification_token}"
    qr_img = qrcode.make(qr_url)
    img_buf = BytesIO(); qr_img.save(img_buf, format="PNG"); img_buf.seek(0)
    from reportlab.lib.utils import ImageReader
    pdf.drawImage(ImageReader(img_buf), 60, 500, width=110, height=110)
    pdf.setFont("Helvetica-Oblique", 9)
    pdf.drawString(60, 475, "Demo prototype certificate — not a statutory certificate.")
    pdf.save(); buffer.seek(0)
    return StreamingResponse(buffer, media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{cert.certificate_number}.pdf"'})
