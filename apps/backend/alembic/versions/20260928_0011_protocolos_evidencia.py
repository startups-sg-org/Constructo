"""Cria protocolos de evidência, itens e seus vínculos com marcos e evidências."""

import sqlalchemy as sa

from alembic import op

revision = "20260928_0011"
down_revision = "20260927_0010"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "protocolos_evidencia",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("nome", sa.String(length=200), nullable=False),
        sa.Column("descricao", sa.Text(), nullable=True),
        sa.Column("quantidade_minima", sa.Integer(), nullable=False, server_default="0"),
        sa.Column(
            "criado_em", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.Column(
            "atualizado_em",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.CheckConstraint("quantidade_minima >= 0", name="ck_protocolos_quantidade_minima"),
    )
    op.create_table(
        "itens_protocolo",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("protocolo_id", sa.Integer(), nullable=False),
        sa.Column("nome", sa.String(length=200), nullable=False),
        sa.Column("descricao", sa.Text(), nullable=True),
        sa.Column("obrigatorio", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("ordem", sa.Integer(), nullable=False, server_default="0"),
        sa.Column(
            "criado_em", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.Column(
            "atualizado_em",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.CheckConstraint("ordem >= 0", name="ck_itens_protocolo_ordem"),
        sa.ForeignKeyConstraint(["protocolo_id"], ["protocolos_evidencia.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_itens_protocolo_protocolo_id", "itens_protocolo", ["protocolo_id"])

    op.add_column("marcos", sa.Column("protocolo_evidencia_id", sa.Integer(), nullable=True))
    op.create_foreign_key(
        "fk_marcos_protocolo_evidencia",
        "marcos",
        "protocolos_evidencia",
        ["protocolo_evidencia_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index("ix_marcos_protocolo_evidencia_id", "marcos", ["protocolo_evidencia_id"])

    op.add_column("evidencias", sa.Column("item_protocolo_id", sa.Integer(), nullable=True))
    op.create_foreign_key(
        "fk_evidencias_item_protocolo",
        "evidencias",
        "itens_protocolo",
        ["item_protocolo_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index("ix_evidencias_item_protocolo_id", "evidencias", ["item_protocolo_id"])


def downgrade() -> None:
    op.drop_index("ix_evidencias_item_protocolo_id", table_name="evidencias")
    op.drop_constraint("fk_evidencias_item_protocolo", "evidencias", type_="foreignkey")
    op.drop_column("evidencias", "item_protocolo_id")
    op.drop_index("ix_marcos_protocolo_evidencia_id", table_name="marcos")
    op.drop_constraint("fk_marcos_protocolo_evidencia", "marcos", type_="foreignkey")
    op.drop_column("marcos", "protocolo_evidencia_id")
    op.drop_index("ix_itens_protocolo_protocolo_id", table_name="itens_protocolo")
    op.drop_table("itens_protocolo")
    op.drop_table("protocolos_evidencia")
