"""Cria tabelas de boletins_medicao e itens_boletim_medicao.

Revision ID: 20261202_0020
Revises: 20261202_0019
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "20261202_0020"
down_revision = "20261202_0019"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "boletins_medicao",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "contrato_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("contrato.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("numero_sequencial", sa.Integer(), nullable=False),
        sa.Column("competencia", sa.String(length=7), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="RASCUNHO"),
        sa.Column(
            "percentual_retencao",
            sa.Numeric(precision=5, scale=2),
            nullable=False,
            server_default="0.00",
        ),
        sa.Column(
            "valor_bruto",
            sa.Numeric(precision=14, scale=2),
            nullable=False,
            server_default="0.00",
        ),
        sa.Column(
            "valor_glosa",
            sa.Numeric(precision=14, scale=2),
            nullable=False,
            server_default="0.00",
        ),
        sa.Column(
            "valor_retencao",
            sa.Numeric(precision=14, scale=2),
            nullable=False,
            server_default="0.00",
        ),
        sa.Column(
            "valor_liquido",
            sa.Numeric(precision=14, scale=2),
            nullable=False,
            server_default="0.00",
        ),
        sa.Column("aprovado_em", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "criado_em",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "atualizado_em",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.UniqueConstraint("contrato_id", "numero_sequencial", name="uq_bm_contrato_sequencial"),
        sa.CheckConstraint(
            "status IN ('RASCUNHO', 'EM_ANALISE', 'APROVADO', 'FATURADO', 'ESTORNADO')",
            name="ck_bm_status",
        ),
        sa.CheckConstraint(
            "percentual_retencao >= 0 AND percentual_retencao <= 100",
            name="ck_bm_percentual_retencao",
        ),
    )
    op.create_index("ix_boletins_medicao_contrato_id", "boletins_medicao", ["contrato_id"])

    op.create_table(
        "itens_boletim_medicao",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "boletim_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("boletins_medicao.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "item_contratual_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("itens_contratuais.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("quantidade_medida", sa.Numeric(precision=14, scale=4), nullable=False),
        sa.Column("valor_unitario_snapshot", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("bdi_snapshot", sa.Numeric(precision=6, scale=2), nullable=False),
        sa.Column("valor_bruto_item", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column(
            "valor_glosa_item",
            sa.Numeric(precision=14, scale=2),
            nullable=False,
            server_default="0.00",
        ),
        sa.Column(
            "boletim_estornado_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("boletins_medicao.id", ondelete="RESTRICT"),
            nullable=True,
        ),
        sa.CheckConstraint("valor_glosa_item >= 0", name="ck_item_bm_glosa_nao_negativa"),
    )
    op.create_index("ix_itens_boletim_medicao_boletim_id", "itens_boletim_medicao", ["boletim_id"])
    op.create_index(
        "ix_itens_boletim_medicao_item_contratual_id",
        "itens_boletim_medicao",
        ["item_contratual_id"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_itens_boletim_medicao_item_contratual_id",
        table_name="itens_boletim_medicao",
    )
    op.drop_index("ix_itens_boletim_medicao_boletim_id", table_name="itens_boletim_medicao")
    op.drop_table("itens_boletim_medicao")
    op.drop_index("ix_boletins_medicao_contrato_id", table_name="boletins_medicao")
    op.drop_table("boletins_medicao")
