"""Adiciona campos de vitrine pública em empreendimentos e tabela leads_construtoras.

Revision ID: 20261203_0024
Revises: 20261203_0023
"""

import sqlalchemy as sa

from alembic import op

revision = "20261203_0024"
down_revision = "20261203_0023"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "empreendimentos",
        sa.Column(
            "publico_vitrine",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
    )
    op.add_column(
        "empreendimentos",
        sa.Column(
            "destaque_vitrine",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
    )
    op.add_column(
        "empreendimentos",
        sa.Column("construtora_nome", sa.String(length=160), nullable=True),
    )
    op.add_column(
        "empreendimentos",
        sa.Column("cidade_uf", sa.String(length=120), nullable=True),
    )
    op.add_column(
        "empreendimentos",
        sa.Column("tipologia", sa.String(length=60), nullable=True),
    )
    op.add_column(
        "empreendimentos",
        sa.Column("previsao_entrega", sa.String(length=40), nullable=True),
    )
    op.add_column(
        "empreendimentos",
        sa.Column("area_total_m2", sa.Numeric(precision=12, scale=2), nullable=True),
    )
    op.add_column(
        "empreendimentos",
        sa.Column("capa_url", sa.String(length=500), nullable=True),
    )
    op.add_column(
        "empreendimentos",
        sa.Column("contato_comercial", sa.String(length=255), nullable=True),
    )
    op.create_index(
        "ix_empreendimentos_publico_vitrine",
        "empreendimentos",
        ["publico_vitrine"],
    )

    op.create_table(
        "leads_construtoras",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("nome", sa.String(length=160), nullable=False),
        sa.Column("empresa", sa.String(length=200), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("telefone", sa.String(length=30), nullable=True),
        sa.Column(
            "empreendimento_id",
            sa.Integer(),
            sa.ForeignKey("empreendimentos.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("mensagem", sa.Text(), nullable=True),
        sa.Column(
            "criado_em",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )
    op.create_index(
        "ix_leads_construtoras_empreendimento_id",
        "leads_construtoras",
        ["empreendimento_id"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_leads_construtoras_empreendimento_id", table_name="leads_construtoras"
    )
    op.drop_table("leads_construtoras")
    op.drop_index("ix_empreendimentos_publico_vitrine", table_name="empreendimentos")
    op.drop_column("empreendimentos", "contato_comercial")
    op.drop_column("empreendimentos", "capa_url")
    op.drop_column("empreendimentos", "area_total_m2")
    op.drop_column("empreendimentos", "previsao_entrega")
    op.drop_column("empreendimentos", "tipologia")
    op.drop_column("empreendimentos", "cidade_uf")
    op.drop_column("empreendimentos", "construtora_nome")
    op.drop_column("empreendimentos", "destaque_vitrine")
    op.drop_column("empreendimentos", "publico_vitrine")
