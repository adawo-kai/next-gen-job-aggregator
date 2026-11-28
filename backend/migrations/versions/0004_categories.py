"""feed sections: vacancy category (it/design) and kind (job/project)

Revision ID: 0004
Revises: 0003
Create Date: 2026-11-28
"""
from alembic import op
import sqlalchemy as sa

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("vacancies", sa.Column("category", sa.String(length=16), server_default="it", nullable=False))
    op.add_column("vacancies", sa.Column("kind", sa.String(length=16), server_default="job", nullable=False))
    op.create_index("ix_vacancies_category", "vacancies", ["category"])
    op.create_index("ix_vacancies_kind", "vacancies", ["kind"])


def downgrade() -> None:
    op.drop_index("ix_vacancies_kind", table_name="vacancies")
    op.drop_index("ix_vacancies_category", table_name="vacancies")
    op.drop_column("vacancies", "kind")
    op.drop_column("vacancies", "category")
