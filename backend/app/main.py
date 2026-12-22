import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from .database import Base, engine, SessionLocal
from .models import User
from .security import hash_password
from .routers import auth, instruments, applications, certificates

app = FastAPI(title="MetriQ API", version="1.0.0",
              description="Prototype API for digital instrument verification and certification.")

origin = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")
app.add_middleware(CORSMiddleware, allow_origins=[origin, "http://127.0.0.1:5173"],
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)
    demo_users = [
        ("MetriQ Admin", "admin@metriq.local", "Admin@123", "ADMIN"),
        ("Legal Metrology Officer", "lmo@metriq.local", "Lmo@123", "LMO"),
        ("GATC Officer", "gatc@metriq.local", "Gatc@123", "GATC"),
        ("Demo Applicant", "applicant@metriq.local", "Applicant@123", "APPLICANT"),
    ]
    with SessionLocal() as db:
        for name, email, password, role in demo_users:
            if not db.scalar(select(User).where(User.email == email)):
                db.add(User(name=name, email=email, password_hash=hash_password(password), role=role))
        db.commit()

@app.get("/")
def root():
    return {"project": "MetriQ", "status": "running", "docs": "/docs"}

app.include_router(auth.router)
app.include_router(instruments.router)
app.include_router(applications.router)
app.include_router(certificates.router)
