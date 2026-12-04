"""Adiciona campos de faturamento (NF) e reajuste contratual em boletins_medicao.

Revision ID: 20261202_0022
Revises: 20261202_0021
"""

import sqlalchemy as sa

from alembic import op

revision = "20261202_0022"
down_revision = "20261202_0021"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "boletins_medicao",
        sa.Column(
            "percentual_reajuste",
            sa.Numeric(precision=6, scale=2),
            nullable=False,
            server_default="0.00",
        ),
    )
    op.add_column(
        "boletins_medicao",
        sa.Column(
            "valor_reajuste",
            sa.Numeric(precision=14, scale=2),
            nullable=False,
            server_default="0.00",
        ),
    )
    op.add_column(
        "boletins_medicao",
        sa.Column("numero_nota_fiscal", sa.String(length=60), nullable=True),
    )
    op.add_column(
        "boletins_medicao",
        sa.Column("faturado_em", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_check_constraint(
        "ck_bm_percentual_reajuste",
        "boletins_medicao",
        "percentual_reajuste >= 0",
    )


def downgrade() -> None:
    op.drop_constraint("ck_bm_percentual_reajuste", "boletins_medicao", type_="check")
    op.drop_column("boletins_medicao", "faturado_em")
    op.drop_column("boletins_medicao", "numero_nota_fiscal")
    op.drop_column("boletins_medicao", "valor_reajuste")
    op.drop_column("boletins_medicao", "percentual_reajuste")
