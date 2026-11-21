"""Allow positions without a selected positioning configuration.

Revision ID: 0002_position_config_nullable
Revises: 0001_baseline
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002_position_config_nullable"
down_revision: str | Sequence[str] | None = "0001_baseline"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
  op.alter_column(
    "tag_position",
    "positioning_config_id",
    existing_type=sa.UUID(),
    nullable=True,
  )


def downgrade() -> None:
  op.alter_column(
    "tag_position",
    "positioning_config_id",
    existing_type=sa.UUID(),
    nullable=False,
  )
