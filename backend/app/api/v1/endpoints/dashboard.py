from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone, timedelta

from app.db.session import get_db
from app.models.models import Job, Candidate, Interview, Application, ActivityLog, User, JobStatus, InterviewStatus, ApplicationStage
from app.schemas.schemas import DashboardStats, UserResponse, InviteUserRequest, UserUpdate
from app.auth.dependencies import get_current_user, require_admin
from app.core.security import hash_password

dashboard_router = APIRouter(prefix="/dashboard", tags=["dashboard"])
users_router = APIRouter(prefix="/users", tags=["users"])


@dashboard_router.get("", response_model=DashboardStats)
async def get_dashboard(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id

    open_jobs = await db.execute(
        select(func.count(Job.id)).where(Job.organization_id == org_id, Job.status == JobStatus.OPEN)
    )
    total_candidates = await db.execute(
        select(func.count(Candidate.id)).where(Candidate.organization_id == org_id)
    )
    interviews_scheduled = await db.execute(
        select(func.count(Interview.id)).where(
            Interview.organization_id == org_id,
            Interview.status == InterviewStatus.SCHEDULED,
            Interview.scheduled_at >= datetime.now(timezone.utc),
        )
    )
    pipeline_candidates = await db.execute(
        select(func.count(Application.id)).where(
            Application.organization_id == org_id,
            Application.stage.in_([ApplicationStage.SHORTLISTED, ApplicationStage.INTERVIEW, ApplicationStage.OFFER]),
        )
    )

    recent_apps_result = await db.execute(
        select(Application, Candidate, Job)
        .join(Candidate, Application.candidate_id == Candidate.id)
        .join(Job, Application.job_id == Job.id)
        .where(Application.organization_id == org_id)
        .order_by(Application.created_at.desc())
        .limit(5)
    )
    recent_applications = [
        {
            "candidate_name": row.Candidate.full_name,
            "job_title": row.Job.title,
            "stage": row.Application.stage.value,
            "applied_at": row.Application.applied_at.isoformat(),
        }
        for row in recent_apps_result.all()
    ]

    recent_activity_result = await db.execute(
        select(ActivityLog)
        .where(ActivityLog.organization_id == org_id)
        .order_by(ActivityLog.created_at.desc())
        .limit(10)
    )
    recent_activity = [
        {
            "action": log.action,
            "old_value": log.old_value,
            "new_value": log.new_value,
            "created_at": log.created_at.isoformat(),
        }
        for log in recent_activity_result.scalars().all()
    ]

    return DashboardStats(
        open_jobs=open_jobs.scalar_one(),
        total_candidates=total_candidates.scalar_one(),
        interviews_scheduled=interviews_scheduled.scalar_one(),
        pipeline_candidates=pipeline_candidates.scalar_one(),
        recent_applications=recent_applications,
        recent_activity=recent_activity,
    )


@users_router.get("", response_model=list[UserResponse])
async def list_users(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(User).where(User.organization_id == current_user.organization_id)
    )
    return result.scalars().all()


@users_router.post("", response_model=UserResponse, status_code=201)
async def invite_user(
    data: InviteUserRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    from sqlalchemy import and_
    existing = await db.execute(
        select(User).where(and_(User.organization_id == current_user.organization_id, User.email == data.email))
    )
    if existing.scalar_one_or_none():
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail="User with this email already exists")

    user = User(
        organization_id=current_user.organization_id,
        email=data.email,
        full_name=data.full_name,
        role=data.role,
        hashed_password=hash_password(data.password),
    )
    db.add(user)
    await db.flush()
    await db.refresh(user)
    return user


@users_router.patch("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: str,
    data: UserUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    from fastapi import HTTPException
    result = await db.execute(
        select(User).where(User.id == user_id, User.organization_id == current_user.organization_id)
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(user, field, value)
    await db.flush()
    await db.refresh(user)
    return user
