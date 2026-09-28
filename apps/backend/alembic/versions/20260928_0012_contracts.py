"""Cria empresas, contratos e itens contratuais."""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "20260928_0012"
down_revision = "20260928_0011"
branch_labels = None
depends_on = None


tipo_empresa_enum = postgresql.ENUM(
    "contratante", "contratada", name="tipo_empresa_enum", create_type=False
)
status_contrato_enum = postgresql.ENUM(
    "ativo", "inativo", "finalizado", name="status_contrato_enum", create_type=False
)


def upgrade() -> None:
    bind = op.get_bind()
    tipo_empresa_enum.create(bind, checkfirst=True)
    status_contrato_enum.create(bind, checkfirst=True)

    op.create_table(
        "empresa",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("razao_social", sa.String(length=200), nullable=False),
        sa.Column("nome_fantasia", sa.String(length=200), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("telefone", sa.String(length=20), nullable=False),
        sa.Column("ativo", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("type", tipo_empresa_enum, nullable=False),
        sa.Column("cnpj", sa.String(length=14), nullable=False),
        sa.Column(
            "criado_em", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.Column(
            "atualizado_em",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.UniqueConstraint("cnpj", name="uq_empresa_cnpj"),
        sa.UniqueConstraint("email", name="uq_empresa_email"),
    )
    op.create_table(
        "contrato",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("contratante_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("contratado_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("descricao", sa.Text(), nullable=False),
        sa.Column("objeto", sa.Text(), nullable=False),
        sa.Column("valor_total", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("data_inicio", sa.DateTime(timezone=True), nullable=False),
        sa.Column("data_fim", sa.DateTime(timezone=True), nullable=False),
        sa.Column("status", status_contrato_enum, nullable=False, server_default="ativo"),
        sa.Column(
            "criado_em", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.Column(
            "atualizado_em",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column("finalizado_em", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ["contratante_id"], ["empresa.id"], name="fk_contrato_contratante", ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(
            ["contratado_id"], ["empresa.id"], name="fk_contrato_contratado", ondelete="RESTRICT"
        ),
        sa.CheckConstraint(
            "contratante_id <> contratado_id", name="ck_contrato_empresas_distintas"
        ),
        sa.CheckConstraint("valor_total > 0", name="ck_contrato_valor_total_positivo"),
        sa.CheckConstraint("data_fim >= data_inicio", name="ck_contrato_periodo_valido"),
    )
    op.create_index("ix_contrato_contratante_id", "contrato", ["contratante_id"])
    op.create_index("ix_contrato_contratado_id", "contrato", ["contratado_id"])

    op.create_table(
        "itens_contratuais",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("contrato_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("descricao", sa.Text(), nullable=False),
        sa.Column("quantidade", sa.Integer(), nullable=False),
        sa.Column("valor_unitario", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("valor_total", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("ativo", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column(
            "criado_em", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.Column(
            "atualizado_em",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.ForeignKeyConstraint(
            ["contrato_id"], ["contrato.id"], name="fk_item_contrato", ondelete="RESTRICT"
        ),
        sa.CheckConstraint("quantidade > 0", name="ck_item_quantidade_positiva"),
        sa.CheckConstraint("valor_unitario > 0", name="ck_item_valor_unitario_positivo"),
        sa.CheckConstraint("valor_total > 0", name="ck_item_valor_total_positivo"),
    )
    op.create_index("ix_itens_contratuais_contrato_id", "itens_contratuais", ["contrato_id"])


def downgrade() -> None:
    op.drop_index("ix_itens_contratuais_contrato_id", table_name="itens_contratuais")
    op.drop_table("itens_contratuais")
    op.drop_index("ix_contrato_contratado_id", table_name="contrato")
    op.drop_index("ix_contrato_contratante_id", table_name="contrato")
    op.drop_table("contrato")
    op.drop_table("empresa")
    status_contrato_enum.drop(op.get_bind(), checkfirst=True)
    tipo_empresa_enum.drop(op.get_bind(), checkfirst=True)
