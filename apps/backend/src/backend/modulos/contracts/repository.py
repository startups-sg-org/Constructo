import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from .models import Contrato, Empresa, ItemContratual
from .schema.contratos_schema import (
    Contrato_FromDB_Schema,
    Contrato_FromRequest_Schema,
    Contrato_StatusRequest_Schema,
    Contrato_UpdateRequest_Schema,
    ContratoResumo_FromDB_Schema,
)
from .schema.empresas_schema import (
    Empresa_FromDB_Schema,
    Empresa_FromRequest_Schema,
    Empresa_StatusRequest_Schema,
    Empresa_UpdateRequest_Schema,
    EmpresaResumo_FromDB_Schema,
    TipoEmpresaEnum,
)
from .schema.itens_contratuais_schemas import (
    ItemContratual_FromDB_Schema,
    ItemContratual_FromRequest_Schema,
    ItemContratual_StatusRequest_Schema,
    ItemContratual_UpdateRequest_Schema,
)


class EmpresaRepo:
    async def create_empresa(
        self, db: AsyncSession, payload: Empresa_FromRequest_Schema, tipo: TipoEmpresaEnum
    ) -> Empresa_FromDB_Schema:
        # tipo vem como parâmetro à parte — não faz parte do payload,
        # é a rota (/contratantes ou /contratadas) quem decide isso
        obj = Empresa(id=uuid.uuid4(), type=tipo, **payload.model_dump())
        db.add(obj)
        await db.flush()
        await db.refresh(obj)
        return Empresa_FromDB_Schema.model_validate(obj)

    async def get_empresa_by_id(
        self, db: AsyncSession, empresa_id: uuid.UUID
    ) -> Empresa_FromDB_Schema | None:
        result = await db.execute(select(Empresa).where(Empresa.id == empresa_id))
        empresa = result.scalar_one_or_none()
        if empresa is None:
            return None
        return Empresa_FromDB_Schema.model_validate(empresa)

    async def get_all_empresas(self, db: AsyncSession) -> list[EmpresaResumo_FromDB_Schema]:
        result = await db.execute(select(Empresa))
        empresas = result.scalars().all()
        return [EmpresaResumo_FromDB_Schema.model_validate(empresa) for empresa in empresas]

    async def update_empresa(
        self, db: AsyncSession, empresa_id: uuid.UUID, payload: Empresa_UpdateRequest_Schema
    ) -> Empresa_FromDB_Schema | None:
        result = await db.execute(select(Empresa).where(Empresa.id == empresa_id))
        empresa = result.scalar_one_or_none()
        if empresa is None:
            return None

        for key, value in payload.model_dump(exclude_unset=True).items():
            setattr(empresa, key, value)

        await db.flush()
        await db.refresh(empresa)
        return Empresa_FromDB_Schema.model_validate(empresa)

    async def desativar_empresa(
        self, db: AsyncSession, empresa_id: uuid.UUID, payload: Empresa_StatusRequest_Schema
    ) -> Empresa_FromDB_Schema | None:
        result = await db.execute(select(Empresa).where(Empresa.id == empresa_id))
        empresa = result.scalar_one_or_none()
        if empresa is None:
            return None

        empresa.ativo = payload.ativo
        await db.flush()
        await db.refresh(empresa)
        return Empresa_FromDB_Schema.model_validate(empresa)


class ContratosRepo:

    async def create_contrato(self, db: AsyncSession, payload: Contrato_FromRequest_Schema) -> Contrato_FromDB_Schema:
        dados = payload.model_dump(exclude={"data_inicio", "data_fim"})
        obj = Contrato(
            id=uuid.uuid4(),
            **dados,
            **({"iniciado_em": payload.data_inicio} if payload.data_inicio else {}),
            finalizado_em=payload.data_fim,
        )
        db.add(obj)
        await db.flush()
        contrato = await self.get_contrato(db, obj.id)
        assert contrato is not None
        return contrato

    async def listar_por_empreendimento(
        self, db: AsyncSession, empreendimento_id: int
    ) -> list[ContratoResumo_FromDB_Schema]:
        resultado = await db.scalars(
            select(Contrato)
            .options(selectinload(Contrato.contratante), selectinload(Contrato.contratado))
            .where(Contrato.empreendimento_id == empreendimento_id)
            .order_by(Contrato.iniciado_em.desc(), Contrato.id.desc())
        )
        return [ContratoResumo_FromDB_Schema.model_validate(item) for item in resultado.all()]

    async def get_contrato(self, db: AsyncSession, contrato_id: uuid.UUID) -> Contrato_FromDB_Schema | None:
        result = await db.execute(
            select(Contrato)
            .options(selectinload(Contrato.contratante), selectinload(Contrato.contratado))
            .where(Contrato.id == contrato_id)
        )
        contrato = result.scalar_one_or_none()
        if contrato is None:
            return None
        return Contrato_FromDB_Schema.model_validate(contrato)

    async def update_contrato(
        self, db: AsyncSession, contrato_id: uuid.UUID, payload: Contrato_UpdateRequest_Schema
    ) -> Contrato_FromDB_Schema | None:
        result = await db.execute(
            select(Contrato)
            .options(selectinload(Contrato.contratante), selectinload(Contrato.contratado))
            .where(Contrato.id == contrato_id)
        )
        contrato = result.scalar_one_or_none()
        if contrato is None:
            return None

        for key, value in payload.model_dump(exclude_unset=True).items():
            setattr(contrato, key, value)

        await db.flush()
        atualizado = await self.get_contrato(db, contrato_id)
        assert atualizado is not None
        return atualizado

    async def atualizar_status_contrato(
        self, db: AsyncSession, contrato_id: uuid.UUID, payload: Contrato_StatusRequest_Schema
    ) -> Contrato_FromDB_Schema | None:
        # substitui a antiga exclusão física — contrato nunca é apagado
        # de verdade, só transita de status (ativo/inativo/finalizado)
        result = await db.execute(
            select(Contrato)
            .options(selectinload(Contrato.contratante), selectinload(Contrato.contratado))
            .where(Contrato.id == contrato_id)
        )
        contrato = result.scalar_one_or_none()
        if contrato is None:
            return None

        contrato.status = payload.status
        contrato.finalizado_em = datetime.now(UTC) if payload.status.value == "finalizado" else None
        await db.flush()
        atualizado = await self.get_contrato(db, contrato_id)
        assert atualizado is not None
        return atualizado


class ItensContratuaisRepo:
    async def create_item_contratual(
        self, db: AsyncSession, contrato_id: uuid.UUID, payload: ItemContratual_FromRequest_Schema
    ) -> ItemContratual_FromDB_Schema:
        dados = payload.model_dump()
        obj = ItemContratual(
            id=uuid.uuid4(),
            contrato_id=contrato_id,
            **dados,
            valor_total=dados["quantidade"] * dados["valor_unitario"],
        )
        db.add(obj)
        await db.flush()
        await db.refresh(obj)
        return ItemContratual_FromDB_Schema.model_validate(obj)

    async def get_item_contratual(
        self, db: AsyncSession, contrato_id: uuid.UUID, item_id: uuid.UUID
    ) -> ItemContratual_FromDB_Schema | None:
        result = await db.execute(
            select(ItemContratual).where(
                ItemContratual.id == item_id, ItemContratual.contrato_id == contrato_id
            )
        )
        item = result.scalar_one_or_none()
        if item is None:
            return None
        return ItemContratual_FromDB_Schema.model_validate(item)

    async def update_item_contratual(
        self,
        db: AsyncSession,
        contrato_id: uuid.UUID,
        item_id: uuid.UUID,
        payload: ItemContratual_UpdateRequest_Schema,
    ) -> ItemContratual_FromDB_Schema | None:
        result = await db.execute(
            select(ItemContratual).where(
                ItemContratual.id == item_id, ItemContratual.contrato_id == contrato_id
            )
        )
        item = result.scalar_one_or_none()
        if item is None:
            return None

        for key, value in payload.model_dump(exclude_unset=True).items():
            setattr(item, key, value)
        item.valor_total = item.quantidade * item.valor_unitario

        item.valor_total = item.quantidade * item.valor_unitario

        await db.flush()
        await db.refresh(item)
        return ItemContratual_FromDB_Schema.model_validate(item)
