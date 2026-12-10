import uuid

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from .dossie_repository import DossieMedicaoRepo
from .medicoes_repository import MedicaoError, MedicoesRepo
from .schema.medicoes_schema import (
    BoletimMedicao_Create_Schema,
    BoletimMedicao_Detalhe_Schema,
    BoletimMedicao_Dossie_Schema,
    BoletimMedicao_Faturar_Schema,
    BoletimMedicao_FromDB_Schema,
    BoletimMedicao_ItensUpdate_Schema,
)


class MedicaoService:
    def __init__(self) -> None:
        self.repo = MedicoesRepo()
        self.dossie_repo = DossieMedicaoRepo()

    async def criar_boletim(
        self,
        db: AsyncSession,
        contrato_id: uuid.UUID,
        payload: BoletimMedicao_Create_Schema,
    ) -> BoletimMedicao_FromDB_Schema:
        try:
            return await self.repo.criar_boletim(db, contrato_id, payload)
        except MedicaoError as erro:
            raise HTTPException(status_code=erro.status_code, detail=erro.detail) from erro

    async def registrar_itens(
        self,
        db: AsyncSession,
        contrato_id: uuid.UUID,
        boletim_id: uuid.UUID,
        payload: BoletimMedicao_ItensUpdate_Schema,
    ) -> BoletimMedicao_FromDB_Schema:
        try:
            return await self.repo.registrar_itens(db, contrato_id, boletim_id, payload)
        except MedicaoError as erro:
            raise HTTPException(status_code=erro.status_code, detail=erro.detail) from erro

    async def enviar_analise(
        self, db: AsyncSession, contrato_id: uuid.UUID, boletim_id: uuid.UUID
    ) -> BoletimMedicao_FromDB_Schema:
        try:
            return await self.repo.enviar_analise(db, contrato_id, boletim_id)
        except MedicaoError as erro:
            raise HTTPException(status_code=erro.status_code, detail=erro.detail) from erro

    async def aprovar_boletim(
        self, db: AsyncSession, contrato_id: uuid.UUID, boletim_id: uuid.UUID
    ) -> BoletimMedicao_FromDB_Schema:
        try:
            return await self.repo.aprovar_boletim(db, contrato_id, boletim_id)
        except MedicaoError as erro:
            raise HTTPException(status_code=erro.status_code, detail=erro.detail) from erro

    async def faturar_boletim(
        self,
        db: AsyncSession,
        contrato_id: uuid.UUID,
        boletim_id: uuid.UUID,
        payload: BoletimMedicao_Faturar_Schema,
    ) -> BoletimMedicao_FromDB_Schema:
        try:
            return await self.repo.faturar_boletim(db, contrato_id, boletim_id, payload)
        except MedicaoError as erro:
            raise HTTPException(status_code=erro.status_code, detail=erro.detail) from erro

    async def estornar_boletim(
        self, db: AsyncSession, contrato_id: uuid.UUID, boletim_id: uuid.UUID
    ) -> BoletimMedicao_FromDB_Schema:
        try:
            return await self.repo.estornar_boletim(db, contrato_id, boletim_id)
        except MedicaoError as erro:
            raise HTTPException(status_code=erro.status_code, detail=erro.detail) from erro

    async def listar_boletins(
        self, db: AsyncSession, contrato_id: uuid.UUID
    ) -> list[BoletimMedicao_FromDB_Schema]:
        return await self.repo.listar_boletins(db, contrato_id)

    async def obter_detalhe_boletim(
        self, db: AsyncSession, contrato_id: uuid.UUID, boletim_id: uuid.UUID
    ) -> BoletimMedicao_Detalhe_Schema:
        try:
            return await self.repo.obter_detalhe_boletim(db, contrato_id, boletim_id)
        except MedicaoError as erro:
            raise HTTPException(status_code=erro.status_code, detail=erro.detail) from erro

    async def obter_dossie_boletim(
        self, db: AsyncSession, contrato_id: uuid.UUID, boletim_id: uuid.UUID
    ) -> BoletimMedicao_Dossie_Schema:
        try:
            return await self.dossie_repo.montar_dossie(db, contrato_id, boletim_id)
        except MedicaoError as erro:
            raise HTTPException(status_code=erro.status_code, detail=erro.detail) from erro
