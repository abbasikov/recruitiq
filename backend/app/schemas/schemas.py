from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Optional, List, Any
from datetime import datetime
from app.models.models import (
    UserRole, JobStatus, EmploymentType, CandidateStatus,
    ApplicationStage, InterviewStatus, DocumentType
)


# ── Auth ──────────────────────────────────────────────────────────────────────

class RegisterRequest(BaseModel):
    organization_name: str = Field(..., min_length=2, max_length=255)
    full_name: str = Field(..., min_length=2, max_length=255)
    email: EmailStr
    password: str = Field(..., min_length=8)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class RefreshRequest(BaseModel):
    refresh_token: str


# ── Organization ──────────────────────────────────────────────────────────────

class OrganizationBase(BaseModel):
    name: str
    description: Optional[str] = None
    website: Optional[str] = None
    industry: Optional[str] = None
    size: Optional[str] = None


class OrganizationResponse(OrganizationBase):
    id: str
    slug: str
    logo_url: Optional[str] = None
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


# ── User ──────────────────────────────────────────────────────────────────────

class UserResponse(BaseModel):
    id: str
    organization_id: str
    email: str
    full_name: str
    role: UserRole
    is_active: bool
    avatar_url: Optional[str] = None
    last_login: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    role: Optional[UserRole] = None
    is_active: Optional[bool] = None


class InviteUserRequest(BaseModel):
    email: EmailStr
    full_name: str
    role: UserRole = UserRole.RECRUITER
    password: str = Field(..., min_length=8)


# ── Job ───────────────────────────────────────────────────────────────────────

class JobCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=255)
    department: Optional[str] = None
    location: Optional[str] = None
    employment_type: EmploymentType = EmploymentType.FULL_TIME
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    salary_currency: str = "USD"
    description: Optional[str] = None
    requirements: Optional[str] = None
    skills: List[str] = []
    status: JobStatus = JobStatus.DRAFT


class JobUpdate(BaseModel):
    title: Optional[str] = None
    department: Optional[str] = None
    location: Optional[str] = None
    employment_type: Optional[EmploymentType] = None
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    salary_currency: Optional[str] = None
    description: Optional[str] = None
    requirements: Optional[str] = None
    skills: Optional[List[str]] = None
    status: Optional[JobStatus] = None


class JobResponse(BaseModel):
    id: str
    organization_id: str
    title: str
    department: Optional[str] = None
    location: Optional[str] = None
    employment_type: EmploymentType
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    salary_currency: str
    description: Optional[str] = None
    requirements: Optional[str] = None
    skills: List[str] = []
    status: JobStatus
    views: int
    application_count: Optional[int] = 0
    created_by: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ── Candidate ─────────────────────────────────────────────────────────────────

class WorkHistory(BaseModel):
    title: Optional[str] = None
    company: Optional[str] = None
    location: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    is_current: bool = False
    description: Optional[str] = None


class Education(BaseModel):
    degree: Optional[str] = None
    field: Optional[str] = None
    institution: Optional[str] = None
    start_year: Optional[int] = None
    end_year: Optional[int] = None
    gpa: Optional[float] = None


class CandidateCreate(BaseModel):
    full_name: str
    email: EmailStr
    phone: Optional[str] = None
    location: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    skills: List[str] = []
    years_experience: Optional[float] = None
    current_title: Optional[str] = None
    current_company: Optional[str] = None
    summary: Optional[str] = None
    work_history: List[dict] = []
    education: List[dict] = []
    certifications: List[str] = []
    tags: List[str] = []


class CandidateUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    skills: Optional[List[str]] = None
    years_experience: Optional[float] = None
    current_title: Optional[str] = None
    current_company: Optional[str] = None
    summary: Optional[str] = None
    tags: Optional[List[str]] = None
    status: Optional[CandidateStatus] = None


class CandidateResponse(BaseModel):
    id: str
    organization_id: str
    full_name: str
    email: str
    phone: Optional[str] = None
    location: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    skills: List[str] = []
    years_experience: Optional[float] = None
    current_title: Optional[str] = None
    current_company: Optional[str] = None
    summary: Optional[str] = None
    work_history: List[dict] = []
    education: List[dict] = []
    certifications: List[Any] = []
    projects: List[dict] = []
    tags: List[str] = []
    status: CandidateStatus
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ── Application ───────────────────────────────────────────────────────────────

class ApplicationCreate(BaseModel):
    job_id: str
    candidate_id: str
    notes: Optional[str] = None


class ApplicationUpdate(BaseModel):
    stage: Optional[ApplicationStage] = None
    notes: Optional[str] = None
    rejection_reason: Optional[str] = None


class ApplicationResponse(BaseModel):
    id: str
    organization_id: str
    job_id: str
    candidate_id: str
    stage: ApplicationStage
    notes: Optional[str] = None
    rejection_reason: Optional[str] = None
    applied_at: datetime
    stage_updated_at: datetime
    created_at: datetime
    candidate: Optional[CandidateResponse] = None
    job: Optional[JobResponse] = None

    class Config:
        from_attributes = True


# ── CandidateScore ────────────────────────────────────────────────────────────

class CandidateScoreResponse(BaseModel):
    id: str
    candidate_id: str
    job_id: str
    match_score: float
    skill_overlap_score: Optional[float] = None
    experience_score: Optional[float] = None
    overall_rank: Optional[int] = None
    strengths: List[str] = []
    weaknesses: List[str] = []
    missing_skills: List[str] = []
    experience_alignment: Optional[str] = None
    summary: Optional[str] = None
    created_at: datetime
    candidate: Optional[CandidateResponse] = None

    class Config:
        from_attributes = True


# ── Interview ─────────────────────────────────────────────────────────────────

class InterviewCreate(BaseModel):
    job_id: str
    candidate_id: str
    application_id: Optional[str] = None
    title: str
    interview_type: str = "general"
    scheduled_at: datetime
    duration_minutes: int = 60
    location: Optional[str] = None
    meeting_link: Optional[str] = None
    notes: Optional[str] = None


class InterviewUpdate(BaseModel):
    title: Optional[str] = None
    interview_type: Optional[str] = None
    scheduled_at: Optional[datetime] = None
    duration_minutes: Optional[int] = None
    location: Optional[str] = None
    meeting_link: Optional[str] = None
    notes: Optional[str] = None
    feedback: Optional[str] = None
    rating: Optional[int] = None
    status: Optional[InterviewStatus] = None


class InterviewResponse(BaseModel):
    id: str
    organization_id: str
    job_id: str
    candidate_id: str
    application_id: Optional[str] = None
    created_by: str
    title: str
    interview_type: str
    scheduled_at: datetime
    duration_minutes: int
    location: Optional[str] = None
    meeting_link: Optional[str] = None
    notes: Optional[str] = None
    feedback: Optional[str] = None
    rating: Optional[int] = None
    status: InterviewStatus
    created_at: datetime
    candidate: Optional[CandidateResponse] = None
    job: Optional[JobResponse] = None

    class Config:
        from_attributes = True


# ── Knowledge & Chat ──────────────────────────────────────────────────────────

class KnowledgeDocumentResponse(BaseModel):
    id: str
    organization_id: str
    title: str
    file_name: str
    doc_type: str
    file_size: Optional[int] = None
    chunk_count: int
    is_indexed: bool
    created_at: datetime

    class Config:
        from_attributes = True


class ChatRequest(BaseModel):
    conversation_id: Optional[str] = None
    message: str


class ChatMessageResponse(BaseModel):
    id: str
    role: str
    content: str
    sources: List[dict] = []
    created_at: datetime

    class Config:
        from_attributes = True


class ChatConversationResponse(BaseModel):
    id: str
    title: Optional[str] = None
    messages: List[ChatMessageResponse] = []
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ── Pagination ────────────────────────────────────────────────────────────────

class PaginatedResponse(BaseModel):
    items: List[Any]
    total: int
    page: int
    size: int
    pages: int


# ── Dashboard ─────────────────────────────────────────────────────────────────

class DashboardStats(BaseModel):
    open_jobs: int
    total_candidates: int
    interviews_scheduled: int
    pipeline_candidates: int
    recent_applications: List[dict] = []
    recent_activity: List[dict] = []


# ── Onboarding ────────────────────────────────────────────────────────────────

class OnboardingTemplateTaskCreate(BaseModel):
    title: str
    description: Optional[str] = None
    category: str = "general"
    days_from_start: int = 0
    is_required: bool = True
    order_index: int = 0


class OnboardingTemplateTaskResponse(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    category: str
    days_from_start: int
    is_required: bool
    order_index: int
    created_at: datetime

    class Config:
        from_attributes = True


class OnboardingTemplateCreate(BaseModel):
    name: str
    description: Optional[str] = None
    tasks: List[OnboardingTemplateTaskCreate] = []


class OnboardingTemplateUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None


class OnboardingTemplateResponse(BaseModel):
    id: str
    organization_id: str
    name: str
    description: Optional[str] = None
    is_active: bool
    created_at: datetime
    updated_at: datetime
    tasks: List[OnboardingTemplateTaskResponse] = []

    class Config:
        from_attributes = True


class OnboardingPlanCreate(BaseModel):
    candidate_id: str
    template_id: Optional[str] = None
    start_date: datetime
    assigned_to: Optional[str] = None
    notes: Optional[str] = None


class OnboardingTaskUpdate(BaseModel):
    status: Optional[str] = None
    notes: Optional[str] = None


class OnboardingTaskResponse(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    category: str
    status: str
    due_date: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    is_required: bool
    order_index: int
    notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class OnboardingPlanResponse(BaseModel):
    id: str
    organization_id: str
    candidate_id: str
    start_date: datetime
    end_date: Optional[datetime] = None
    assigned_to: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    candidate: Optional[CandidateResponse] = None
    tasks: List[OnboardingTaskResponse] = []

    class Config:
        from_attributes = True
