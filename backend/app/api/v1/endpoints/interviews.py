from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from typing import Optional

from app.db.session import get_db
from app.models.models import Interview, User
from app.schemas.schemas import InterviewCreate, InterviewUpdate, InterviewResponse, PaginatedResponse
from app.auth.dependencies import get_current_user, require_non_viewer

router = APIRouter(prefix="/interviews", tags=["interviews"])


@router.get("", response_model=PaginatedResponse)
async def list_interviews(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    job_id: Optional[str] = None,
    candidate_id: Optional[str] = None,
    status: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = (
        select(Interview)
        .where(Interview.organization_id == current_user.organization_id)
        .options(selectinload(Interview.candidate), selectinload(Interview.job))
    )
    if job_id:
        q = q.where(Interview.job_id == job_id)
    if candidate_id:
        q = q.where(Interview.candidate_id == candidate_id)
    if status:
        q = q.where(Interview.status == status)

    total_result = await db.execute(select(func.count()).select_from(q.subquery()))
    total = total_result.scalar_one()
    q = q.order_by(Interview.scheduled_at.asc()).offset((page - 1) * size).limit(size)
    result = await db.execute(q)
    interviews = result.scalars().all()

    return PaginatedResponse(
        items=[InterviewResponse.model_validate(i) for i in interviews],
        total=total, page=page, size=size, pages=(total + size - 1) // size,
    )


@router.post("", response_model=InterviewResponse, status_code=201)
async def create_interview(
    data: InterviewCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_non_viewer),
):
    interview = Interview(
        **data.model_dump(),
        organization_id=current_user.organization_id,
        created_by=current_user.id,
    )
    db.add(interview)
    await db.flush()

    result = await db.execute(
        select(Interview)
        .where(Interview.id == interview.id)
        .options(selectinload(Interview.candidate), selectinload(Interview.job))
    )
    return result.scalar_one()


@router.get("/{interview_id}", response_model=InterviewResponse)
async def get_interview(
    interview_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Interview)
        .where(Interview.id == interview_id, Interview.organization_id == current_user.organization_id)
        .options(selectinload(Interview.candidate), selectinload(Interview.job))
    )
    interview = result.scalar_one_or_none()
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")
    return interview


@router.patch("/{interview_id}", response_model=InterviewResponse)
async def update_interview(
    interview_id: str,
    data: InterviewUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_non_viewer),
):
    result = await db.execute(
        select(Interview)
        .where(Interview.id == interview_id, Interview.organization_id == current_user.organization_id)
        .options(selectinload(Interview.candidate), selectinload(Interview.job))
    )
    interview = result.scalar_one_or_none()
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(interview, field, value)
    await db.flush()
    await db.refresh(interview)
    return interview


@router.delete("/{interview_id}", status_code=204)
async def delete_interview(
    interview_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_non_viewer),
):
    result = await db.execute(
        select(Interview).where(
            Interview.id == interview_id,
            Interview.organization_id == current_user.organization_id,
        )
    )
    interview = result.scalar_one_or_none()
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")
    await db.delete(interview)
