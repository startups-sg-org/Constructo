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


class EmpreendimentoDossie_Schema(BaseModel):
    id: int
    nome: str
    descricao: str | None = None
    endereco: str | None = None
    status: str
    cidade_uf: str | None = None
    tipologia: str | None = None
    construtora_nome: str | None = None
    previsao_entrega: str | None = None
    capa_url: str | None = None


class EmpresaDossie_Schema(BaseModel):
    id: uuid.UUID
    razao_social: str
    nome_fantasia: str
    cnpj: str
    email: str
    telefone: str
    type: str


class ContratoDossie_Schema(BaseModel):
    id: uuid.UUID
    objeto: str
    descricao: str
    status: str
    bdi_padrao: Decimal
    valor_original: Decimal = Decimal("0.00")
    valor_aditivos: Decimal = Decimal("0.00")
    valor_total: Decimal
    iniciado_em: datetime
    finalizado_em: datetime | None = None
    contratante: EmpresaDossie_Schema
    contratado: EmpresaDossie_Schema
    valor_medido_anterior: Decimal
    valor_medido_atual: Decimal
    valor_medido_acumulado: Decimal
    retencao_acumulada: Decimal = Decimal("0.00")
    reajuste_acumulado: Decimal = Decimal("0.00")
    glosa_acumulada: Decimal = Decimal("0.00")
    saldo_contratual: Decimal
    percentual_executado: Decimal


class ItemBoletimDossie_Schema(ItemBoletimMedicao_Detalhe_Schema):
    etapa_id: int | None = None
    etapa_nome: str | None = None
    preco_unitario_sem_bdi: Decimal
    valor_liquido_item: Decimal
    saldo_restante_valor: Decimal = Decimal("0.00")


class BoletimSerieItem_Schema(BaseModel):
    id: uuid.UUID
    numero_sequencial: int
    competencia: str
    status: StatusBoletimEnum
    valor_bruto: Decimal
    valor_glosa: Decimal
    valor_reajuste: Decimal
    valor_retencao: Decimal
    valor_liquido: Decimal
    numero_nota_fiscal: str | None = None
    aprovado_em: datetime | None = None
    faturado_em: datetime | None = None


class AditivoDossie_Schema(BaseModel):
    id: uuid.UUID
    item_contratual_id: uuid.UUID
    item_descricao: str
    unidade: str = "un"
    numero_termo: str
    delta_quantidade: Decimal
    preco_unitario_com_bdi: Decimal = Decimal("0.00")
    impacto_financeiro: Decimal = Decimal("0.00")
    justificativa: str
    criado_em: datetime


class MarcoProgressoDossie_Schema(BaseModel):
    marco_id: int
    marco_nome: str
    etapa_id: int
    etapa_nome: str
    total_locais: int
    concluidos: int
    em_andamento: int
    nao_iniciados: int
    percentual_concluido: Decimal
    locais_concluidos: list[str] = Field(default_factory=list)


class MacroetapaLastroDossie_Schema(BaseModel):
    etapa_id: int
    etapa_nome: str
    valor_contratado_etapa: Decimal
    valor_medido_anterior_etapa: Decimal
    valor_medido_atual_etapa: Decimal
    percentual_fisico_etapa: Decimal
    percentual_financeiro_etapa: Decimal = Decimal("0.00")
    tem_locais_aferidos: bool = True
    divergencia_fisico_financeira: bool = False
    marcos: list[MarcoProgressoDossie_Schema] = Field(default_factory=list)


class ItemProtocoloDossie_Schema(BaseModel):
    id: int
    nome: str
    obrigatorio: bool
    atendido: bool


class ProtocoloConformidadeDossie_Schema(BaseModel):
    protocolo_id: int
    protocolo_nome: str
    descricao: str | None = None
    marco_id: int
    marco_nome: str
    etapa_nome: str
    quantidade_minima: int
    evidencias_registradas: int
    itens_obrigatorios_total: int
    itens_obrigatorios_atendidos: int
    itens_totais: int
    atendido: bool
    itens: list[ItemProtocoloDossie_Schema] = Field(default_factory=list)


class EvidenciaDossie_Schema(BaseModel):
    id: int
    arquivo_url: str
    descricao_tecnica: str | None = None
    capturado_em: datetime
    na_competencia: bool
    anterior_ao_contrato: bool = False
    pertence_escopo_contrato: bool = True
    local_nome: str
    local_tipo: str
    marco_id: int
    marco_nome: str
    etapa_id: int
    etapa_nome: str
    item_protocolo_nome: str | None = None
    responsavel_nome: str


class LancamentoDossie_Schema(BaseModel):
    id: uuid.UUID
    tipo: str
    categoria_dre: str
    descricao: str
    competencia: str
    status: str
    valor: Decimal
    data_vencimento: str | None = None
    data_pagamento: str | None = None


class EventoTimelineDossie_Schema(BaseModel):
    data_hora: datetime
    tipo: str
    titulo: str
    detalhe: str | None = None
    responsavel: str | None = None


class VerificacaoAuditoria_Schema(BaseModel):
    codigo: str
    titulo: str
    aprovado: bool
    severidade: str = "OK"
    detalhe: str


class AnaliseAuditoriaDossie_Schema(BaseModel):
    status_geral: str
    resumo_escopo: str
    memoria_calculo_texto: str
    lastro_fisico_texto: str
    recomendacao_final: str
    evidencias_fora_escopo_count: int = 0
    protocolos_aplicaveis_status: str = "ATENDIDOS"
    alertas_detalhados: list[str] = Field(default_factory=list)
    verificacoes: list[VerificacaoAuditoria_Schema] = Field(default_factory=list)


class BoletimMedicao_Dossie_Schema(BaseModel):
    empreendimento: EmpreendimentoDossie_Schema
    contrato: ContratoDossie_Schema
    boletim: BoletimMedicao_FromDB_Schema
    itens: list[ItemBoletimDossie_Schema] = Field(default_factory=list)
    serie_boletins: list[BoletimSerieItem_Schema] = Field(default_factory=list)
    aditivos: list[AditivoDossie_Schema] = Field(default_factory=list)
    macroetapas_lastro: list[MacroetapaLastroDossie_Schema] = Field(default_factory=list)
    protocolos_conformidade: list[ProtocoloConformidadeDossie_Schema] = Field(
        default_factory=list
    )
    evidencias: list[EvidenciaDossie_Schema] = Field(default_factory=list)
    evidencias_obra_galeria: list[EvidenciaDossie_Schema] = Field(default_factory=list)
    lancamentos_financeiros: list[LancamentoDossie_Schema] = Field(default_factory=list)
    historico_eventos: list[EventoTimelineDossie_Schema] = Field(default_factory=list)
    analise_auditoria: AnaliseAuditoriaDossie_Schema
