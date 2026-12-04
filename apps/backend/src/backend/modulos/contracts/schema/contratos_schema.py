import uuid
from datetime import UTC, datetime
from decimal import Decimal
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field, model_validator

from .empresas_schema import EmpresaLite_FromDB_Schema


def datetime_em_utc(valor: datetime) -> datetime:
    if valor.tzinfo is None:
        return valor.replace(tzinfo=UTC)
    return valor.astimezone(UTC)


class StatusContratoEnum(str, Enum):
    ATIVO = "ativo"
    INATIVO = "inativo"
    FINALIZADO = "finalizado"


class Contrato_FromRequest_Schema(BaseModel):
    # ─── CRIAÇÃO — cadastra um novo contrato
    # status NÃO vem no payload — todo contrato nasce "ativo", setado no service
    # ────────────────────────────────
    # Usado em: POST /contratos
    # Quem usa: admin / gestor da construtora

    empreendimento_id: int = Field(gt=0)
    contratante_id: uuid.UUID
    contratado_id: uuid.UUID
    descricao: str = Field(min_length=2, max_length=2000)
    valor_total: Decimal = Field(gt=0)
    bdi_padrao: Decimal = Field(default=Decimal("0.00"), ge=0, le=500)
    objeto: str = Field(min_length=2, max_length=2000)
    data_inicio: datetime | None = None
    data_fim: datetime | None = None

    @model_validator(mode="after")
    def validar_periodo(self):
        if (
            self.data_inicio is not None
            and self.data_fim is not None
            and datetime_em_utc(self.data_fim) < datetime_em_utc(self.data_inicio)
        ):
            raise ValueError("Data final deve ser igual ou posterior à data inicial")
        return self


class Contrato_UpdateRequest_Schema(BaseModel):
    # ─── ATUALIZAÇÃO — edição parcial
    # contratante_id e contratado_id de fora — trocar as partes de um
    # contrato já registrado não é uma edição comum, seria um novo contrato
    # ────────────────────────────────
    # Usado em: PUT /contratos/{id}

    descricao: str | None = Field(default=None, min_length=2, max_length=2000)
    objeto: str | None = Field(default=None, min_length=2, max_length=2000)
    valor_total: Decimal | None = Field(default=None, gt=0)
    bdi_padrao: Decimal | None = Field(default=None, ge=0, le=500)
    data_inicio: datetime | None = None
    data_fim: datetime | None = None


class Contrato_StatusRequest_Schema(BaseModel):
    # ─── TRANSIÇÃO DE STATUS — ativo → inativo / finalizado ──────────────────
    # Usado em: PATCH /contratos/{id}/status

    status: StatusContratoEnum


class Contrato_FromDB_Schema(BaseModel):
    # ─── SAÍDA COMPLETA ───────────────────────────────────────────────────────
    # Usado em: GET /contratos/{id}
    # ⚠ depende do relationship contratante/contratado estar corrigido no
    # model — hoje "contratado" aponta pra uma classe que não existe

    id: uuid.UUID
    empreendimento_id: int
    contratante: EmpresaLite_FromDB_Schema
    contratado: EmpresaLite_FromDB_Schema
    descricao: str
    objeto: str
    valor_total: Decimal
    bdi_padrao: Decimal
    data_inicio: datetime
    data_fim: datetime | None = None
    status: StatusContratoEnum
    iniciado_em: datetime
    criado_em: datetime
    atualizado_em: datetime
    finalizado_em: datetime | None

    model_config = ConfigDict(from_attributes=True)


class ContratoResumo_FromDB_Schema(BaseModel):
    # ─── SAÍDA RESUMIDA — listagem no painel ─────────────────────────────────
    # Usado em: GET /contratos

    id: uuid.UUID
    empreendimento_id: int
    contratante: EmpresaLite_FromDB_Schema
    contratado: EmpresaLite_FromDB_Schema
    descricao: str
    objeto: str
    valor_total: Decimal
    bdi_padrao: Decimal
    status: StatusContratoEnum
    iniciado_em: datetime
    finalizado_em: datetime | None

    model_config = ConfigDict(from_attributes=True)
