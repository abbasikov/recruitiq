import json
from typing import Any
from openai import AsyncOpenAI
from tenacity import retry, stop_after_attempt, wait_exponential

from app.core.config import settings

client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
async def match_candidate_to_job(candidate, job) -> dict[str, Any]:
    candidate_summary = f"""
Name: {candidate.full_name}
Current Role: {candidate.current_title or 'N/A'}
Years Experience: {candidate.years_experience or 'Unknown'}
Skills: {', '.join(candidate.skills or [])}
Summary: {candidate.summary or ''}
Work History: {json.dumps(candidate.work_history or [], indent=2)[:2000]}
Education: {json.dumps(candidate.education or [], indent=2)[:500]}
"""

    job_summary = f"""
Title: {job.title}
Department: {job.department or 'N/A'}
Location: {job.location or 'N/A'}
Type: {job.employment_type.value}
Required Skills: {', '.join(job.skills or [])}
Description: {(job.description or '')[:1000]}
Requirements: {(job.requirements or '')[:1000]}
"""

    response = await client.chat.completions.create(
        model=settings.OPENAI_MODEL,
        messages=[
            {
                "role": "system",
                "content": """You are an expert HR analyst. Analyze a candidate's profile against a job description and provide a detailed match assessment. Return JSON only.
                
Return this exact JSON structure:
{
  "match_score": <0-100 float>,
  "skill_overlap_score": <0-100 float>,
  "experience_score": <0-100 float>,
  "strengths": [<list of 3-5 strength strings>],
  "weaknesses": [<list of 2-4 weakness strings>],
  "missing_skills": [<list of skills candidate lacks>],
  "experience_alignment": "<brief paragraph about experience match>",
  "summary": "<2-3 sentence executive summary of the match>"
}""",
            },
            {
                "role": "user",
                "content": f"Job:\n{job_summary}\n\nCandidate:\n{candidate_summary}",
            },
        ],
        response_format={"type": "json_object"},
        max_tokens=1000,
        temperature=0,
    )

    result = json.loads(response.choices[0].message.content)
    return {
        "match_score": float(result.get("match_score", 50)),
        "skill_overlap_score": float(result.get("skill_overlap_score", 50)),
        "experience_score": float(result.get("experience_score", 50)),
        "strengths": result.get("strengths", []),
        "weaknesses": result.get("weaknesses", []),
        "missing_skills": result.get("missing_skills", []),
        "experience_alignment": result.get("experience_alignment", ""),
        "summary": result.get("summary", ""),
    }


async def rank_candidates_for_job(job_id: str, organization_id: str):
    """Background task to rank all applicants for a job."""
    from app.db.session import AsyncSessionLocal
    from app.models.models import Application, Candidate, Job, CandidateScore
    from sqlalchemy import select
    from sqlalchemy.orm import selectinload

    async with AsyncSessionLocal() as db:
        job_result = await db.execute(select(Job).where(Job.id == job_id))
        job = job_result.scalar_one_or_none()
        if not job:
            return

        apps_result = await db.execute(
            select(Application)
            .where(Application.job_id == job_id, Application.organization_id == organization_id)
            .options(selectinload(Application.candidate))
        )
        applications = apps_result.scalars().all()

        scores = []
        for app in applications:
            result = await match_candidate_to_job(app.candidate, job)
            existing = await db.execute(
                select(CandidateScore).where(
                    CandidateScore.candidate_id == app.candidate_id,
                    CandidateScore.job_id == job_id,
                )
            )
            score = existing.scalar_one_or_none()
            if score:
                for k, v in result.items():
                    setattr(score, k, v)
            else:
                score = CandidateScore(
                    organization_id=organization_id,
                    candidate_id=app.candidate_id,
                    job_id=job_id,
                    **result,
                )
                db.add(score)
            scores.append((app.candidate_id, result["match_score"]))

        # Assign ranks
        scores.sort(key=lambda x: x[1], reverse=True)
        for rank, (cand_id, _) in enumerate(scores, 1):
            rank_result = await db.execute(
                select(CandidateScore).where(
                    CandidateScore.candidate_id == cand_id,
                    CandidateScore.job_id == job_id,
                )
            )
            score_obj = rank_result.scalar_one_or_none()
            if score_obj:
                score_obj.overall_rank = rank

        await db.commit()
