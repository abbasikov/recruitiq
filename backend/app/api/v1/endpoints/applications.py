from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from typing import Optional
from datetime import datetime, timezone

from app.db.session import get_db
from app.models.models import Application, Job, Candidate, ActivityLog, User, ApplicationStage
from app.schemas.schemas import ApplicationCreate, ApplicationUpdate, ApplicationResponse, PaginatedResponse
from app.auth.dependencies import get_current_user, require_non_viewer

router = APIRouter(prefix="/applications", tags=["applications"])


@router.get("", response_model=PaginatedResponse)
async def list_applications(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    job_id: Optional[str] = None,
    candidate_id: Optional[str] = None,
    stage: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = (
        select(Application)
        .where(Application.organization_id == current_user.organization_id)
        .options(selectinload(Application.candidate), selectinload(Application.job))
    )
    if job_id:
        q = q.where(Application.job_id == job_id)
    if candidate_id:
        q = q.where(Application.candidate_id == candidate_id)
    if stage:
        q = q.where(Application.stage == stage)

    total_result = await db.execute(select(func.count()).select_from(q.subquery()))
    total = total_result.scalar_one()
    q = q.order_by(Application.created_at.desc()).offset((page - 1) * size).limit(size)
    result = await db.execute(q)
    apps = result.scalars().all()

    return PaginatedResponse(
        items=[ApplicationResponse.model_validate(a) for a in apps],
        total=total, page=page, size=size, pages=(total + size - 1) // size,
    )


@router.post("", response_model=ApplicationResponse, status_code=201)
async def create_application(
    data: ApplicationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_non_viewer),
):
    # Verify job & candidate belong to org
    job_result = await db.execute(
        select(Job).where(Job.id == data.job_id, Job.organization_id == current_user.organization_id)
    )
    if not job_result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Job not found")

    cand_result = await db.execute(
        select(Candidate).where(Candidate.id == data.candidate_id, Candidate.organization_id == current_user.organization_id)
    )
    if not cand_result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Candidate not found")

    existing = await db.execute(
        select(Application).where(Application.job_id == data.job_id, Application.candidate_id == data.candidate_id)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Application already exists for this job and candidate")

    app = Application(**data.model_dump(), organization_id=current_user.organization_id)
    db.add(app)
    await db.flush()

    log = ActivityLog(
        organization_id=current_user.organization_id,
        application_id=app.id,
        user_id=current_user.id,
        action="application_created",
        new_value=ApplicationStage.APPLIED.value,
    )
    db.add(log)
    await db.flush()
    await db.refresh(app)

    result = await db.execute(
        select(Application)
        .where(Application.id == app.id)
        .options(selectinload(Application.candidate), selectinload(Application.job))
    )
    return result.scalar_one()


@router.patch("/{application_id}", response_model=ApplicationResponse)
async def update_application(
    application_id: str,
    data: ApplicationUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_non_viewer),
):
    result = await db.execute(
        select(Application)
        .where(Application.id == application_id, Application.organization_id == current_user.organization_id)
        .options(selectinload(Application.candidate), selectinload(Application.job))
    )
    app = result.scalar_one_or_none()
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")

    old_stage = app.stage
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(app, field, value)
    if data.stage and data.stage != old_stage:
        app.stage_updated_at = datetime.now(timezone.utc)
        log = ActivityLog(
            organization_id=current_user.organization_id,
            application_id=app.id,
            user_id=current_user.id,
            action="stage_changed",
            old_value=old_stage.value,
            new_value=data.stage.value,
        )
        db.add(log)
    await db.flush()
    await db.refresh(app)
    return app


@router.get("/pipeline/board", response_model=dict)
async def get_pipeline_board(
    job_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = (
        select(Application)
        .where(Application.organization_id == current_user.organization_id)
        .options(selectinload(Application.candidate), selectinload(Application.job))
    )
    if job_id:
        q = q.where(Application.job_id == job_id)

    result = await db.execute(q)
    apps = result.scalars().all()

    board = {stage.value: [] for stage in ApplicationStage}
    for app in apps:
        board[app.stage.value].append(ApplicationResponse.model_validate(app).model_dump())

    return board
