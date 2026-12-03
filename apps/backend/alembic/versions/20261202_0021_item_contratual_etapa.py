"""Adiciona etapa_id opcional em itens_contratuais para vínculo orçamentário com a EAP.

Revision ID: 20261202_0021
Revises: 20261202_0020
"""

import sqlalchemy as sa

from alembic import op

revision = "20261202_0021"
down_revision = "20261202_0020"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "itens_contratuais",
        sa.Column(
            "etapa_id",
            sa.Integer(),
            sa.ForeignKey("etapas.id", ondelete="RESTRICT"),
            nullable=True,
        ),
    )
    op.create_index("ix_itens_contratuais_etapa_id", "itens_contratuais", ["etapa_id"])


def downgrade() -> None:
    op.drop_index("ix_itens_contratuais_etapa_id", table_name="itens_contratuais")
    op.drop_column("itens_contratuais", "etapa_id")
