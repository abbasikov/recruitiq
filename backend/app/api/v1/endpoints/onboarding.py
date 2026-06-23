from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from typing import Optional
from datetime import datetime, timedelta, timezone

from app.db.session import get_db
from app.models.models import (
    OnboardingTemplate, OnboardingTemplateTask, OnboardingPlan, 
    OnboardingTask, OnboardingTaskStatus, User, Candidate
)
from app.schemas.schemas import (
    OnboardingTemplateCreate, OnboardingTemplateUpdate, OnboardingTemplateResponse,
    OnboardingPlanCreate, OnboardingPlanResponse, OnboardingTaskUpdate, 
    OnboardingTaskResponse, PaginatedResponse
)
from app.auth.dependencies import get_current_user, require_non_viewer

router = APIRouter(prefix="/onboarding", tags=["onboarding"])


# ── Templates ─────────────────────────────────────────────────────────────────

@router.get("/templates", response_model=list[OnboardingTemplateResponse])
async def list_templates(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(OnboardingTemplate)
        .where(OnboardingTemplate.organization_id == current_user.organization_id)
        .options(selectinload(OnboardingTemplate.tasks))
        .order_by(OnboardingTemplate.created_at.desc())
    )
    return result.scalars().all()


@router.post("/templates", response_model=OnboardingTemplateResponse, status_code=201)
async def create_template(
    data: OnboardingTemplateCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_non_viewer),
):
    template = OnboardingTemplate(
        organization_id=current_user.organization_id,
        name=data.name,
        description=data.description,
    )
    db.add(template)
    await db.flush()

    # Add tasks
    for task_data in data.tasks:
        task = OnboardingTemplateTask(
            template_id=template.id,
            **task_data.model_dump()
        )
        db.add(task)

    await db.flush()
    await db.refresh(template)
    
    # Load tasks
    result = await db.execute(
        select(OnboardingTemplate)
        .where(OnboardingTemplate.id == template.id)
        .options(selectinload(OnboardingTemplate.tasks))
    )
    return result.scalar_one()


@router.get("/templates/{template_id}", response_model=OnboardingTemplateResponse)
async def get_template(
    template_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(OnboardingTemplate)
        .where(
            OnboardingTemplate.id == template_id,
            OnboardingTemplate.organization_id == current_user.organization_id,
        )
        .options(selectinload(OnboardingTemplate.tasks))
    )
    template = result.scalar_one_or_none()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    return template


@router.patch("/templates/{template_id}", response_model=OnboardingTemplateResponse)
async def update_template(
    template_id: str,
    data: OnboardingTemplateUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_non_viewer),
):
    result = await db.execute(
        select(OnboardingTemplate)
        .where(
            OnboardingTemplate.id == template_id,
            OnboardingTemplate.organization_id == current_user.organization_id,
        )
        .options(selectinload(OnboardingTemplate.tasks))
    )
    template = result.scalar_one_or_none()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(template, field, value)
    
    await db.flush()
    await db.refresh(template)
    return template


@router.delete("/templates/{template_id}", status_code=204)
async def delete_template(
    template_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_non_viewer),
):
    result = await db.execute(
        select(OnboardingTemplate).where(
            OnboardingTemplate.id == template_id,
            OnboardingTemplate.organization_id == current_user.organization_id,
        )
    )
    template = result.scalar_one_or_none()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    await db.delete(template)


# ── Plans ─────────────────────────────────────────────────────────────────────

@router.get("/plans", response_model=PaginatedResponse)
async def list_plans(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    candidate_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = (
        select(OnboardingPlan)
        .where(OnboardingPlan.organization_id == current_user.organization_id)
        .options(
            selectinload(OnboardingPlan.candidate),
            selectinload(OnboardingPlan.tasks)
        )
    )
    if candidate_id:
        q = q.where(OnboardingPlan.candidate_id == candidate_id)

    total_result = await db.execute(select(func.count()).select_from(q.subquery()))
    total = total_result.scalar_one()

    q = q.order_by(OnboardingPlan.created_at.desc()).offset((page - 1) * size).limit(size)
    result = await db.execute(q)
    plans = result.scalars().all()

    return PaginatedResponse(
        items=[OnboardingPlanResponse.model_validate(p) for p in plans],
        total=total, page=page, size=size, pages=(total + size - 1) // size,
    )


@router.post("/plans", response_model=OnboardingPlanResponse, status_code=201)
async def create_plan(
    data: OnboardingPlanCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_non_viewer),
):
    # Verify candidate exists
    cand_result = await db.execute(
        select(Candidate).where(
            Candidate.id == data.candidate_id,
            Candidate.organization_id == current_user.organization_id,
        )
    )
    if not cand_result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Candidate not found")

    # Create plan
    plan = OnboardingPlan(
        organization_id=current_user.organization_id,
        candidate_id=data.candidate_id,
        template_id=data.template_id,
        start_date=data.start_date,
        assigned_to=data.assigned_to,
        notes=data.notes,
    )
    db.add(plan)
    await db.flush()

    # If template is provided, copy tasks from template
    if data.template_id:
        template_result = await db.execute(
            select(OnboardingTemplate)
            .where(OnboardingTemplate.id == data.template_id)
            .options(selectinload(OnboardingTemplate.tasks))
        )
        template = template_result.scalar_one_or_none()
        if template:
            for template_task in template.tasks:
                due_date = data.start_date + timedelta(days=template_task.days_from_start)
                task = OnboardingTask(
                    plan_id=plan.id,
                    title=template_task.title,
                    description=template_task.description,
                    category=template_task.category,
                    due_date=due_date,
                    is_required=template_task.is_required,
                    order_index=template_task.order_index,
                )
                db.add(task)

    await db.flush()
    
    # Reload with relationships
    result = await db.execute(
        select(OnboardingPlan)
        .where(OnboardingPlan.id == plan.id)
        .options(
            selectinload(OnboardingPlan.candidate),
            selectinload(OnboardingPlan.tasks)
        )
    )
    return result.scalar_one()


@router.get("/plans/{plan_id}", response_model=OnboardingPlanResponse)
async def get_plan(
    plan_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(OnboardingPlan)
        .where(
            OnboardingPlan.id == plan_id,
            OnboardingPlan.organization_id == current_user.organization_id,
        )
        .options(
            selectinload(OnboardingPlan.candidate),
            selectinload(OnboardingPlan.tasks)
        )
    )
    plan = result.scalar_one_or_none()
    if not plan:
        raise HTTPException(status_code=404, detail="Onboarding plan not found")
    return plan


@router.patch("/plans/{plan_id}/tasks/{task_id}", response_model=OnboardingTaskResponse)
async def update_task(
    plan_id: str,
    task_id: str,
    data: OnboardingTaskUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_non_viewer),
):
    # Verify plan belongs to org
    plan_result = await db.execute(
        select(OnboardingPlan).where(
            OnboardingPlan.id == plan_id,
            OnboardingPlan.organization_id == current_user.organization_id,
        )
    )
    if not plan_result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Plan not found")

    # Get task
    task_result = await db.execute(
        select(OnboardingTask).where(
            OnboardingTask.id == task_id,
            OnboardingTask.plan_id == plan_id,
        )
    )
    task = task_result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    # Update task
    if data.status:
        task.status = OnboardingTaskStatus(data.status)
        if data.status == "completed":
            task.completed_at = datetime.now(timezone.utc)
            task.completed_by = current_user.id
    if data.notes:
        task.notes = data.notes

    await db.flush()
    await db.refresh(task)
    return task
