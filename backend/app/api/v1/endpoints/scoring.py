from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.db.session import get_db
from app.models.models import CandidateScore, Candidate, Job, User
from app.schemas.schemas import CandidateScoreResponse
from app.auth.dependencies import get_current_user, require_non_viewer
from app.ai.candidate_matcher import match_candidate_to_job, rank_candidates_for_job

router = APIRouter(prefix="/scoring", tags=["scoring"])


@router.post("/match", response_model=CandidateScoreResponse)
async def score_candidate(
    candidate_id: str,
    job_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_non_viewer),
):
    cand_result = await db.execute(
        select(Candidate).where(
            Candidate.id == candidate_id,
            Candidate.organization_id == current_user.organization_id,
        )
    )
    candidate = cand_result.scalar_one_or_none()
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    job_result = await db.execute(
        select(Job).where(Job.id == job_id, Job.organization_id == current_user.organization_id)
    )
    job = job_result.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    try:
        result = await match_candidate_to_job(candidate, job)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"AI scoring failed: {e}") from e

    existing = await db.execute(
        select(CandidateScore).where(
            CandidateScore.candidate_id == candidate_id,
            CandidateScore.job_id == job_id,
        )
    )
    score = existing.scalar_one_or_none()
    if score:
        for k, v in result.items():
            setattr(score, k, v)
    else:
        score = CandidateScore(
            organization_id=current_user.organization_id,
            candidate_id=candidate_id,
            job_id=job_id,
            **result,
        )
        db.add(score)

    await db.flush()
    await db.commit()
    await db.refresh(score)
    score.candidate = candidate
    return score


@router.get("/rankings/{job_id}", response_model=list[CandidateScoreResponse])
async def get_job_rankings(
    job_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(CandidateScore)
        .where(
            CandidateScore.job_id == job_id,
            CandidateScore.organization_id == current_user.organization_id,
        )
        .options(selectinload(CandidateScore.candidate))
        .order_by(CandidateScore.match_score.desc())
    )
    return result.scalars().all()


@router.post("/rank-all/{job_id}")
async def rank_all_candidates(
    job_id: str,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_non_viewer),
):
    job_result = await db.execute(
        select(Job).where(Job.id == job_id, Job.organization_id == current_user.organization_id)
    )
    job = job_result.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    background_tasks.add_task(rank_candidates_for_job, job_id, current_user.organization_id)
    return {"message": "Ranking started in background", "job_id": job_id}
