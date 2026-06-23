from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_

from app.db.session import get_db
from app.models.models import Job, Candidate, Interview, User
from app.auth.dependencies import get_current_user

router = APIRouter(prefix="/search", tags=["search"])


@router.get("")
async def global_search(
    q: str = Query(..., min_length=1),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id

    jobs_result = await db.execute(
        select(Job).where(
            Job.organization_id == org_id,
            or_(Job.title.ilike(f"%{q}%"), Job.department.ilike(f"%{q}%"), Job.description.ilike(f"%{q}%")),
        ).limit(5)
    )
    jobs = [{"type": "job", "id": j.id, "title": j.title, "subtitle": j.department or "", "status": j.status.value}
            for j in jobs_result.scalars().all()]

    cands_result = await db.execute(
        select(Candidate).where(
            Candidate.organization_id == org_id,
            or_(
                Candidate.full_name.ilike(f"%{q}%"),
                Candidate.email.ilike(f"%{q}%"),
                Candidate.current_title.ilike(f"%{q}%"),
            ),
        ).limit(5)
    )
    candidates = [
        {"type": "candidate", "id": c.id, "title": c.full_name, "subtitle": c.current_title or c.email}
        for c in cands_result.scalars().all()
    ]

    interviews_result = await db.execute(
        select(Interview).where(
            Interview.organization_id == org_id,
            Interview.title.ilike(f"%{q}%"),
        ).limit(5)
    )
    interviews = [
        {"type": "interview", "id": i.id, "title": i.title, "subtitle": i.interview_type}
        for i in interviews_result.scalars().all()
    ]

    return {"results": jobs + candidates + interviews, "query": q}
