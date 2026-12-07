import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from backend.banco_de_dados.connections.database_postgres import Base


class LancamentoFinanceiro(Base):
    __tablename__ = "lancamentos_financeiros"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True)
    empreendimento_id: Mapped[int] = mapped_column(
        ForeignKey("empreendimentos.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    tipo: Mapped[str] = mapped_column(String(20), nullable=False)
    categoria_dre: Mapped[str] = mapped_column(String(40), nullable=False)
    descricao: Mapped[str] = mapped_column(String(255), nullable=False)
    competencia: Mapped[str] = mapped_column(String(7), nullable=False, index=True)
    data_vencimento: Mapped[date | None] = mapped_column(Date, nullable=True)
    data_pagamento: Mapped[date | None] = mapped_column(Date, nullable=True, index=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="PREVISTO")
    valor: Mapped[Decimal] = mapped_column(Numeric(precision=14, scale=2), nullable=False)
    contrato_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("contrato.id", ondelete="RESTRICT"), nullable=True, index=True
    )
    observacao: Mapped[str | None] = mapped_column(Text, nullable=True)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    atualizado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )

    __table_args__ = (
        CheckConstraint("tipo IN ('RECEITA', 'DESPESA')", name="ck_lf_tipo"),
        CheckConstraint(
            "categoria_dre IN ("
            "'RECEITA_BRUTA', 'DEDUCAO_IMPOSTO', 'CUSTO_DIRETO_MATERIAL', "
            "'CUSTO_DIRETO_MAO_OBRA', 'CUSTO_DIRETO_OUTROS', 'DESPESA_ADMINISTRATIVA'"
            ")",
            name="ck_lf_categoria_dre",
        ),
        CheckConstraint("status IN ('PREVISTO', 'PAGO', 'CANCELADO')", name="ck_lf_status"),
        CheckConstraint("valor > 0", name="ck_lf_valor_positivo"),
    )
