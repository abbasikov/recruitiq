# RecruitIQ — AI-Powered HR Recruitment Platform

A full-stack multi-tenant recruitment SaaS with AI resume parsing, candidate matching, RAG chatbot, and Kanban pipeline.

## Stack

- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS, TanStack Query, Zustand
- **Backend**: FastAPI, Python 3.12, SQLAlchemy 2.0, Alembic
- **Database**: PostgreSQL 17 + pgvector
- **AI**: OpenAI GPT-4o, Embeddings, RAG
- **Infra**: Docker, Docker Compose

## Quick Start (Docker)

```bash
# 1. Clone and configure
cp backend/.env.example backend/.env
# Edit backend/.env and set OPENAI_API_KEY

# 2. Start everything
OPENAI_API_KEY=sk-your-key docker compose up --build

# 3. Open the app
open http://localhost:3000

# Demo login: admin@acme.com / Password123!
```

## Local Development

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
pip install python-slugify asyncpg

# Start PostgreSQL (with pgvector)
docker run -d --name pgvector -e POSTGRES_USER=recruitiq \
  -e POSTGRES_PASSWORD=recruitiq_pass -e POSTGRES_DB=recruitiq \
  -p 5432:5432 pgvector/pgvector:pg17

# Run migrations
cp .env.example .env
alembic upgrade head

# Seed demo data
python seed.py

# Start server
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install

cp .env.example .env.local
# NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1

npm run dev
# → http://localhost:3000
```

## Features

| Feature | Status |
|---------|--------|
| Multi-tenant auth (JWT + RBAC) | ✅ |
| Job management (CRUD) | ✅ |
| Resume upload + AI parsing | ✅ |
| Candidate management | ✅ |
| AI candidate matching & ranking | ✅ |
| Kanban pipeline board | ✅ |
| Interview scheduling | ✅ |
| **Employee onboarding workflows** | ✅ |
| HR knowledge base (RAG) | ✅ |
| AI chatbot with citations | ✅ |
| **Advanced analytics & reporting** | ✅ |
| **CSV/JSON export** | ✅ |
| Global search | ✅ |
| Team management (RBAC) | ✅ |
| Dashboard analytics | ✅ |

## Roles

| Role | Permissions |
|------|------------|
| `admin` | Full access + user management |
| `recruiter` | Create/edit jobs, candidates, interviews |
| `hiring_manager` | View + update pipeline stages |
| `viewer` | Read-only |

## API Docs

When backend is running: http://localhost:8000/docs

## Environment Variables

### Backend (`backend/.env`)

```env
DATABASE_URL=postgresql://recruitiq:recruitiq_pass@localhost:5432/recruitiq
JWT_SECRET=<32+ char secret>
JWT_REFRESH_SECRET=<32+ char secret>
OPENAI_API_KEY=sk-...
STORAGE_PATH=/app/uploads
```

### Frontend (`frontend/.env.local`)

```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
```

## Project Structure

```
recruitiq/
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/   # FastAPI routes
│   │   ├── auth/               # JWT dependencies
│   │   ├── core/               # Config, security
│   │   ├── db/                 # SQLAlchemy session
│   │   ├── models/             # DB models
│   │   ├── schemas/            # Pydantic schemas
│   │   ├── ai/                 # Resume parser, matcher
│   │   ├── rag/                # Embeddings, vector search, chat
│   │   └── main.py
│   ├── alembic/                # Migrations
│   ├── tests/
│   └── seed.py
├── frontend/
│   ├── app/                    # Next.js App Router pages
│   ├── components/             # Shared components
│   ├── services/               # API client
│   ├── store/                  # Zustand stores
│   └── providers/
└── docker-compose.yml
```
