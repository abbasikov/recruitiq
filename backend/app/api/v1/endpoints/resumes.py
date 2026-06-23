import os
import uuid
import json
import aiofiles
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.session import get_db
from app.models.models import Candidate, Document, DocumentType, User
from app.schemas.schemas import CandidateResponse
from app.auth.dependencies import get_current_user, require_non_viewer
from app.ai.resume_parser import parse_resume
from app.core.config import settings

router = APIRouter(prefix="/resumes", tags=["resumes"])

ALLOWED_TYPES = {"application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"}
MAX_SIZE = 10 * 1024 * 1024  # 10 MB


@router.post("/upload", response_model=CandidateResponse, status_code=201)
async def upload_resume(
    file: UploadFile = File(...),
    job_id: str = Form(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_non_viewer),
):
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail="Only PDF and DOCX files are supported")

    content = await file.read()
    if len(content) > MAX_SIZE:
        raise HTTPException(status_code=400, detail="File size exceeds 10MB limit")

    # Store file
    upload_dir = os.path.join(settings.STORAGE_PATH, current_user.organization_id, "resumes")
    os.makedirs(upload_dir, exist_ok=True)
    file_ext = os.path.splitext(file.filename)[1]
    stored_name = f"{uuid.uuid4()}{file_ext}"
    file_path = os.path.join(upload_dir, stored_name)

    async with aiofiles.open(file_path, "wb") as f:
        await f.write(content)

    # Parse resume with AI
    try:
        parsed = await parse_resume(content, file.content_type)
        print(f"DEBUG: Parsed resume data: {json.dumps({k: v for k, v in parsed.items() if k != 'raw_text'}, indent=2)}")
    except Exception as e:
        print(f"ERROR parsing resume: {e}")
        parsed = {
            "name": file.filename.replace(file_ext, ""),
            "email": f"unknown_{uuid.uuid4().hex[:6]}@unknown.com",
            "skills": [],
        }

    # Upsert candidate
    email = parsed.get("email", f"unknown_{uuid.uuid4().hex[:6]}@unknown.com")
    existing = await db.execute(
        select(Candidate).where(
            Candidate.organization_id == current_user.organization_id,
            Candidate.email == email,
        )
    )
    candidate = existing.scalar_one_or_none()

    if not candidate:
        candidate = Candidate(
            organization_id=current_user.organization_id,
            full_name=parsed.get("name", "Unknown"),
            email=email,
            phone=parsed.get("phone"),
            location=parsed.get("location"),
            linkedin_url=parsed.get("linkedin"),
            github_url=parsed.get("github"),
            portfolio_url=parsed.get("portfolio"),
            skills=parsed.get("skills", []),
            years_experience=parsed.get("years_experience"),
            current_title=parsed.get("current_title"),
            current_company=parsed.get("current_company"),
            summary=parsed.get("summary"),
            work_history=parsed.get("work_history", []),
            education=parsed.get("education", []),
            certifications=parsed.get("certifications", []),
            projects=parsed.get("projects", []),
            resume_text=parsed.get("raw_text", ""),
        )
        db.add(candidate)
        await db.flush()
    else:
        # Update existing candidate with new resume data
        candidate.phone = parsed.get("phone") or candidate.phone
        candidate.location = parsed.get("location") or candidate.location
        candidate.linkedin_url = parsed.get("linkedin") or candidate.linkedin_url
        candidate.github_url = parsed.get("github") or candidate.github_url
        candidate.portfolio_url = parsed.get("portfolio") or candidate.portfolio_url
        candidate.skills = parsed.get("skills", []) or candidate.skills
        candidate.years_experience = parsed.get("years_experience") or candidate.years_experience
        candidate.current_title = parsed.get("current_title") or candidate.current_title
        candidate.current_company = parsed.get("current_company") or candidate.current_company
        candidate.summary = parsed.get("summary") or candidate.summary
        candidate.work_history = parsed.get("work_history", []) or candidate.work_history
        candidate.education = parsed.get("education", []) or candidate.education
        candidate.certifications = parsed.get("certifications", []) or candidate.certifications
        candidate.projects = parsed.get("projects", []) or candidate.projects
        candidate.resume_text = parsed.get("raw_text", "")

    doc = Document(
        organization_id=current_user.organization_id,
        candidate_id=candidate.id,
        file_name=file.filename,
        file_path=file_path,
        file_size=len(content),
        mime_type=file.content_type,
        document_type=DocumentType.RESUME,
        is_parsed=True,
    )
    db.add(doc)
    await db.flush()
    await db.commit()
    await db.refresh(candidate)
    return candidate
