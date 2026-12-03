# FaceTrack Attendance System

Admin-managed face-recognition student attendance system.

**Backend:** FastAPI + SQLAlchemy 2.0 + PostgreSQL  
**Frontend (later):** React

---

## Stage 1 – Backend Foundation (current)

This stage sets up:

- Configuration via Pydantic Settings (`.env`)
- PostgreSQL connection with SQLAlchemy 2.0
- Database models: `Admin`, `Student`, `FaceEmbedding`, `Attendance`
- Alembic migrations
- FastAPI app with `/` and `/health` endpoints

No authentication, CRUD, or face recognition yet.

---

## Requirements

- Ubuntu (or any Linux)
- Python 3.10+
- PostgreSQL 14+

---

## 1. Clone & create virtual environment

```bash
git clone https://github.com/Airma01/face-track-attendance.git
cd face-track-attendance

python3 -m venv .venv
source .venv/bin/activate
```

## 2. Install dependencies

```bash
pip install --upgrade pip
pip install -r requirements.txt
```

(You already have OpenCV, InsightFace, ONNX Runtime and NumPy installed.)

## 3. Configure PostgreSQL

```bash
# Install PostgreSQL if needed
sudo apt update
sudo apt install postgresql postgresql-contrib

# Start service
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Create database user and database
sudo -u postgres psql
```

Inside the `psql` shell:

```sql
CREATE USER facetrack WITH PASSWORD 'your_strong_password';
CREATE DATABASE facetrack_db OWNER facetrack;
GRANT ALL PRIVILEGES ON DATABASE facetrack_db TO facetrack;
\q
```

## 4. Environment file

```bash
cp .env.example .env
nano .env   # or use any editor
```

Edit at least:

```env
DATABASE_URL=postgresql+psycopg2://facetrack:your_strong_password@localhost:5432/facetrack_db
DEBUG=True
SECRET_KEY=change-me-to-a-long-random-string
```

## 5. Run Alembic migrations

```bash
# Create the first migration (autogenerate from models)
alembic revision --autogenerate -m "initial_tables"

# Apply migrations
alembic upgrade head
```

## 6. Start the server

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## 7. Test endpoints

```bash
# Root
curl http://127.0.0.1:8000/

# Health (checks database connectivity)
curl http://127.0.0.1:8000/health
```

Or open in browser:

- http://127.0.0.1:8000/
- http://127.0.0.1:8000/docs  (Swagger UI)
- http://127.0.0.1:8000/health

---

## Project structure (Stage 1)

```
app/
├── core/          # config, security (placeholder)
├── database/      # engine, session, Base
├── models/        # SQLAlchemy models
├── schemas/       # Pydantic schemas (basic)
├── routers/       # empty routers ready for later stages
├── services/      # business logic (later)
├── utils/         # helpers (later)
└── main.py        # FastAPI app
alembic/           # migrations
```

---

## Common errors & solutions

| Error | Solution |
|-------|----------|
| `ModuleNotFoundError: No module named 'app'` | Run commands from project root, or set `PYTHONPATH=.` |
| `sqlalchemy.exc.OperationalError: connection refused` | PostgreSQL not running → `sudo systemctl start postgresql` |
| `password authentication failed` | Wrong password in `DATABASE_URL` or user not created |
| `relation "xxx" does not exist` | Migrations not applied → `alembic upgrade head` |
| `alembic.util.exc.CommandError: Target database is not up to date` | Run `alembic upgrade head` before creating new revisions |
| Port 8000 already in use | Change port: `--port 8001` |

---

## Next stages (not implemented yet)

- **Stage 2**: Admin authentication + Student CRUD
- **Stage 3**: Face registration + recognition + attendance marking
- **Stage 4**: React frontend

---

## License

Private / academic project.
