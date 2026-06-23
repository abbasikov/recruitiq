"""initial migration

Revision ID: 001_initial
Revises: 
Create Date: 2025-01-01 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa
from pgvector.sqlalchemy import Vector

revision = '001_initial'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")

    op.create_table(
        'organizations',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('slug', sa.String(100), nullable=False, unique=True),
        sa.Column('description', sa.Text()),
        sa.Column('website', sa.String(500)),
        sa.Column('logo_url', sa.String(500)),
        sa.Column('industry', sa.String(100)),
        sa.Column('size', sa.String(50)),
        sa.Column('is_active', sa.Boolean(), default=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table(
        'users',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('organization_id', sa.String(), sa.ForeignKey('organizations.id'), nullable=False),
        sa.Column('email', sa.String(255), nullable=False),
        sa.Column('hashed_password', sa.String(255), nullable=False),
        sa.Column('full_name', sa.String(255), nullable=False),
        sa.Column('role', sa.String(50), default='recruiter'),
        sa.Column('is_active', sa.Boolean(), default=True),
        sa.Column('avatar_url', sa.String(500)),
        sa.Column('last_login', sa.DateTime(timezone=True)),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('organization_id', 'email', name='uq_user_org_email'),
    )

    op.create_table(
        'jobs',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('organization_id', sa.String(), sa.ForeignKey('organizations.id'), nullable=False),
        sa.Column('title', sa.String(255), nullable=False),
        sa.Column('department', sa.String(100)),
        sa.Column('location', sa.String(255)),
        sa.Column('employment_type', sa.String(50), default='full_time'),
        sa.Column('salary_min', sa.Integer()),
        sa.Column('salary_max', sa.Integer()),
        sa.Column('salary_currency', sa.String(10), default='USD'),
        sa.Column('description', sa.Text()),
        sa.Column('requirements', sa.Text()),
        sa.Column('skills', sa.JSON(), default=list),
        sa.Column('status', sa.String(50), default='draft'),
        sa.Column('views', sa.Integer(), default=0),
        sa.Column('created_by', sa.String(), sa.ForeignKey('users.id')),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_jobs_org_status', 'jobs', ['organization_id', 'status'])

    op.create_table(
        'candidates',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('organization_id', sa.String(), sa.ForeignKey('organizations.id'), nullable=False),
        sa.Column('full_name', sa.String(255), nullable=False),
        sa.Column('email', sa.String(255), nullable=False),
        sa.Column('phone', sa.String(50)),
        sa.Column('location', sa.String(255)),
        sa.Column('linkedin_url', sa.String(500)),
        sa.Column('github_url', sa.String(500)),
        sa.Column('portfolio_url', sa.String(500)),
        sa.Column('skills', sa.JSON(), default=list),
        sa.Column('years_experience', sa.Float()),
        sa.Column('current_title', sa.String(255)),
        sa.Column('current_company', sa.String(255)),
        sa.Column('summary', sa.Text()),
        sa.Column('work_history', sa.JSON(), default=list),
        sa.Column('education', sa.JSON(), default=list),
        sa.Column('certifications', sa.JSON(), default=list),
        sa.Column('projects', sa.JSON(), default=list),
        sa.Column('tags', sa.JSON(), default=list),
        sa.Column('status', sa.String(50), default='new'),
        sa.Column('resume_text', sa.Text()),
        sa.Column('resume_embedding', Vector(1536)),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('organization_id', 'email', name='uq_candidate_org_email'),
    )
    op.create_index('ix_candidates_org', 'candidates', ['organization_id'])

    op.create_table(
        'applications',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('organization_id', sa.String(), sa.ForeignKey('organizations.id'), nullable=False),
        sa.Column('job_id', sa.String(), sa.ForeignKey('jobs.id'), nullable=False),
        sa.Column('candidate_id', sa.String(), sa.ForeignKey('candidates.id'), nullable=False),
        sa.Column('stage', sa.String(50), default='applied'),
        sa.Column('notes', sa.Text()),
        sa.Column('rejection_reason', sa.Text()),
        sa.Column('applied_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('stage_updated_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('job_id', 'candidate_id', name='uq_application_job_candidate'),
    )
    op.create_index('ix_applications_org_stage', 'applications', ['organization_id', 'stage'])

    op.create_table(
        'candidate_scores',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('organization_id', sa.String(), sa.ForeignKey('organizations.id'), nullable=False),
        sa.Column('candidate_id', sa.String(), sa.ForeignKey('candidates.id'), nullable=False),
        sa.Column('job_id', sa.String(), sa.ForeignKey('jobs.id'), nullable=False),
        sa.Column('match_score', sa.Float(), nullable=False),
        sa.Column('skill_overlap_score', sa.Float()),
        sa.Column('experience_score', sa.Float()),
        sa.Column('overall_rank', sa.Integer()),
        sa.Column('strengths', sa.JSON(), default=list),
        sa.Column('weaknesses', sa.JSON(), default=list),
        sa.Column('missing_skills', sa.JSON(), default=list),
        sa.Column('experience_alignment', sa.Text()),
        sa.Column('summary', sa.Text()),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('candidate_id', 'job_id', name='uq_score_candidate_job'),
    )

    op.create_table(
        'interviews',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('organization_id', sa.String(), sa.ForeignKey('organizations.id'), nullable=False),
        sa.Column('job_id', sa.String(), sa.ForeignKey('jobs.id'), nullable=False),
        sa.Column('candidate_id', sa.String(), sa.ForeignKey('candidates.id'), nullable=False),
        sa.Column('application_id', sa.String(), sa.ForeignKey('applications.id')),
        sa.Column('created_by', sa.String(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('title', sa.String(255), nullable=False),
        sa.Column('interview_type', sa.String(100), default='general'),
        sa.Column('scheduled_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('duration_minutes', sa.Integer(), default=60),
        sa.Column('location', sa.String(255)),
        sa.Column('meeting_link', sa.String(500)),
        sa.Column('notes', sa.Text()),
        sa.Column('feedback', sa.Text()),
        sa.Column('rating', sa.Integer()),
        sa.Column('status', sa.String(50), default='scheduled'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table(
        'documents',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('organization_id', sa.String(), sa.ForeignKey('organizations.id'), nullable=False),
        sa.Column('candidate_id', sa.String(), sa.ForeignKey('candidates.id'), nullable=False),
        sa.Column('file_name', sa.String(255), nullable=False),
        sa.Column('file_path', sa.String(500), nullable=False),
        sa.Column('file_size', sa.Integer()),
        sa.Column('mime_type', sa.String(100)),
        sa.Column('document_type', sa.String(50), default='resume'),
        sa.Column('is_parsed', sa.Boolean(), default=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table(
        'knowledge_documents',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('organization_id', sa.String(), sa.ForeignKey('organizations.id'), nullable=False),
        sa.Column('title', sa.String(255), nullable=False),
        sa.Column('file_name', sa.String(255), nullable=False),
        sa.Column('file_path', sa.String(500), nullable=False),
        sa.Column('file_size', sa.Integer()),
        sa.Column('mime_type', sa.String(100)),
        sa.Column('doc_type', sa.String(100), default='general'),
        sa.Column('content', sa.Text()),
        sa.Column('chunk_count', sa.Integer(), default=0),
        sa.Column('is_indexed', sa.Boolean(), default=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table(
        'document_chunks',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('organization_id', sa.String(), sa.ForeignKey('organizations.id'), nullable=False),
        sa.Column('document_id', sa.String(), sa.ForeignKey('knowledge_documents.id'), nullable=False),
        sa.Column('content', sa.Text(), nullable=False),
        sa.Column('chunk_index', sa.Integer(), nullable=False),
        sa.Column('embedding', Vector(1536)),
        sa.Column('metadata', sa.JSON(), default=dict),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_chunks_org', 'document_chunks', ['organization_id'])

    op.create_table(
        'chat_conversations',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('organization_id', sa.String(), sa.ForeignKey('organizations.id'), nullable=False),
        sa.Column('user_id', sa.String(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('title', sa.String(255)),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table(
        'chat_messages',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('conversation_id', sa.String(), sa.ForeignKey('chat_conversations.id'), nullable=False),
        sa.Column('role', sa.String(20), nullable=False),
        sa.Column('content', sa.Text(), nullable=False),
        sa.Column('sources', sa.JSON(), default=list),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table(
        'activity_logs',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('organization_id', sa.String(), sa.ForeignKey('organizations.id'), nullable=False),
        sa.Column('application_id', sa.String(), sa.ForeignKey('applications.id')),
        sa.Column('user_id', sa.String(), sa.ForeignKey('users.id')),
        sa.Column('action', sa.String(100), nullable=False),
        sa.Column('old_value', sa.String(100)),
        sa.Column('new_value', sa.String(100)),
        sa.Column('notes', sa.Text()),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
    )


def downgrade() -> None:
    op.drop_table('activity_logs')
    op.drop_table('chat_messages')
    op.drop_table('chat_conversations')
    op.drop_table('document_chunks')
    op.drop_table('knowledge_documents')
    op.drop_table('documents')
    op.drop_table('interviews')
    op.drop_table('candidate_scores')
    op.drop_table('applications')
    op.drop_table('candidates')
    op.drop_table('jobs')
    op.drop_table('users')
    op.drop_table('organizations')
