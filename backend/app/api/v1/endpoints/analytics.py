from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, case, and_, extract
from datetime import datetime, timedelta, timezone
from typing import Optional
import csv
import io

from app.db.session import get_db
from app.models.models import (
    Job, Candidate, Application, Interview, ApplicationStage, User
)
from app.auth.dependencies import get_current_user

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/time-to-hire")
async def time_to_hire_metrics(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    job_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Calculate time-to-hire metrics.
    Returns average days from application to hire.
    """
    q = select(
        func.avg(
            extract('epoch', Application.stage_updated_at - Application.applied_at) / 86400
        ).label('avg_days'),
        func.count(Application.id).label('total_hires')
    ).where(
        Application.organization_id == current_user.organization_id,
        Application.stage == ApplicationStage.HIRED
    )

    if start_date:
        q = q.where(Application.stage_updated_at >= datetime.fromisoformat(start_date))
    if end_date:
        q = q.where(Application.stage_updated_at <= datetime.fromisoformat(end_date))
    if job_id:
        q = q.where(Application.job_id == job_id)

    result = await db.execute(q)
    row = result.one()

    return {
        "average_days_to_hire": round(row.avg_days, 1) if row.avg_days else 0,
        "total_hires": row.total_hires or 0,
    }


@router.get("/pipeline-metrics")
async def pipeline_metrics(
    job_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get pipeline conversion metrics by stage.
    """
    q = select(
        Application.stage,
        func.count(Application.id).label('count')
    ).where(
        Application.organization_id == current_user.organization_id
    ).group_by(Application.stage)

    if job_id:
        q = q.where(Application.job_id == job_id)

    result = await db.execute(q)
    rows = result.all()

    stages = {row.stage.value: row.count for row in rows}
    total = sum(stages.values())

    # Calculate conversion rates
    metrics = []
    for stage in ["applied", "shortlisted", "interview", "offer", "hired"]:
        count = stages.get(stage, 0)
        metrics.append({
            "stage": stage,
            "count": count,
            "percentage": round((count / total * 100) if total > 0 else 0, 1)
        })

    return {
        "total_applications": total,
        "stages": metrics,
        "conversion_rate": round((stages.get("hired", 0) / total * 100) if total > 0 else 0, 1)
    }


@router.get("/source-effectiveness")
async def source_effectiveness(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Track where candidates are coming from (resume upload, manual entry, etc).
    Note: This is a placeholder - you'd need to add source tracking to candidates.
    """
    # For now, return basic stats
    q = select(
        func.count(Candidate.id).label('total'),
        func.count(case((Candidate.resume_text != None, Candidate.id))).label('from_resume')
    ).where(
        Candidate.organization_id == current_user.organization_id
    )

    if start_date:
        q = q.where(Candidate.created_at >= datetime.fromisoformat(start_date))
    if end_date:
        q = q.where(Candidate.created_at <= datetime.fromisoformat(end_date))

    result = await db.execute(q)
    row = result.one()

    return {
        "total_candidates": row.total,
        "from_resume_upload": row.from_resume,
        "from_manual_entry": row.total - row.from_resume,
    }


@router.get("/recruiter-performance")
async def recruiter_performance(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Performance metrics per recruiter.
    """
    # Count jobs created per user
    q = select(
        Job.created_by,
        User.full_name,
        func.count(Job.id).label('jobs_created')
    ).join(
        User, Job.created_by == User.id
    ).where(
        Job.organization_id == current_user.organization_id,
        Job.created_by.isnot(None)
    ).group_by(Job.created_by, User.full_name)

    if start_date:
        q = q.where(Job.created_at >= datetime.fromisoformat(start_date))
    if end_date:
        q = q.where(Job.created_at <= datetime.fromisoformat(end_date))

    result = await db.execute(q)
    rows = result.all()

    return {
        "recruiters": [
            {
                "user_id": row.created_by,
                "name": row.full_name,
                "jobs_created": row.jobs_created,
            }
            for row in rows
        ]
    }


@router.get("/export/applications")
async def export_applications(
    format: str = Query("csv", regex="^(csv|json)$"),
    job_id: Optional[str] = None,
    stage: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Export applications data to CSV or JSON.
    """
    from sqlalchemy.orm import selectinload

    q = (
        select(Application)
        .where(Application.organization_id == current_user.organization_id)
        .options(
            selectinload(Application.candidate),
            selectinload(Application.job)
        )
    )

    if job_id:
        q = q.where(Application.job_id == job_id)
    if stage:
        q = q.where(Application.stage == stage)

    result = await db.execute(q)
    applications = result.scalars().all()

    if format == "csv":
        # Generate CSV
        output = io.StringIO()
        writer = csv.writer(output)
        
        # Header
        writer.writerow([
            "Application ID", "Candidate Name", "Candidate Email",
            "Job Title", "Stage", "Applied At", "Last Updated"
        ])
        
        # Data
        for app in applications:
            writer.writerow([
                app.id,
                app.candidate.full_name if app.candidate else "",
                app.candidate.email if app.candidate else "",
                app.job.title if app.job else "",
                app.stage.value,
                app.applied_at.isoformat() if app.applied_at else "",
                app.updated_at.isoformat() if app.updated_at else "",
            ])
        
        csv_data = output.getvalue()
        return Response(
            content=csv_data,
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=applications_{datetime.now().strftime('%Y%m%d')}.csv"}
        )
    else:
        # Return JSON
        return {
            "applications": [
                {
                    "id": app.id,
                    "candidate_name": app.candidate.full_name if app.candidate else None,
                    "candidate_email": app.candidate.email if app.candidate else None,
                    "job_title": app.job.title if app.job else None,
                    "stage": app.stage.value,
                    "applied_at": app.applied_at.isoformat() if app.applied_at else None,
                    "updated_at": app.updated_at.isoformat() if app.updated_at else None,
                }
                for app in applications
            ]
        }


@router.get("/export/candidates")
async def export_candidates(
    format: str = Query("csv", regex="^(csv|json)$"),
    status: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Export candidates data to CSV or JSON.
    """
    q = select(Candidate).where(Candidate.organization_id == current_user.organization_id)
    
    if status:
        q = q.where(Candidate.status == status)

    result = await db.execute(q)
    candidates = result.scalars().all()

    if format == "csv":
        output = io.StringIO()
        writer = csv.writer(output)
        
        writer.writerow([
            "ID", "Name", "Email", "Phone", "Location",
            "Current Title", "Years Experience", "Status", "Created At"
        ])
        
        for c in candidates:
            writer.writerow([
                c.id, c.full_name, c.email, c.phone or "", c.location or "",
                c.current_title or "", c.years_experience or "", c.status.value,
                c.created_at.isoformat()
            ])
        
        csv_data = output.getvalue()
        return Response(
            content=csv_data,
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=candidates_{datetime.now().strftime('%Y%m%d')}.csv"}
        )
    else:
        return {
            "candidates": [
                {
                    "id": c.id,
                    "name": c.full_name,
                    "email": c.email,
                    "phone": c.phone,
                    "location": c.location,
                    "current_title": c.current_title,
                    "years_experience": c.years_experience,
                    "status": c.status.value,
                    "created_at": c.created_at.isoformat(),
                }
                for c in candidates
            ]
        }
