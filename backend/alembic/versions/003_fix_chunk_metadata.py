"""Fix chunk_metadata column name

Revision ID: 003_fix_chunk_metadata
Revises: 002_onboarding
Create Date: 2026-06-23 10:20:00

"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '003_fix_chunk_metadata'
down_revision = '002_onboarding'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Rename metadata column to chunk_metadata
    op.alter_column(
        'document_chunks',
        'metadata',
        new_column_name='chunk_metadata',
        existing_type=sa.JSON(),
        existing_nullable=True
    )


def downgrade() -> None:
    # Rename chunk_metadata back to metadata
    op.alter_column(
        'document_chunks',
        'chunk_metadata',
        new_column_name='metadata',
        existing_type=sa.JSON(),
        existing_nullable=True
    )
