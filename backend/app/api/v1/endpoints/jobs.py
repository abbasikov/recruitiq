from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from sqlalchemy.orm import selectinload
from typing import Optional

from app.db.session import get_db
from app.models.models import Job, Application, User
from app.schemas.schemas import JobCreate, JobUpdate, JobResponse, PaginatedResponse
from app.auth.dependencies import get_current_user, require_non_viewer

router = APIRouter(prefix="/jobs", tags=["jobs"])


@router.get("", response_model=PaginatedResponse)
async def list_jobs(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    status: Optional[str] = None,
    department: Optional[str] = None,
    employment_type: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(Job).where(Job.organization_id == current_user.organization_id)
    if search:
        q = q.where(or_(Job.title.ilike(f"%{search}%"), Job.department.ilike(f"%{search}%")))
    if status:
        q = q.where(Job.status == status)
    if department:
        q = q.where(Job.department == department)
    if employment_type:
        q = q.where(Job.employment_type == employment_type)

    total_result = await db.execute(select(func.count()).select_from(q.subquery()))
    total = total_result.scalar_one()

    q = q.order_by(Job.created_at.desc()).offset((page - 1) * size).limit(size)
    result = await db.execute(q)
    jobs = result.scalars().all()

    # Enrich with application counts
    job_ids = [j.id for j in jobs]
    count_result = await db.execute(
        select(Application.job_id, func.count(Application.id))
        .where(Application.job_id.in_(job_ids))
        .group_by(Application.job_id)
    )
    counts = {row[0]: row[1] for row in count_result.all()}

    items = []
    for j in jobs:
        jr = JobResponse.model_validate(j)
        jr.application_count = counts.get(j.id, 0)
        items.append(jr)

    return PaginatedResponse(items=items, total=total, page=page, size=size, pages=(total + size - 1) // size)


@router.post("", response_model=JobResponse, status_code=201)
async def create_job(
    data: JobCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_non_viewer),
):
    job = Job(**data.model_dump(), organization_id=current_user.organization_id, created_by=current_user.id)
    db.add(job)
    await db.flush()
    await db.refresh(job)
    return job


@router.get("/{job_id}", response_model=JobResponse)
async def get_job(
    job_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Job).where(Job.id == job_id, Job.organization_id == current_user.organization_id)
    )
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    count_result = await db.execute(
        select(func.count(Application.id)).where(Application.job_id == job_id)
    )
    jr = JobResponse.model_validate(job)
    jr.application_count = count_result.scalar_one()
    return jr


@router.patch("/{job_id}", response_model=JobResponse)
async def update_job(
    job_id: str,
    data: JobUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_non_viewer),
):
    result = await db.execute(
        select(Job).where(Job.id == job_id, Job.organization_id == current_user.organization_id)
    )
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(job, field, value)
    await db.flush()
    await db.refresh(job)
    return job


@router.delete("/{job_id}", status_code=204)
async def delete_job(
    job_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_non_viewer),
):
    result = await db.execute(
        select(Job).where(Job.id == job_id, Job.organization_id == current_user.organization_id)
    )
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    await db.delete(job)
