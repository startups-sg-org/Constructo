import uuid
from datetime import datetime
from decimal import Decimal
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field


class StatusBoletimEnum(str, Enum):
    RASCUNHO = "RASCUNHO"
    EM_ANALISE = "EM_ANALISE"
    APROVADO = "APROVADO"
    FATURADO = "FATURADO"
    ESTORNADO = "ESTORNADO"


class BoletimMedicao_Create_Schema(BaseModel):
    competencia: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    percentual_retencao: Decimal = Field(
        default=Decimal("0.00"), ge=0, le=100, max_digits=5, decimal_places=2
    )
    percentual_reajuste: Decimal = Field(
        default=Decimal("0.00"), ge=0, le=500, max_digits=6, decimal_places=2
    )


class BoletimMedicao_Faturar_Schema(BaseModel):
    numero_nota_fiscal: str = Field(min_length=1, max_length=60)


class ItemBoletimMedicao_Input_Schema(BaseModel):
    item_contratual_id: uuid.UUID
    quantidade_medida: Decimal = Field(gt=0, max_digits=14, decimal_places=4)
    valor_glosa_item: Decimal = Field(
        default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2
    )


class BoletimMedicao_ItensUpdate_Schema(BaseModel):
    itens: list[ItemBoletimMedicao_Input_Schema] = Field(min_length=1)


class ItemBoletimMedicao_FromDB_Schema(BaseModel):
    id: uuid.UUID
    boletim_id: uuid.UUID
    item_contratual_id: uuid.UUID
    quantidade_medida: Decimal
    valor_unitario_snapshot: Decimal
    bdi_snapshot: Decimal
    valor_bruto_item: Decimal
    valor_glosa_item: Decimal
    boletim_estornado_id: uuid.UUID | None = None

    model_config = ConfigDict(from_attributes=True)


class ItemBoletimMedicao_Detalhe_Schema(ItemBoletimMedicao_FromDB_Schema):
    descricao_item: str
    unidade: str
    quantidade_contratada: Decimal
    quantidade_acumulada_anterior: Decimal
    quantidade_acumulada_atual: Decimal
    saldo_restante: Decimal
    percentual_fisico_acumulado: Decimal


class BoletimMedicao_FromDB_Schema(BaseModel):
    id: uuid.UUID
    contrato_id: uuid.UUID
    numero_sequencial: int
    competencia: str
    status: StatusBoletimEnum
    percentual_retencao: Decimal
    percentual_reajuste: Decimal
    valor_bruto: Decimal
    valor_glosa: Decimal
    valor_reajuste: Decimal
    valor_retencao: Decimal
    valor_liquido: Decimal
    numero_nota_fiscal: str | None = None
    aprovado_em: datetime | None = None
    faturado_em: datetime | None = None
    criado_em: datetime
    atualizado_em: datetime
    itens: list[ItemBoletimMedicao_FromDB_Schema] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class BoletimMedicao_Detalhe_Schema(BaseModel):
    id: uuid.UUID
    contrato_id: uuid.UUID
    numero_sequencial: int
    competencia: str
    status: StatusBoletimEnum
    percentual_retencao: Decimal
    percentual_reajuste: Decimal
    valor_bruto: Decimal
    valor_glosa: Decimal
    valor_reajuste: Decimal
    valor_retencao: Decimal
    valor_liquido: Decimal
    numero_nota_fiscal: str | None = None
    aprovado_em: datetime | None = None
    faturado_em: datetime | None = None
    criado_em: datetime
    atualizado_em: datetime
    itens: list[ItemBoletimMedicao_Detalhe_Schema] = Field(default_factory=list)
