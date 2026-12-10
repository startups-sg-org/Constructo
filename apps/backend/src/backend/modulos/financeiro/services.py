import uuid

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from .repository import FinanceiroError, FinanceiroRepo
from .schemas import (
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


class FinanceiroService:
    def __init__(self) -> None:
        self.repo = FinanceiroRepo()

    async def listar_lancamentos(
        self,
        db: AsyncSession,
        empreendimento_id: int,
        *,
        competencia: str | None = None,
        regime: RegimeFinanceiroEnum | None = None,
        tipo: TipoLancamentoEnum | None = None,
        categoria_dre: CategoriaDreEnum | None = None,
        status: StatusLancamentoEnum | None = None,
    ) -> list[LancamentoFinanceiro_FromDB_Schema]:
        try:
            return await self.repo.listar_lancamentos(
                db,
                empreendimento_id,
                competencia=competencia,
                regime=regime,
                tipo=tipo,
                categoria_dre=categoria_dre,
                status=status,
            )
        except FinanceiroError as erro:
            raise HTTPException(status_code=erro.status_code, detail=erro.detail) from erro

    async def criar_lancamento(
        self,
        db: AsyncSession,
        empreendimento_id: int,
        payload: LancamentoFinanceiro_Create_Schema,
    ) -> LancamentoFinanceiro_FromDB_Schema:
        try:
            return await self.repo.criar_lancamento(db, empreendimento_id, payload)
        except FinanceiroError as erro:
            raise HTTPException(status_code=erro.status_code, detail=erro.detail) from erro

    async def atualizar_lancamento(
        self,
        db: AsyncSession,
        empreendimento_id: int,
        lancamento_id: uuid.UUID,
        payload: LancamentoFinanceiro_Update_Schema,
    ) -> LancamentoFinanceiro_FromDB_Schema:
        try:
            return await self.repo.atualizar_lancamento(
                db, empreendimento_id, lancamento_id, payload
            )
        except FinanceiroError as erro:
            raise HTTPException(status_code=erro.status_code, detail=erro.detail) from erro

    async def excluir_lancamento(
        self,
        db: AsyncSession,
        empreendimento_id: int,
        lancamento_id: uuid.UUID,
    ) -> None:
        try:
            await self.repo.excluir_lancamento(db, empreendimento_id, lancamento_id)
        except FinanceiroError as erro:
            raise HTTPException(status_code=erro.status_code, detail=erro.detail) from erro

    async def obter_evolucao_mensal(
        self,
        db: AsyncSession,
        empreendimento_id: int,
        regime: RegimeFinanceiroEnum,
        contrato_id: uuid.UUID | None = None,
    ) -> list[EvolucaoMensalItem_Schema]:
        try:
            return await self.repo.obter_evolucao_mensal(
                db, empreendimento_id, regime, contrato_id=contrato_id
            )
        except FinanceiroError as erro:
            raise HTTPException(status_code=erro.status_code, detail=erro.detail) from erro

    async def obter_dre(
        self,
        db: AsyncSession,
        empreendimento_id: int,
        regime: RegimeFinanceiroEnum,
        competencia: str | None = None,
        contrato_id: uuid.UUID | None = None,
    ) -> DreEmpreendimento_Schema:
        try:
            return await self.repo.obter_dre(
                db, empreendimento_id, regime, competencia, contrato_id=contrato_id
            )
        except FinanceiroError as erro:
            raise HTTPException(status_code=erro.status_code, detail=erro.detail) from erro
