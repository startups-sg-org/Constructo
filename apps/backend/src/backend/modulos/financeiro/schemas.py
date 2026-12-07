import uuid
from datetime import date, datetime
from decimal import Decimal
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field, model_validator

REGEX_COMPETENCIA = r"^\d{4}-(0[1-9]|1[0-2])$"


class TipoLancamentoEnum(str, Enum):
    RECEITA = "RECEITA"
    DESPESA = "DESPESA"


class CategoriaDreEnum(str, Enum):
    RECEITA_BRUTA = "RECEITA_BRUTA"
    DEDUCAO_IMPOSTO = "DEDUCAO_IMPOSTO"
    CUSTO_DIRETO_MATERIAL = "CUSTO_DIRETO_MATERIAL"
    CUSTO_DIRETO_MAO_OBRA = "CUSTO_DIRETO_MAO_OBRA"
    CUSTO_DIRETO_OUTROS = "CUSTO_DIRETO_OUTROS"
    DESPESA_ADMINISTRATIVA = "DESPESA_ADMINISTRATIVA"


class StatusLancamentoEnum(str, Enum):
    PREVISTO = "PREVISTO"
    PAGO = "PAGO"
    CANCELADO = "CANCELADO"


class RegimeFinanceiroEnum(str, Enum):
    COMPETENCIA = "competencia"
    CAIXA = "caixa"


class TipoLinhaDreEnum(str, Enum):
    RECEITA = "RECEITA"
    DEDUCAO = "DEDUCAO"
    SUBTOTAL = "SUBTOTAL"
    CUSTO = "CUSTO"
    DESPESA = "DESPESA"
    RESULTADO = "RESULTADO"


def validar_correspondencia_tipo_categoria(
    tipo: TipoLancamentoEnum, categoria: CategoriaDreEnum
) -> None:
    if categoria == CategoriaDreEnum.RECEITA_BRUTA and tipo != TipoLancamentoEnum.RECEITA:
        raise ValueError("A categoria RECEITA_BRUTA exige tipo RECEITA.")
    if categoria != CategoriaDreEnum.RECEITA_BRUTA and tipo != TipoLancamentoEnum.DESPESA:
        raise ValueError(f"A categoria {categoria.value} exige tipo DESPESA.")


class LancamentoFinanceiro_Create_Schema(BaseModel):
    tipo: TipoLancamentoEnum
    categoria_dre: CategoriaDreEnum
    descricao: str = Field(min_length=2, max_length=255)
    competencia: str = Field(pattern=REGEX_COMPETENCIA)
    data_vencimento: date | None = None
    data_pagamento: date | None = None
    status: StatusLancamentoEnum = StatusLancamentoEnum.PREVISTO
    valor: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    contrato_id: uuid.UUID | None = None
    observacao: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def validar_consistencia(self):
        validar_correspondencia_tipo_categoria(self.tipo, self.categoria_dre)
        if self.status == StatusLancamentoEnum.PAGO and self.data_pagamento is None:
            raise ValueError(
                "Informe a data de pagamento/recebimento para lançamentos com status PAGO."
            )
        return self


class LancamentoFinanceiro_Update_Schema(BaseModel):
    tipo: TipoLancamentoEnum | None = None
    categoria_dre: CategoriaDreEnum | None = None
    descricao: str | None = Field(default=None, min_length=2, max_length=255)
    competencia: str | None = Field(default=None, pattern=REGEX_COMPETENCIA)
    data_vencimento: date | None = None
    data_pagamento: date | None = None
    status: StatusLancamentoEnum | None = None
    valor: Decimal | None = Field(default=None, gt=0, max_digits=14, decimal_places=2)
    contrato_id: uuid.UUID | None = None
    observacao: str | None = Field(default=None, max_length=2000)


class LancamentoFinanceiro_FromDB_Schema(BaseModel):
    id: uuid.UUID
    empreendimento_id: int
    tipo: TipoLancamentoEnum
    categoria_dre: CategoriaDreEnum
    descricao: str
    competencia: str
    data_vencimento: date | None
    data_pagamento: date | None
    status: StatusLancamentoEnum
    valor: Decimal
    contrato_id: uuid.UUID | None
    observacao: str | None
    criado_em: datetime
    atualizado_em: datetime

    model_config = ConfigDict(from_attributes=True)


class EvolucaoMensalItem_Schema(BaseModel):
    competencia: str
    entradas: Decimal
    saidas: Decimal
    resultado_mes: Decimal
    saldo_acumulado: Decimal


class LinhaDre_Schema(BaseModel):
    codigo: str
    nome: str
    valor: Decimal
    percentual_av: Decimal
    tipo_linha: TipoLinhaDreEnum
    nivel: int = 0
    origem_automatica: bool = False


class KpisDre_Schema(BaseModel):
    receita_liquida: Decimal
    custo_total: Decimal
    resultado_liquido: Decimal
    margem_liquida_percentual: Decimal


class DreEmpreendimento_Schema(BaseModel):
    empreendimento_id: int
    regime: RegimeFinanceiroEnum
    competencia_selecionada: str | None = None
    kpis: KpisDre_Schema
    linhas: list[LinhaDre_Schema]
