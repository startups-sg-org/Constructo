import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class ItemContratual_FromRequest_Schema(BaseModel):
    # ─── CRIAÇÃO — adiciona um item ao contrato
    # valor_unitario (com BDI) e valor_total são calculados no repositório com
    # arredondamento ROUND_HALF_UP na 2ª casa decimal.
    # ────────────────────────────────
    # Usado em: POST /contratos/{contrato_id}/itens

    etapa_id: int | None = Field(default=None, gt=0)
    descricao: str = Field(min_length=2, max_length=500)
    unidade: str = Field(default="un", min_length=1, max_length=16)
    quantidade: Decimal = Field(gt=0, max_digits=14, decimal_places=4)
    preco_unitario_sem_bdi: Decimal | None = Field(default=None, gt=0)
    bdi_percentual: Decimal = Field(default=Decimal("0.00"), ge=0, le=500)
    valor_unitario: Decimal | None = Field(default=None, gt=0)

    @model_validator(mode="after")
    def validar_preco_informado(self):
        if self.preco_unitario_sem_bdi is None and self.valor_unitario is None:
            raise ValueError(
                "Informe preco_unitario_sem_bdi ou valor_unitario para o item contratual."
            )
        return self


class ItemContratual_UpdateRequest_Schema(BaseModel):
    # ─── ATUALIZAÇÃO — edição parcial
    # valor_total continua fora — recalculado no repositório se quantidade,
    # preco_unitario_sem_bdi, bdi_percentual ou valor_unitario mudarem.
    # ────────────────────────────────
    # Usado em: PUT /contratos/{contrato_id}/itens/{id}

    etapa_id: int | None = Field(default=None, gt=0)
    descricao: str | None = Field(default=None, min_length=2, max_length=500)
    unidade: str | None = Field(default=None, min_length=1, max_length=16)
    quantidade: Decimal | None = Field(default=None, gt=0, max_digits=14, decimal_places=4)
    preco_unitario_sem_bdi: Decimal | None = Field(default=None, gt=0)
    bdi_percentual: Decimal | None = Field(default=None, ge=0, le=500)
    valor_unitario: Decimal | None = Field(default=None, gt=0)


class ItemContratual_StatusRequest_Schema(BaseModel):
    # ─── TOGGLE — ativa ou desativa (soft delete) ────────────────────────────
    # Usado em: PATCH /contratos/{contrato_id}/itens/{id}/status

    ativo: bool


class ItemContratual_FromDB_Schema(BaseModel):
    # ─── SAÍDA COMPLETA ───────────────────────────────────────────────────────
    # Usado em: GET /contratos/{contrato_id}/itens/{id} e na listagem de itens

    id: uuid.UUID
    contrato_id: uuid.UUID
    etapa_id: int | None = None
    descricao: str
    unidade: str
    quantidade: Decimal
    preco_unitario_sem_bdi: Decimal
    bdi_percentual: Decimal
    valor_unitario: Decimal
    valor_total: Decimal
    ativo: bool
    criado_em: datetime
    atualizado_em: datetime

    model_config = ConfigDict(from_attributes=True)


class ItemContratual_ComSaldo_Schema(ItemContratual_FromDB_Schema):
    quantidade_acumulada_anterior: Decimal
    saldo_disponivel: Decimal


class AditivoContratual_FromRequest_Schema(BaseModel):
    numero_termo: str = Field(min_length=1, max_length=60)
    delta_quantidade: Decimal = Field(max_digits=14, decimal_places=4)
    justificativa: str = Field(min_length=5, max_length=2000)

    @model_validator(mode="after")
    def validar_delta_nao_zero(self):
        if self.delta_quantidade == 0:
            raise ValueError("O delta_quantidade do aditivo deve ser diferente de zero.")
        return self


class AditivoContratual_FromDB_Schema(BaseModel):
    id: uuid.UUID
    contrato_id: uuid.UUID
    item_contratual_id: uuid.UUID
    numero_termo: str
    delta_quantidade: Decimal
    justificativa: str
    criado_em: datetime

    model_config = ConfigDict(from_attributes=True)
