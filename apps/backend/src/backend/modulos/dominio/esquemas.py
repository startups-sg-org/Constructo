"""Contratos iniciais da camada de domínio, ainda sem rotas públicas."""

from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from .regras import EstadoProtocolo, ProgressStatus, StatusEmpreendimento, TipoLocal


class Leitura(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int


class EmpreendimentoCriar(BaseModel):
    nome: str = Field(min_length=1, max_length=200)
    descricao: str | None = Field(default=None, max_length=1000)
    endereco: str | None = Field(default=None, max_length=500)
    status: StatusEmpreendimento = StatusEmpreendimento.PLANEJADO

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, nome: str) -> str:
        nome = nome.strip()
        if not nome:
            raise ValueError("Nome é obrigatório")
        return nome

    @field_validator("descricao", "endereco")
    @classmethod
    def normalizar_opcional(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        return valor.strip() or None


class EmpreendimentoAtualizar(BaseModel):
    nome: str | None = Field(default=None, min_length=1, max_length=200)
    descricao: str | None = Field(default=None, max_length=1000)
    endereco: str | None = Field(default=None, max_length=500)
    status: StatusEmpreendimento | None = None

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, nome: str | None) -> str:
        if nome is None or not nome.strip():
            raise ValueError("Nome é obrigatório")
        return nome.strip()

    @field_validator("status")
    @classmethod
    def validar_status(cls, status: StatusEmpreendimento | None) -> StatusEmpreendimento:
        if status is None:
            raise ValueError("Status é obrigatório")
        return status

    @field_validator("descricao", "endereco")
    @classmethod
    def normalizar_opcional(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        return valor.strip() or None


class EmpreendimentoLer(Leitura, EmpreendimentoCriar):
    criado_em: datetime
    atualizado_em: datetime


class LocalCriar(BaseModel):
    empreendimento_id: int
    parent_id: int | None = None
    nome: str = Field(min_length=1, max_length=200)
    tipo: TipoLocal
    ordem: int = Field(default=0, ge=0)

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, nome: str) -> str:
        nome = nome.strip()
        if not nome:
            raise ValueError("Nome é obrigatório")
        return nome


class LocalRaizCriar(BaseModel):
    nome: str = Field(min_length=1, max_length=200)
    tipo: Literal[TipoLocal.TORRE, TipoLocal.BLOCO]
    ordem: int = Field(default=0, ge=0)

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, nome: str) -> str:
        nome = nome.strip()
        if not nome:
            raise ValueError("Nome é obrigatório")
        return nome


class PavimentoCriar(BaseModel):
    nome: str = Field(min_length=1, max_length=200)
    ordem: int = Field(default=0, ge=0)

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, nome: str) -> str:
        nome = nome.strip()
        if not nome:
            raise ValueError("Nome é obrigatório")
        return nome


class UnidadeCriar(PavimentoCriar):
    pass


class LocalAtualizar(PavimentoCriar):
    pass


class LocalLer(Leitura, LocalCriar):
    criado_em: datetime
    atualizado_em: datetime


class LocalHierarquiaLer(LocalLer):
    filhos: list["LocalHierarquiaLer"] = Field(default_factory=list)


class CompradorUnidadeCriar(BaseModel):
    usuario_id: int = Field(gt=0)


class CompradorUnidadeLer(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    usuario_id: int
    local_obra_id: int


class TaxonomiaCriar(BaseModel):
    empreendimento_id: int | None = None
    nome: str = Field(min_length=1, max_length=200)
    descricao: str | None = None
    is_padrao: bool = False

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, nome: str) -> str:
        nome = nome.strip()
        if not nome:
            raise ValueError("Nome é obrigatório")
        return nome

    @field_validator("descricao")
    @classmethod
    def normalizar_descricao(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        return valor.strip() or None


class TaxonomiaPadraoCriar(BaseModel):
    nome: str = Field(min_length=1, max_length=200)
    descricao: str | None = None

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, nome: str) -> str:
        nome = nome.strip()
        if not nome:
            raise ValueError("Nome é obrigatório")
        return nome

    @field_validator("descricao")
    @classmethod
    def normalizar_descricao(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        return valor.strip() or None


class TaxonomiaPersonalizar(BaseModel):
    origem_taxonomia_id: int
    nome: str | None = Field(default=None, min_length=1, max_length=200)
    descricao: str | None = None

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, nome: str | None) -> str | None:
        if nome is None:
            return None
        nome = nome.strip()
        if not nome:
            raise ValueError("Nome é obrigatório")
        return nome

    @field_validator("descricao")
    @classmethod
    def normalizar_descricao(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        return valor.strip() or None


class TaxonomiaConfigurar(BaseModel):
    origem_taxonomia_id: int = Field(gt=0)
    nome: str | None = Field(default=None, min_length=1, max_length=200)
    descricao: str | None = None


class TaxonomiaLer(Leitura, TaxonomiaCriar):
    origem_taxonomia_id: int | None = None
    criado_em: datetime
    atualizado_em: datetime


class TaxonomiaPersonalizadaLer(TaxonomiaLer):
    origem_taxonomia_id: int


class EtapaCriar(BaseModel):
    taxonomia_id: int
    parent_id: int | None = None
    nome: str = Field(min_length=1, max_length=200)
    ordem: int = Field(default=0, ge=0)
    peso: Decimal = Field(default=Decimal("1.00"), gt=0, max_digits=8, decimal_places=2)
    descricao_tecnica: str | None = None
    descricao_cliente: str | None = None

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, nome: str) -> str:
        nome = nome.strip()
        if not nome:
            raise ValueError("Nome é obrigatório")
        return nome

    @field_validator("descricao_tecnica", "descricao_cliente")
    @classmethod
    def normalizar_descricao(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        return valor.strip() or None


class EtapaAtualizar(BaseModel):
    parent_id: int | None = None
    nome: str | None = Field(default=None, min_length=1, max_length=200)
    ordem: int | None = Field(default=None, ge=0)
    peso: Decimal | None = Field(default=None, gt=0, max_digits=8, decimal_places=2)
    descricao_tecnica: str | None = None
    descricao_cliente: str | None = None

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, nome: str | None) -> str | None:
        if nome is None:
            return None
        nome = nome.strip()
        if not nome:
            raise ValueError("Nome é obrigatório")
        return nome

    @field_validator("descricao_tecnica", "descricao_cliente")
    @classmethod
    def normalizar_descricao(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        return valor.strip() or None

    @field_validator("peso")
    @classmethod
    def rejeitar_peso_nulo(cls, peso: Decimal | None) -> Decimal:
        if peso is None:
            raise ValueError("Peso não pode ser nulo")
        return peso


class EtapaLer(Leitura, EtapaCriar):
    pass


class EtapaTaxonomiaCriar(BaseModel):
    parent_id: int | None = None
    nome: str = Field(min_length=1, max_length=200)
    ordem: int = Field(default=0, ge=0)
    peso: Decimal = Field(default=Decimal("1.00"), gt=0, max_digits=8, decimal_places=2)
    descricao_tecnica: str | None = None
    descricao_cliente: str | None = None

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, nome: str) -> str:
        nome = nome.strip()
        if not nome:
            raise ValueError("Nome é obrigatório")
        return nome

    @field_validator("descricao_tecnica", "descricao_cliente")
    @classmethod
    def normalizar_descricao(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        return valor.strip() or None


class ItemProtocoloCriar(BaseModel):
    nome: str = Field(min_length=1, max_length=200)
    descricao: str | None = None
    obrigatorio: bool = True
    ordem: int = Field(default=0, ge=0)

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, nome: str) -> str:
        nome = nome.strip()
        if not nome:
            raise ValueError("Nome é obrigatório")
        return nome

    @field_validator("descricao")
    @classmethod
    def normalizar_descricao(cls, valor: str | None) -> str | None:
        return valor.strip() or None if valor is not None else None


class ItemProtocoloAtualizar(BaseModel):
    nome: str | None = Field(default=None, min_length=1, max_length=200)
    descricao: str | None = None
    obrigatorio: bool | None = None
    ordem: int | None = Field(default=None, ge=0)

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, nome: str | None) -> str | None:
        if nome is None:
            return None
        nome = nome.strip()
        if not nome:
            raise ValueError("Nome é obrigatório")
        return nome

    @field_validator("descricao")
    @classmethod
    def normalizar_descricao(cls, valor: str | None) -> str | None:
        return valor.strip() or None if valor is not None else None


class ItemProtocoloLer(Leitura, ItemProtocoloCriar):
    protocolo_id: int
    criado_em: datetime
    atualizado_em: datetime


class ProtocoloEvidenciaCriar(BaseModel):
    nome: str = Field(min_length=1, max_length=200)
    descricao: str | None = None
    quantidade_minima: int = Field(default=0, ge=0)

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, nome: str) -> str:
        nome = nome.strip()
        if not nome:
            raise ValueError("Nome é obrigatório")
        return nome

    @field_validator("descricao")
    @classmethod
    def normalizar_descricao(cls, valor: str | None) -> str | None:
        return valor.strip() or None if valor is not None else None


class ProtocoloEvidenciaAtualizar(BaseModel):
    nome: str | None = Field(default=None, min_length=1, max_length=200)
    descricao: str | None = None
    quantidade_minima: int | None = Field(default=None, ge=0)

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, nome: str | None) -> str | None:
        if nome is None:
            return None
        nome = nome.strip()
        if not nome:
            raise ValueError("Nome é obrigatório")
        return nome

    @field_validator("descricao")
    @classmethod
    def normalizar_descricao(cls, valor: str | None) -> str | None:
        return valor.strip() or None if valor is not None else None

    @field_validator("quantidade_minima")
    @classmethod
    def validar_quantidade_presente(cls, valor: int | None) -> int:
        if valor is None:
            raise ValueError("Quantidade mínima não pode ser nula")
        return valor


class ProtocoloEvidenciaLer(Leitura, ProtocoloEvidenciaCriar):
    criado_em: datetime
    atualizado_em: datetime
    itens: list[ItemProtocoloLer] = Field(default_factory=list)


class MarcoProtocoloVincular(BaseModel):
    protocolo_evidencia_id: int | None = Field(default=None, gt=0)


class ItemChecklistLer(BaseModel):
    id: int
    nome: str
    descricao: str | None
    obrigatorio: bool
    ordem: int
    concluido: bool
    evidencias_registradas: int


class StatusProtocoloLer(BaseModel):
    estado: EstadoProtocolo
    protocolo: ProtocoloEvidenciaLer | None
    quantidade_registrada: int
    quantidade_minima: int
    quantidade_atendida: bool
    itens: list[ItemChecklistLer]
    itens_obrigatorios_pendentes: list[ItemChecklistLer]
    pendencias: list[str]


class MarcoCriar(BaseModel):
    etapa_id: int
    nome: str = Field(min_length=1, max_length=200)
    ordem: int = Field(default=0, ge=0)
    peso: Decimal = Field(default=Decimal("1.00"), gt=0, max_digits=8, decimal_places=2)
    descricao_tecnica: str | None = None
    descricao_cliente: str | None = None

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, nome: str) -> str:
        nome = nome.strip()
        if not nome:
            raise ValueError("Nome é obrigatório")
        return nome

    @field_validator("descricao_tecnica", "descricao_cliente")
    @classmethod
    def normalizar_descricao(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        return valor.strip() or None


class MarcoAtualizar(BaseModel):
    nome: str | None = Field(default=None, min_length=1, max_length=200)
    ordem: int | None = Field(default=None, ge=0)
    peso: Decimal | None = Field(default=None, gt=0, max_digits=8, decimal_places=2)
    descricao_tecnica: str | None = None
    descricao_cliente: str | None = None

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, nome: str | None) -> str | None:
        if nome is None:
            return None
        nome = nome.strip()
        if not nome:
            raise ValueError("Nome é obrigatório")
        return nome

    @field_validator("descricao_tecnica", "descricao_cliente")
    @classmethod
    def normalizar_descricao(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        return valor.strip() or None

    @field_validator("peso")
    @classmethod
    def rejeitar_peso_nulo(cls, peso: Decimal | None) -> Decimal:
        if peso is None:
            raise ValueError("Peso não pode ser nulo")
        return peso


class MarcoLer(Leitura, MarcoCriar):
    protocolo_evidencia_id: int | None = None


class MarcoEtapaCriar(BaseModel):
    nome: str = Field(min_length=1, max_length=200)
    ordem: int = Field(default=0, ge=0)
    peso: Decimal = Field(default=Decimal("1.00"), gt=0, max_digits=8, decimal_places=2)
    descricao_tecnica: str | None = None
    descricao_cliente: str | None = None

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, nome: str) -> str:
        nome = nome.strip()
        if not nome:
            raise ValueError("Nome é obrigatório")
        return nome

    @field_validator("descricao_tecnica", "descricao_cliente")
    @classmethod
    def normalizar_descricao(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        return valor.strip() or None


class ProgressoMarcoCriar(BaseModel):
    local_obra_id: int
    marco_id: int


class ProgressoMarcoLer(Leitura, ProgressoMarcoCriar):
    status: ProgressStatus
    percentual_execucao: Decimal = Field(ge=0, le=100)
    iniciado_em: datetime | None
    concluido_em: datetime | None
    criado_em: datetime
    atualizado_em: datetime


class MarcoProgressoUnidadeLer(BaseModel):
    marco_id: int
    etapa_id: int
    etapa_nome: str
    marco_nome: str
    ordem: int
    progresso_id: int | None = None
    status: ProgressStatus
    iniciado_em: datetime | None = None
    concluido_em: datetime | None = None


class HistoricoProgressoMarcoLer(Leitura):
    progresso_marco_id: int
    status_anterior: ProgressStatus
    status_novo: ProgressStatus
    percentual_anterior: Decimal = Field(ge=0, le=100)
    percentual_novo: Decimal = Field(ge=0, le=100)
    alterado_por: int
    alterado_em: datetime
    observacao: str | None = None


class ProgressoEtapaLer(BaseModel):
    etapa_id: int
    local_obra_id: int
    total_marcos: int
    concluidos: int
    em_andamento: int
    nao_iniciados: int
    percentual: int


class ProgressoEtapaResumoLer(BaseModel):
    etapa_id: int
    nome: str
    total_marcos: int
    concluidos: int
    em_andamento: int
    nao_iniciados: int
    percentual: int


class LocalProgressoLer(BaseModel):
    id: int
    nome: str
    tipo: TipoLocal


class ProgressoLocalLer(BaseModel):
    local: LocalProgressoLer
    progresso: int
    total_marcos: int
    concluidos: int
    em_andamento: int
    nao_iniciados: int
    quantidade_pavimentos: int
    quantidade_unidades: int
    progresso_por_etapa: list[ProgressoEtapaResumoLer]


class ProgressoMacroetapaLer(BaseModel):
    etapa_id: int
    nome: str
    ordem: int
    total: int
    concluidos: int
    em_andamento: int
    nao_iniciados: int
    percentual: int
    percentual_fisico: Decimal = Decimal("0.00")
    percentual_financeiro: Decimal = Decimal("0.00")
    valor_contratado: Decimal = Decimal("0.00")
    valor_medido: Decimal = Decimal("0.00")
    status: ProgressStatus


class ProgressoEmpreendimentoLer(BaseModel):
    empreendimento_id: int
    total: int
    concluidos: int
    em_andamento: int
    nao_iniciados: int
    percentual: int
    percentual_fisico: Decimal = Decimal("0.00")
    percentual_financeiro: Decimal = Decimal("0.00")
    valor_contratado: Decimal = Decimal("0.00")
    valor_medido: Decimal = Decimal("0.00")
    status: ProgressStatus
    macroetapas: list[ProgressoMacroetapaLer]


class EvidenciaCriar(BaseModel):
    progresso_marco_id: int
    item_protocolo_id: int | None = None
    arquivo_url: str = Field(min_length=1, max_length=1000)
    descricao: str | None = None
    capturado_em: datetime
    usuario_id: int


class EvidenciaLer(Leitura, EvidenciaCriar):
    pass


class EvidenciaRegistrar(BaseModel):
    arquivo_url: str = Field(min_length=1, max_length=1000)
    descricao: str | None = None
    capturado_em: datetime
    item_protocolo_id: int | None = Field(default=None, gt=0)


class PublicacaoCriar(BaseModel):
    progresso_marco_id: int
    titulo: str = Field(min_length=1, max_length=200)
    texto_cliente: str = Field(min_length=1)
    proximo_passo: str | None = None
    evidencia_ids: list[int] = Field(min_length=1)


class PublicacaoLer(Leitura):
    progresso_marco_id: int
    titulo: str
    texto_cliente: str
    proximo_passo: str | None
    publicado_em: datetime | None
    publicado_por: int | None


class VinculoGestor(BaseModel):
    usuario_id: int
    empreendimento_id: int


class VinculoComprador(BaseModel):
    usuario_id: int
    local_obra_id: int


class EmpreendimentoVitrineConfigAtualizar(BaseModel):
    publico_vitrine: bool | None = None
    destaque_vitrine: bool | None = None
    construtora_nome: str | None = Field(default=None, max_length=160)
    cidade_uf: str | None = Field(default=None, max_length=120)
    tipologia: str | None = Field(default=None, max_length=60)
    previsao_entrega: str | None = Field(default=None, max_length=40)
    area_total_m2: Decimal | None = Field(default=None, gt=0, max_digits=12, decimal_places=2)
    capa_url: str | None = Field(default=None, max_length=500)
    contato_comercial: str | None = Field(default=None, max_length=255)

    @field_validator(
        "construtora_nome",
        "cidade_uf",
        "tipologia",
        "previsao_entrega",
        "capa_url",
        "contato_comercial",
    )
    @classmethod
    def normalizar_texto(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        return valor.strip() or None


class EmpreendimentoVitrineConfigLer(Leitura):
    publico_vitrine: bool = False
    destaque_vitrine: bool = False
    construtora_nome: str | None = None
    cidade_uf: str | None = None
    tipologia: str | None = None
    previsao_entrega: str | None = None
    area_total_m2: Decimal | None = None
    capa_url: str | None = None
    contato_comercial: str | None = None


class EmpreendimentoVitrineLer(Leitura):
    nome: str
    descricao: str | None = None
    endereco: str | None = None
    cidade_uf: str | None = None
    construtora_nome: str | None = None
    tipologia: str | None = None
    status: StatusEmpreendimento
    previsao_entrega: str | None = None
    area_total_m2: Decimal | None = None
    capa_url: str | None = None
    contato_comercial: str | None = None
    destaque_vitrine: bool = False
    total_torres: int = 0
    total_pavimentos: int = 0
    total_unidades: int = 0
    percentual_fisico: Decimal = Decimal("0.00")
    etapa_atual: str | None = None
    auditoria_em_dia: bool = False


class LeadConstrutoraCriar(BaseModel):
    nome: str = Field(min_length=2, max_length=160)
    empresa: str = Field(min_length=2, max_length=200)
    email: EmailStr
    telefone: str | None = Field(default=None, max_length=30)
    empreendimento_id: int | None = Field(default=None, gt=0)
    mensagem: str | None = Field(default=None, max_length=2000)

    @field_validator("nome", "empresa")
    @classmethod
    def validar_obrigatorio(cls, valor: str) -> str:
        limpo = valor.strip()
        if not limpo:
            raise ValueError("Campo obrigatório")
        return limpo

    @field_validator("telefone", "mensagem")
    @classmethod
    def normalizar_opcional(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        return valor.strip() or None


class LeadConstrutoraLer(Leitura):
    nome: str
    empresa: str
    email: str
    telefone: str | None = None
    empreendimento_id: int | None = None
    mensagem: str | None = None
    criado_em: datetime
