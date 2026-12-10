import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.banco_de_dados.connections.database_postgres import get_db
from backend.modulos.dominio.rotas import exigir_acesso_ao_empreendimento
from backend.modulos.usuarios.modelos import Usuario
from backend.modulos.usuarios.rotas import get_admin_ou_gestor

from .schemas import (
    REGEX_COMPETENCIA,
    CategoriaDreEnum,
    DreEmpreendimento_Schema,
    EvolucaoMensalItem_Schema,
    LancamentoFinanceiro_Create_Schema,
    LancamentoFinanceiro_FromDB_Schema,
    LancamentoFinanceiro_Update_Schema,
    RegimeFinanceiroEnum,
    StatusLancamentoEnum,
    TipoLancamentoEnum,
)
from .services import FinanceiroService

financeiro_router = APIRouter(
    prefix="/empreendimentos/{empreendimento_id}/financeiro",
    tags=["Financeiro"],
)

financeiro_service = FinanceiroService()


@financeiro_router.get("/evolucao-mensal", response_model=list[EvolucaoMensalItem_Schema])
async def obter_evolucao_mensal(
    empreendimento_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
    regime: Annotated[RegimeFinanceiroEnum, Query()] = RegimeFinanceiroEnum.COMPETENCIA,
    contrato_id: Annotated[uuid.UUID | None, Query()] = None,
):
    await exigir_acesso_ao_empreendimento(db, usuario, empreendimento_id)
    return await financeiro_service.obter_evolucao_mensal(
        db, empreendimento_id, regime, contrato_id=contrato_id
    )


@financeiro_router.get("/dre", response_model=DreEmpreendimento_Schema)
async def obter_dre_empreendimento(
    empreendimento_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
    regime: Annotated[RegimeFinanceiroEnum, Query()] = RegimeFinanceiroEnum.COMPETENCIA,
    competencia: Annotated[str | None, Query(pattern=REGEX_COMPETENCIA)] = None,
    contrato_id: Annotated[uuid.UUID | None, Query()] = None,
):
    await exigir_acesso_ao_empreendimento(db, usuario, empreendimento_id)
    return await financeiro_service.obter_dre(
        db, empreendimento_id, regime, competencia, contrato_id=contrato_id
    )


@financeiro_router.get(
    "/lancamentos", response_model=list[LancamentoFinanceiro_FromDB_Schema]
)
async def listar_lancamentos_financeiros(
    empreendimento_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
    competencia: Annotated[str | None, Query(pattern=REGEX_COMPETENCIA)] = None,
    regime: Annotated[RegimeFinanceiroEnum | None, Query()] = None,
    tipo: Annotated[TipoLancamentoEnum | None, Query()] = None,
    categoria_dre: Annotated[CategoriaDreEnum | None, Query()] = None,
    status_lancamento: Annotated[StatusLancamentoEnum | None, Query(alias="status")] = None,
):
    await exigir_acesso_ao_empreendimento(db, usuario, empreendimento_id)
    return await financeiro_service.listar_lancamentos(
        db,
        empreendimento_id,
        competencia=competencia,
        regime=regime,
        tipo=tipo,
        categoria_dre=categoria_dre,
        status=status_lancamento,
    )


@financeiro_router.post(
    "/lancamentos",
    response_model=LancamentoFinanceiro_FromDB_Schema,
    status_code=status.HTTP_201_CREATED,
)
async def criar_lancamento_financeiro(
    empreendimento_id: int,
    payload: LancamentoFinanceiro_Create_Schema,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await exigir_acesso_ao_empreendimento(db, usuario, empreendimento_id)
    return await financeiro_service.criar_lancamento(db, empreendimento_id, payload)


@financeiro_router.put(
    "/lancamentos/{lancamento_id}",
    response_model=LancamentoFinanceiro_FromDB_Schema,
)
async def atualizar_lancamento_financeiro(
    empreendimento_id: int,
    lancamento_id: uuid.UUID,
    payload: LancamentoFinanceiro_Update_Schema,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await exigir_acesso_ao_empreendimento(db, usuario, empreendimento_id)
    return await financeiro_service.atualizar_lancamento(
        db, empreendimento_id, lancamento_id, payload
    )


@financeiro_router.delete(
    "/lancamentos/{lancamento_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def excluir_lancamento_financeiro(
    empreendimento_id: int,
    lancamento_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await exigir_acesso_ao_empreendimento(db, usuario, empreendimento_id)
    await financeiro_service.excluir_lancamento(db, empreendimento_id, lancamento_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
