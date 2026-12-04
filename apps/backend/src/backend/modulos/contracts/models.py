import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.banco_de_dados.connections.database_postgres import Base


class Empresa(Base):
    __tablename__ = "empresa"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True)
    razao_social: Mapped[str] = mapped_column(String(200), nullable=False)
    nome_fantasia: Mapped[str] = mapped_column(String(200), nullable=False)
    email: Mapped[str] = mapped_column(String(320), unique=True, nullable=False)
    telefone: Mapped[str] = mapped_column(String(20), nullable=False)
    ativo: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="true"
    )
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    cnpj: Mapped[str] = mapped_column(String(20), unique=True, nullable=False)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    atualizado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )
    __table_args__ = (
        CheckConstraint("type IN ('contratante', 'contratada')", name="ck_empresa_tipo"),
    )


class Contrato(Base):
    __tablename__ = "contrato"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True)
    empreendimento_id: Mapped[int] = mapped_column(
        ForeignKey("empreendimentos.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    contratante_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("empresa.id", ondelete="RESTRICT"), nullable=False
    )
    contratado_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("empresa.id", ondelete="RESTRICT"), nullable=False
    )
    descricao: Mapped[str] = mapped_column(Text, nullable=False)
    objeto: Mapped[str] = mapped_column(Text, nullable=False)
    valor_total: Mapped[Decimal] = mapped_column(Numeric(precision=14, scale=2), nullable=False)
    bdi_padrao: Mapped[Decimal] = mapped_column(
        Numeric(precision=6, scale=2), nullable=False, server_default="0.00"
    )
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        server_default="ativo",
    )
    iniciado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    finalizado_em: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    atualizado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )

    @property
    def data_inicio(self) -> datetime:
        return self.iniciado_em

    @property
    def data_fim(self) -> datetime | None:
        return self.finalizado_em

    contratante: Mapped["Empresa"] = relationship("Empresa", foreign_keys=[contratante_id])
    contratado: Mapped["Empresa"] = relationship("Empresa", foreign_keys=[contratado_id])
    itens_contratuais: Mapped[list["ItemContratual"]] = relationship(
        "ItemContratual",
        back_populates="contrato",
    )

    __table_args__ = (
        CheckConstraint(
            "status IN ('ativo', 'inativo', 'finalizado')", name="ck_contrato_status"
        ),
        CheckConstraint("bdi_padrao >= 0", name="ck_contrato_bdi_nao_negativo"),
    )


class ItemContratual(Base):
    __tablename__ = "itens_contratuais"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True)
    contrato_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("contrato.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    etapa_id: Mapped[int | None] = mapped_column(
        ForeignKey("etapas.id", ondelete="RESTRICT"), nullable=True, index=True
    )
    descricao: Mapped[str] = mapped_column(Text, nullable=False)
    unidade: Mapped[str] = mapped_column(String(16), nullable=False, server_default="un")
    quantidade: Mapped[Decimal] = mapped_column(Numeric(precision=14, scale=4), nullable=False)
    preco_unitario_sem_bdi: Mapped[Decimal] = mapped_column(
        Numeric(precision=14, scale=2), nullable=False
    )
    bdi_percentual: Mapped[Decimal] = mapped_column(
        Numeric(precision=6, scale=2), nullable=False, server_default="0.00"
    )
    valor_unitario: Mapped[Decimal] = mapped_column(Numeric(precision=14, scale=2), nullable=False)
    valor_total: Mapped[Decimal] = mapped_column(Numeric(precision=14, scale=2), nullable=False)
    ativo: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="true"
    )
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    atualizado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    contrato: Mapped["Contrato"] = relationship("Contrato", back_populates="itens_contratuais")

    __table_args__ = (
        CheckConstraint(
            "quantidade >= 0", name="ck_item_contratual_quantidade_nao_negativa"
        ),
        CheckConstraint(
            "bdi_percentual >= 0", name="ck_item_contratual_bdi_nao_negativo"
        ),
    )


class AditivoContratual(Base):
    __tablename__ = "aditivos_contratuais"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True)
    contrato_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("contrato.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    item_contratual_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("itens_contratuais.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    numero_termo: Mapped[str] = mapped_column(String(60), nullable=False)
    delta_quantidade: Mapped[Decimal] = mapped_column(
        Numeric(precision=14, scale=4), nullable=False
    )
    justificativa: Mapped[str] = mapped_column(Text, nullable=False)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class BoletimMedicao(Base):
    __tablename__ = "boletins_medicao"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True)
    contrato_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("contrato.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    numero_sequencial: Mapped[int] = mapped_column(Integer, nullable=False)
    competencia: Mapped[str] = mapped_column(String(7), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="RASCUNHO")
    percentual_retencao: Mapped[Decimal] = mapped_column(
        Numeric(precision=5, scale=2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    percentual_reajuste: Mapped[Decimal] = mapped_column(
        Numeric(precision=6, scale=2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    valor_bruto: Mapped[Decimal] = mapped_column(
        Numeric(precision=14, scale=2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    valor_glosa: Mapped[Decimal] = mapped_column(
        Numeric(precision=14, scale=2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    valor_reajuste: Mapped[Decimal] = mapped_column(
        Numeric(precision=14, scale=2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    valor_retencao: Mapped[Decimal] = mapped_column(
        Numeric(precision=14, scale=2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    valor_liquido: Mapped[Decimal] = mapped_column(
        Numeric(precision=14, scale=2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    numero_nota_fiscal: Mapped[str | None] = mapped_column(String(60), nullable=True)
    aprovado_em: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    faturado_em: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    atualizado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )

    itens: Mapped[list["ItemBoletimMedicao"]] = relationship(
        "ItemBoletimMedicao",
        foreign_keys="[ItemBoletimMedicao.boletim_id]",
        back_populates="boletim",
        cascade="all, delete-orphan",
    )

    __table_args__ = (
        UniqueConstraint("contrato_id", "numero_sequencial", name="uq_bm_contrato_sequencial"),
        CheckConstraint(
            "status IN ('RASCUNHO', 'EM_ANALISE', 'APROVADO', 'FATURADO', 'ESTORNADO')",
            name="ck_bm_status",
        ),
        CheckConstraint(
            "percentual_retencao >= 0 AND percentual_retencao <= 100",
            name="ck_bm_percentual_retencao",
        ),
        CheckConstraint(
            "percentual_reajuste >= 0",
            name="ck_bm_percentual_reajuste",
        ),
    )


class ItemBoletimMedicao(Base):
    __tablename__ = "itens_boletim_medicao"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True)
    boletim_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("boletins_medicao.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    item_contratual_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("itens_contratuais.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    quantidade_medida: Mapped[Decimal] = mapped_column(
        Numeric(precision=14, scale=4), nullable=False
    )
    valor_unitario_snapshot: Mapped[Decimal] = mapped_column(
        Numeric(precision=14, scale=2), nullable=False
    )
    bdi_snapshot: Mapped[Decimal] = mapped_column(
        Numeric(precision=6, scale=2), nullable=False
    )
    valor_bruto_item: Mapped[Decimal] = mapped_column(
        Numeric(precision=14, scale=2), nullable=False
    )
    valor_glosa_item: Mapped[Decimal] = mapped_column(
        Numeric(precision=14, scale=2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    boletim_estornado_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("boletins_medicao.id", ondelete="RESTRICT"),
        nullable=True,
    )

    boletim: Mapped["BoletimMedicao"] = relationship(
        "BoletimMedicao",
        foreign_keys=[boletim_id],
        back_populates="itens",
    )
    item_contratual: Mapped["ItemContratual"] = relationship("ItemContratual")

    __table_args__ = (
        CheckConstraint("valor_glosa_item >= 0", name="ck_item_bm_glosa_nao_negativa"),
    )
