"""Adiciona pesos em etapas/marcos e percentual de execução parcial nos progressos.

Revision ID: 20261209_0025
Revises: 20261203_0024
"""

import sqlalchemy as sa

from alembic import op

revision = "20261209_0025"
down_revision = "20261203_0024"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("etapas") as batch:
        batch.add_column(
            sa.Column(
                "peso", sa.Numeric(precision=8, scale=2), nullable=False, server_default="1.00"
            )
        )
        batch.create_check_constraint("ck_etapas_peso_positivo", "peso > 0")

    with op.batch_alter_table("marcos") as batch:
        batch.add_column(
            sa.Column(
                "peso", sa.Numeric(precision=8, scale=2), nullable=False, server_default="1.00"
            )
        )
        batch.create_check_constraint("ck_marcos_peso_positivo", "peso > 0")

    with op.batch_alter_table("progressos_marco") as batch:
        batch.add_column(
            sa.Column(
                "percentual_execucao",
                sa.Numeric(precision=5, scale=2),
                nullable=False,
                server_default="0.00",
            )
        )

    # Backfill antes das constraints: marcos já concluídos passam a valer 100%.
    op.execute(
        "UPDATE progressos_marco SET percentual_execucao = 100.00 WHERE status = 'CONCLUIDO'"
    )

    with op.batch_alter_table("progressos_marco") as batch:
        batch.create_check_constraint(
            "ck_progressos_percentual_intervalo",
            "percentual_execucao >= 0 AND percentual_execucao <= 100",
        )
        batch.create_check_constraint(
            "ck_progressos_estado_percentual",
            "(status = 'NAO_INICIADO' AND percentual_execucao = 0) OR "
            "(status = 'EM_ANDAMENTO' AND percentual_execucao >= 0 "
            "AND percentual_execucao < 100) OR "
            "(status = 'CONCLUIDO' AND percentual_execucao = 100)",
        )

    with op.batch_alter_table("historico_progressos_marco") as batch:
        batch.add_column(
            sa.Column(
                "percentual_anterior",
                sa.Numeric(precision=5, scale=2),
                nullable=False,
                server_default="0.00",
            )
        )
        batch.add_column(
            sa.Column(
                "percentual_novo",
                sa.Numeric(precision=5, scale=2),
                nullable=False,
                server_default="0.00",
            )
        )

    op.execute(
        "UPDATE historico_progressos_marco SET "
        "percentual_anterior = CASE WHEN status_anterior = 'CONCLUIDO' THEN 100.00 ELSE 0.00 END, "
        "percentual_novo = CASE WHEN status_novo = 'CONCLUIDO' THEN 100.00 ELSE 0.00 END"
    )


def downgrade() -> None:
    with op.batch_alter_table("historico_progressos_marco") as batch:
        batch.drop_column("percentual_novo")
        batch.drop_column("percentual_anterior")

    with op.batch_alter_table("progressos_marco") as batch:
        batch.drop_constraint("ck_progressos_estado_percentual", type_="check")
        batch.drop_constraint("ck_progressos_percentual_intervalo", type_="check")
        batch.drop_column("percentual_execucao")

    with op.batch_alter_table("marcos") as batch:
        batch.drop_constraint("ck_marcos_peso_positivo", type_="check")
        batch.drop_column("peso")

    with op.batch_alter_table("etapas") as batch:
        batch.drop_constraint("ck_etapas_peso_positivo", type_="check")
        batch.drop_column("peso")
