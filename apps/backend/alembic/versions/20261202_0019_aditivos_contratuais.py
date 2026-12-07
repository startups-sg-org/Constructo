"""Cria tabela de aditivos contratuais para acréscimo e supressão de quantitativos.

Revision ID: 20261202_0019
Revises: 20261202_0018
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "20261202_0019"
down_revision = "20261202_0018"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "aditivos_contratuais",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "contrato_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("contrato.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "item_contratual_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("itens_contratuais.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("numero_termo", sa.String(length=60), nullable=False),
        sa.Column("delta_quantidade", sa.Numeric(precision=14, scale=4), nullable=False),
        sa.Column("justificativa", sa.Text(), nullable=False),
        sa.Column(
            "criado_em",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )
    op.create_index(
        "ix_aditivos_contratuais_contrato_id",
        "aditivos_contratuais",
        ["contrato_id"],
    )
    op.create_index(
        "ix_aditivos_contratuais_item_contratual_id",
        "aditivos_contratuais",
        ["item_contratual_id"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_aditivos_contratuais_item_contratual_id",
        table_name="aditivos_contratuais",
    )
    op.drop_index(
        "ix_aditivos_contratuais_contrato_id",
        table_name="aditivos_contratuais",
    )
    op.drop_table("aditivos_contratuais")
