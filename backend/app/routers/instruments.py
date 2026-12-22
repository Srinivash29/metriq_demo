from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select
from ..database import get_db
from ..models import Instrument, User
from ..schemas import InstrumentIn
from ..security import get_current_user, require_roles

router = APIRouter(prefix="/api/instruments", tags=["Instruments"])

@router.get("")
def list_instruments(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    q = select(Instrument)
    if user.role == "APPLICANT":
        q = q.where(Instrument.owner_id == user.id)
    return db.scalars(q.order_by(Instrument.id.desc())).all()

@router.post("")
def create_instrument(data: InstrumentIn, db: Session = Depends(get_db), user: User = Depends(require_roles("APPLICANT"))):
    if db.scalar(select(Instrument).where(Instrument.serial_number == data.serial_number)):
        raise HTTPException(409, "Serial number already exists")
    item = Instrument(owner_id=user.id, **data.model_dump())
    db.add(item); db.commit(); db.refresh(item)
    return item

@router.delete("/{instrument_id}")
def delete_instrument(instrument_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    item = db.get(Instrument, instrument_id)
    if not item:
        raise HTTPException(404, "Instrument not found")
    if user.role == "APPLICANT" and item.owner_id != user.id:
        raise HTTPException(403, "Not your instrument")
    if user.role not in ("APPLICANT", "ADMIN"):
        raise HTTPException(403, "Not allowed")
    db.delete(item); db.commit()
    return {"message": "Instrument deleted"}
