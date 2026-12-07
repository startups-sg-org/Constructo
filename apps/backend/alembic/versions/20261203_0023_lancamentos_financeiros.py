"""Cria tabela lancamentos_financeiros para o dashboard financeiro e DRE.

Revision ID: 20261203_0023
Revises: 20261202_0022
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "20261203_0023"
down_revision = "20261202_0022"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "lancamentos_financeiros",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "empreendimento_id",
            sa.Integer(),
            sa.ForeignKey("empreendimentos.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("tipo", sa.String(length=20), nullable=False),
        sa.Column("categoria_dre", sa.String(length=40), nullable=False),
        sa.Column("descricao", sa.String(length=255), nullable=False),
        sa.Column("competencia", sa.String(length=7), nullable=False),
        sa.Column("data_vencimento", sa.Date(), nullable=True),
        sa.Column("data_pagamento", sa.Date(), nullable=True),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="PREVISTO"),
        sa.Column("valor", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column(
            "contrato_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("contrato.id", ondelete="RESTRICT"),
            nullable=True,
        ),
        sa.Column("observacao", sa.Text(), nullable=True),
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
        sa.CheckConstraint("tipo IN ('RECEITA', 'DESPESA')", name="ck_lf_tipo"),
        sa.CheckConstraint(
            "categoria_dre IN ("
            "'RECEITA_BRUTA', 'DEDUCAO_IMPOSTO', 'CUSTO_DIRETO_MATERIAL', "
            "'CUSTO_DIRETO_MAO_OBRA', 'CUSTO_DIRETO_OUTROS', 'DESPESA_ADMINISTRATIVA'"
            ")",
            name="ck_lf_categoria_dre",
        ),
        sa.CheckConstraint("status IN ('PREVISTO', 'PAGO', 'CANCELADO')", name="ck_lf_status"),
        sa.CheckConstraint("valor > 0", name="ck_lf_valor_positivo"),
    )
    op.create_index(
        "ix_lancamentos_financeiros_empreendimento_id",
        "lancamentos_financeiros",
        ["empreendimento_id"],
    )
    op.create_index(
        "ix_lancamentos_financeiros_competencia",
        "lancamentos_financeiros",
        ["competencia"],
    )
    op.create_index(
        "ix_lancamentos_financeiros_data_pagamento",
        "lancamentos_financeiros",
        ["data_pagamento"],
    )
    op.create_index(
        "ix_lancamentos_financeiros_contrato_id",
        "lancamentos_financeiros",
        ["contrato_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_lancamentos_financeiros_contrato_id", table_name="lancamentos_financeiros")
    op.drop_index("ix_lancamentos_financeiros_data_pagamento", table_name="lancamentos_financeiros")
    op.drop_index("ix_lancamentos_financeiros_competencia", table_name="lancamentos_financeiros")
    op.drop_index("ix_lancamentos_financeiros_empreendimento_id", table_name="lancamentos_financeiros")
    op.drop_table("lancamentos_financeiros")
