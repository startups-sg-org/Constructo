"""Saneamento de contratos e itens contratuais com quantidade decimal, unidade e BDI.

Revision ID: 20261202_0018
Revises: 20261019_0017
"""

import sqlalchemy as sa

from alembic import op

revision = "20261202_0018"
down_revision = "20261019_0017"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "contrato",
        sa.Column(
            "bdi_padrao",
            sa.Numeric(precision=6, scale=2),
            nullable=False,
            server_default="0.00",
        ),
    )
    op.alter_column(
        "contrato",
        "valor_total",
        existing_type=sa.Numeric(precision=10, scale=2),
        type_=sa.Numeric(precision=14, scale=2),
        existing_nullable=False,
    )
    op.create_check_constraint(
        "ck_contrato_bdi_nao_negativo",
        "contrato",
        "bdi_padrao >= 0",
    )

    op.add_column(
        "itens_contratuais",
        sa.Column("unidade", sa.String(length=16), nullable=False, server_default="un"),
    )
    op.alter_column(
        "itens_contratuais",
        "quantidade",
        existing_type=sa.Integer(),
        type_=sa.Numeric(precision=14, scale=4),
        existing_nullable=False,
    )
    op.alter_column(
        "itens_contratuais",
        "valor_unitario",
        existing_type=sa.Numeric(precision=10, scale=2),
        type_=sa.Numeric(precision=14, scale=2),
        existing_nullable=False,
    )
    op.alter_column(
        "itens_contratuais",
        "valor_total",
        existing_type=sa.Numeric(precision=10, scale=2),
        type_=sa.Numeric(precision=14, scale=2),
        existing_nullable=False,
    )
    op.add_column(
        "itens_contratuais",
        sa.Column(
            "preco_unitario_sem_bdi",
            sa.Numeric(precision=14, scale=2),
            nullable=True,
        ),
    )
    op.execute(
        "UPDATE itens_contratuais SET preco_unitario_sem_bdi = valor_unitario "
        "WHERE preco_unitario_sem_bdi IS NULL"
    )
    op.alter_column(
        "itens_contratuais",
        "preco_unitario_sem_bdi",
        existing_type=sa.Numeric(precision=14, scale=2),
        nullable=False,
    )
    op.add_column(
        "itens_contratuais",
        sa.Column(
            "bdi_percentual",
            sa.Numeric(precision=6, scale=2),
            nullable=False,
            server_default="0.00",
        ),
    )
    op.create_check_constraint(
        "ck_item_contratual_quantidade_nao_negativa",
        "itens_contratuais",
        "quantidade >= 0",
    )
    op.create_check_constraint(
        "ck_item_contratual_bdi_nao_negativo",
        "itens_contratuais",
        "bdi_percentual >= 0",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_item_contratual_bdi_nao_negativo",
        "itens_contratuais",
        type_="check",
    )
    op.drop_constraint(
        "ck_item_contratual_quantidade_nao_negativa",
        "itens_contratuais",
        type_="check",
    )
    op.drop_column("itens_contratuais", "bdi_percentual")
    op.drop_column("itens_contratuais", "preco_unitario_sem_bdi")
    op.alter_column(
        "itens_contratuais",
        "valor_total",
        existing_type=sa.Numeric(precision=14, scale=2),
        type_=sa.Numeric(precision=10, scale=2),
        existing_nullable=False,
    )
    op.alter_column(
        "itens_contratuais",
        "valor_unitario",
        existing_type=sa.Numeric(precision=14, scale=2),
        type_=sa.Numeric(precision=10, scale=2),
        existing_nullable=False,
    )
    op.alter_column(
        "itens_contratuais",
        "quantidade",
        existing_type=sa.Numeric(precision=14, scale=4),
        type_=sa.Integer(),
        existing_nullable=False,
    )
    op.drop_column("itens_contratuais", "unidade")

    op.drop_constraint("ck_contrato_bdi_nao_negativo", "contrato", type_="check")
    op.alter_column(
        "contrato",
        "valor_total",
        existing_type=sa.Numeric(precision=14, scale=2),
        type_=sa.Numeric(precision=10, scale=2),
        existing_nullable=False,
    )
    op.drop_column("contrato", "bdi_padrao")
