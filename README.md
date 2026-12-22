# MetriQ — Smart Digital Verification and Certification System

A runnable educational MVP using the team's latest declared stack:

- Frontend: TypeScript, React, Vite, Tailwind CSS
- Backend: Python, FastAPI
- Database: PostgreSQL, SQLAlchemy ORM
- Authentication: JWT bearer tokens + role checks
- Certificate support: PDF download + public QR-token verification endpoint

## Important
This is a complete **prototype/MVP**, not a production government certification system. Use fictional/demo records only. A real deployment needs HTTPS, managed secrets, backups, audit logging, statutory workflow approval, security review, and deployment hardening.

## 1. Requirements
- Python 3.11+
- Node.js 20+
- Docker Desktop (recommended for PostgreSQL)

## 2. Start PostgreSQL
From this folder:

```powershell
docker compose up -d db
```

PostgreSQL is exposed on `localhost:5432` with:
- database: `metriq`
- user: `metriq_user`
- password: `metriq_dev_password`

Change these values before any shared or public deployment.

## 3. Start the FastAPI backend
Open PowerShell in `backend`:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload
```

API: http://127.0.0.1:8000  
Interactive API docs: http://127.0.0.1:8000/docs

On first start, tables are created automatically and demo users are seeded:
- admin@metriq.local / Admin@123
- lmo@metriq.local / Lmo@123
- gatc@metriq.local / Gatc@123
- applicant@metriq.local / Applicant@123

Change these passwords immediately if you use the prototype beyond a local demo.

## 4. Start the React frontend
Open another PowerShell in `frontend`:

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Open the URL printed by Vite (normally http://localhost:5173).

## 5. Demo flow
1. Sign in as applicant.
2. Add an instrument.
3. Create a verification application for that instrument.
4. Sign in as LMO and review the application; assign it to the GATC.
5. Sign in as GATC and submit an inspection result.
6. Sign in as LMO and approve the application.
7. The backend creates a certificate record and a public verification token.
8. Sign in as applicant to download the PDF, or open the verification URL shown in the certificate list.

## 6. Project structure
```text
MetriQ_Prototype/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── database.py
│   │   ├── models.py
│   │   ├── schemas.py
│   │   ├── security.py
│   │   └── routers/
│   │       ├── auth.py
│   │       ├── instruments.py
│   │       ├── applications.py
│   │       └── certificates.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── api.ts
│   │   ├── main.tsx
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   └── vite.config.ts
└── docker-compose.yml
```

## 7. Notes
- The prototype includes role-based API authorization.
- SQLAlchemy uses parameterized queries; never build SQL by concatenating user input.
- JWT secret is read from `.env`.
- Certificate QR token verification is public and read-only.
- The demo uses SQLite only if `DATABASE_URL` is explicitly changed; PostgreSQL is the default.
