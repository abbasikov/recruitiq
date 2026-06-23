from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
import os

from app.core.config import settings
from app.api.v1.endpoints.auth import router as auth_router
from app.api.v1.endpoints.jobs import router as jobs_router
from app.api.v1.endpoints.candidates import router as candidates_router
from app.api.v1.endpoints.resumes import router as resumes_router
from app.api.v1.endpoints.applications import router as applications_router
from app.api.v1.endpoints.interviews import router as interviews_router
from app.api.v1.endpoints.scoring import router as scoring_router
from app.api.v1.endpoints.knowledge import router as knowledge_router, chat_router
from app.api.v1.endpoints.dashboard import dashboard_router, users_router
from app.api.v1.endpoints.search import router as search_router
from app.api.v1.endpoints.onboarding import router as onboarding_router
from app.api.v1.endpoints.analytics import router as analytics_router

app = FastAPI(
    title="RecruitIQ API",
    description="AI-Powered HR Recruitment Platform",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

PREFIX = "/api/v1"
app.include_router(auth_router, prefix=PREFIX)
app.include_router(jobs_router, prefix=PREFIX)
app.include_router(candidates_router, prefix=PREFIX)
app.include_router(resumes_router, prefix=PREFIX)
app.include_router(applications_router, prefix=PREFIX)
app.include_router(interviews_router, prefix=PREFIX)
app.include_router(scoring_router, prefix=PREFIX)
app.include_router(knowledge_router, prefix=PREFIX)
app.include_router(chat_router, prefix=PREFIX)
app.include_router(dashboard_router, prefix=PREFIX)
app.include_router(users_router, prefix=PREFIX)
app.include_router(search_router, prefix=PREFIX)
app.include_router(onboarding_router, prefix=PREFIX)
app.include_router(analytics_router, prefix=PREFIX)

# Serve uploads in dev
uploads_path = settings.STORAGE_PATH
os.makedirs(uploads_path, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=uploads_path), name="uploads")


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):  # noqa: ARG001
    origin = request.headers.get("origin", "")
    headers = {}
    if origin in settings.allowed_origins_list:
        headers["Access-Control-Allow-Origin"] = origin
        headers["Access-Control-Allow-Credentials"] = "true"
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
        headers=headers,
    )


@app.get("/health")
async def health():
    return {"status": "healthy", "version": "1.0.0"}


@app.on_event("startup")
async def startup():
    os.makedirs(settings.STORAGE_PATH, exist_ok=True)
