"""Regras puras compartilhadas pelos futuros serviços administrativo e comprador."""

from collections.abc import Iterable
from enum import StrEnum


class Papel(StrEnum):
    ADMIN = "ADMIN"
    GESTOR = "GESTOR"
    COMPRADOR = "COMPRADOR"


class StatusEmpreendimento(StrEnum):
    PLANEJADO = "PLANEJADO"
    EM_ANDAMENTO = "EM_ANDAMENTO"
    CONCLUIDO = "CONCLUIDO"
    INATIVO = "INATIVO"


class TipoLocal(StrEnum):
    TORRE = "TORRE"
    BLOCO = "BLOCO"
    PAVIMENTO = "PAVIMENTO"
    UNIDADE = "UNIDADE"


class EstadoProtocolo(StrEnum):
    SEM_PROTOCOLO = "SEM_PROTOCOLO"
    INCOMPLETO = "INCOMPLETO"
    COMPLETO = "COMPLETO"


class ProgressStatus(StrEnum):
    NAO_INICIADO = "NAO_INICIADO"
    EM_ANDAMENTO = "EM_ANDAMENTO"
    CONCLUIDO = "CONCLUIDO"


# Compatibilidade com o nome usado pelos services e contratos existentes.
EstadoMarco = ProgressStatus


TRANSICOES = {
    EstadoMarco.NAO_INICIADO: {EstadoMarco.EM_ANDAMENTO},
    EstadoMarco.EM_ANDAMENTO: {EstadoMarco.CONCLUIDO},
    EstadoMarco.CONCLUIDO: {EstadoMarco.EM_ANDAMENTO},
}


def validar_transicao(atual: EstadoMarco, proximo: EstadoMarco) -> None:
    if proximo not in TRANSICOES[atual]:
        raise ValueError(f"Transição inválida: {atual} → {proximo}")


def calcular_progresso(estados: Iterable[EstadoMarco]) -> int:
    """Percentual inteiro dos marcos aplicáveis à unidade; sem marcos, zero."""
    valores = list(estados)
    return (
        round(100 * sum(estado == EstadoMarco.CONCLUIDO for estado in valores) / len(valores))
        if valores
        else 0
    )



# TODO (futuro): Revisão da regra de negócio de `calcular_progresso` (considerada frágil).
#
# Hoje a função calcula uma porcentagem baseada apenas na contagem de marcos concluídos
# (estados discretos: concluído ou não concluído), sem considerar valores financeiros,
# horas gastas, pesos de planilha ou percentuais parciais de execução.
#
# Na prática, funciona como um checklist de etapas (marcos):
# - Cada marco da unidade vale exatamente 1 ponto (todos têm o mesmo peso).
# - Se uma unidade tem 5 marcos e 2 estão marcados como CONCLUIDO, o progresso será 40%
#   (2 / 5), mesmo que um dos outros 3 marcos esteja EM_ANDAMENTO em 90% ou que um marco
#   seja mais caro/demorado que outro na obra.
#
# Quando o sistema precisar de avanço físico ou financeiro ponderado (vindo de medições
# ou planilhas), criar nova lógica/função usando pesos ou valores numéricos vindos do banco.