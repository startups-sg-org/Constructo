import uuid
from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from .models import (
    AditivoContratual,
    BoletimMedicao,
    Contrato,
    Empresa,
    ItemBoletimMedicao,
    ItemContratual,
)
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
    AditivoContratual_FromDB_Schema,
    AditivoContratual_FromRequest_Schema,
    ItemContratual_ComSaldo_Schema,
    ItemContratual_FromDB_Schema,
    ItemContratual_FromRequest_Schema,
    ItemContratual_StatusRequest_Schema,
    ItemContratual_UpdateRequest_Schema,
)

CENTAVOS = Decimal("0.01")


def calcular_valores_item_contratual(
    quantidade: Decimal,
    preco_unitario_sem_bdi: Decimal,
    bdi_percentual: Decimal,
) -> tuple[Decimal, Decimal]:
    """Calcula preço unitário com BDI e valor total do item com ROUND_HALF_UP em 2 casas."""
    fator_bdi = Decimal(1) + (bdi_percentual / Decimal(100))
    valor_unitario = (preco_unitario_sem_bdi * fator_bdi).quantize(
        CENTAVOS, rounding=ROUND_HALF_UP
    )
    valor_total = (quantidade * valor_unitario).quantize(
        CENTAVOS, rounding=ROUND_HALF_UP
    )
    return valor_unitario, valor_total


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

        dados = payload.model_dump(exclude_unset=True)
        if "data_inicio" in dados:
            valor_inicio = dados.pop("data_inicio")
            if valor_inicio is not None:
                contrato.iniciado_em = valor_inicio
        if "data_fim" in dados:
            contrato.finalizado_em = dados.pop("data_fim")

        for key, value in dados.items():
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
    async def _recalcular_valor_total_contrato(
        self, db: AsyncSession, contrato_id: uuid.UUID
    ) -> Decimal:
        total = await db.scalar(
            select(func.coalesce(func.sum(ItemContratual.valor_total), Decimal("0.00"))).where(
                ItemContratual.contrato_id == contrato_id,
                ItemContratual.ativo.is_(True),
            )
        )
        total_arredondado = Decimal(total or 0).quantize(CENTAVOS, rounding=ROUND_HALF_UP)
        contrato = await db.scalar(
            select(Contrato).where(Contrato.id == contrato_id).with_for_update()
        )
        if contrato is not None:
            contrato.valor_total = total_arredondado
        return total_arredondado

    async def create_item_contratual(
        self, db: AsyncSession, contrato_id: uuid.UUID, payload: ItemContratual_FromRequest_Schema
    ) -> ItemContratual_FromDB_Schema:
        preco_sem_bdi = (
            payload.preco_unitario_sem_bdi
            if payload.preco_unitario_sem_bdi is not None
            else payload.valor_unitario
        )
        assert preco_sem_bdi is not None
        valor_unitario, valor_total = calcular_valores_item_contratual(
            payload.quantidade,
            preco_sem_bdi,
            payload.bdi_percentual,
        )
        obj = ItemContratual(
            id=uuid.uuid4(),
            contrato_id=contrato_id,
            etapa_id=payload.etapa_id,
            descricao=payload.descricao,
            unidade=payload.unidade,
            quantidade=payload.quantidade,
            preco_unitario_sem_bdi=preco_sem_bdi.quantize(CENTAVOS, rounding=ROUND_HALF_UP),
            bdi_percentual=payload.bdi_percentual.quantize(CENTAVOS, rounding=ROUND_HALF_UP),
            valor_unitario=valor_unitario,
            valor_total=valor_total,
            ativo=True,
        )
        db.add(obj)
        await db.flush()
        await self._recalcular_valor_total_contrato(db, contrato_id)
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
            select(ItemContratual)
            .where(ItemContratual.id == item_id, ItemContratual.contrato_id == contrato_id)
            .with_for_update()
        )
        item = result.scalar_one_or_none()
        if item is None:
            return None

        dados = payload.model_dump(exclude_unset=True)
        if "valor_unitario" in dados and "preco_unitario_sem_bdi" not in dados:
            dados["preco_unitario_sem_bdi"] = dados.pop("valor_unitario")
        else:
            dados.pop("valor_unitario", None)

        for key, value in dados.items():
            setattr(item, key, value)

        item.preco_unitario_sem_bdi = Decimal(item.preco_unitario_sem_bdi).quantize(
            CENTAVOS, rounding=ROUND_HALF_UP
        )
        item.bdi_percentual = Decimal(item.bdi_percentual).quantize(
            CENTAVOS, rounding=ROUND_HALF_UP
        )
        valor_unitario, valor_total = calcular_valores_item_contratual(
            Decimal(item.quantidade),
            item.preco_unitario_sem_bdi,
            item.bdi_percentual,
        )
        item.valor_unitario = valor_unitario
        item.valor_total = valor_total

        await db.flush()
        await self._recalcular_valor_total_contrato(db, contrato_id)
        await db.refresh(item)
        return ItemContratual_FromDB_Schema.model_validate(item)

    async def atualizar_status_item(
        self,
        db: AsyncSession,
        contrato_id: uuid.UUID,
        item_id: uuid.UUID,
        payload: ItemContratual_StatusRequest_Schema,
    ) -> ItemContratual_FromDB_Schema | None:
        result = await db.execute(
            select(ItemContratual)
            .where(ItemContratual.id == item_id, ItemContratual.contrato_id == contrato_id)
            .with_for_update()
        )
        item = result.scalar_one_or_none()
        if item is None:
            return None

        item.ativo = payload.ativo
        await db.flush()
        await self._recalcular_valor_total_contrato(db, contrato_id)
        await db.refresh(item)
        return ItemContratual_FromDB_Schema.model_validate(item)

    async def registrar_aditivo(
        self,
        db: AsyncSession,
        contrato_id: uuid.UUID,
        item_id: uuid.UUID,
        payload: AditivoContratual_FromRequest_Schema,
    ) -> tuple[ItemContratual_FromDB_Schema, AditivoContratual_FromDB_Schema]:
        result = await db.execute(
            select(ItemContratual)
            .where(ItemContratual.id == item_id, ItemContratual.contrato_id == contrato_id)
            .with_for_update()
        )
        item = result.scalar_one_or_none()
        if item is None:
            raise ValueError("Item contratual não encontrado.")

        nova_quantidade = Decimal(item.quantidade) + payload.delta_quantidade
        if nova_quantidade < Decimal(0):
            raise ValueError(
                "A supressão do aditivo não pode resultar em quantidade contratada negativa."
            )

        acumulado_medido = Decimal(
            await db.scalar(
                select(func.coalesce(func.sum(ItemBoletimMedicao.quantidade_medida), Decimal(0)))
                .join(BoletimMedicao, ItemBoletimMedicao.boletim_id == BoletimMedicao.id)
                .where(
                    ItemBoletimMedicao.item_contratual_id == item_id,
                    BoletimMedicao.status.in_(("APROVADO", "FATURADO", "ESTORNADO")),
                )
            )
            or 0
        )
        if nova_quantidade < acumulado_medido:
            raise ValueError(
                f"A supressão do aditivo ({nova_quantidade}) não pode ser menor que a "
                f"quantidade já medida e aprovada ({acumulado_medido})."
            )

        aditivo = AditivoContratual(
            id=uuid.uuid4(),
            contrato_id=contrato_id,
            item_contratual_id=item_id,
            numero_termo=payload.numero_termo,
            delta_quantidade=payload.delta_quantidade,
            justificativa=payload.justificativa,
        )
        db.add(aditivo)

        item.quantidade = nova_quantidade
        _, valor_total = calcular_valores_item_contratual(
            nova_quantidade,
            Decimal(item.preco_unitario_sem_bdi),
            Decimal(item.bdi_percentual),
        )
        item.valor_total = valor_total

        await db.flush()
        await self._recalcular_valor_total_contrato(db, contrato_id)
        await db.refresh(item)
        await db.refresh(aditivo)
        return (
            ItemContratual_FromDB_Schema.model_validate(item),
            AditivoContratual_FromDB_Schema.model_validate(aditivo),
        )

    async def listar_aditivos_item(
        self, db: AsyncSession, contrato_id: uuid.UUID, item_id: uuid.UUID
    ) -> list[AditivoContratual_FromDB_Schema]:
        result = await db.scalars(
            select(AditivoContratual)
            .where(
                AditivoContratual.contrato_id == contrato_id,
                AditivoContratual.item_contratual_id == item_id,
            )
            .order_by(AditivoContratual.criado_em.desc())
        )
        return [AditivoContratual_FromDB_Schema.model_validate(a) for a in result.all()]

    async def listar_itens_com_saldo(
        self, db: AsyncSession, contrato_id: uuid.UUID
    ) -> list[ItemContratual_ComSaldo_Schema]:
        itens = (
            await db.scalars(
                select(ItemContratual)
                .where(
                    ItemContratual.contrato_id == contrato_id,
                    ItemContratual.ativo.is_(True),
                )
                .order_by(ItemContratual.criado_em.asc(), ItemContratual.id.asc())
            )
        ).all()
        if not itens:
            return []

        ids_itens = [item.id for item in itens]
        acumulados_linhas = (
            await db.execute(
                select(
                    ItemBoletimMedicao.item_contratual_id,
                    func.coalesce(func.sum(ItemBoletimMedicao.quantidade_medida), Decimal(0)),
                )
                .join(BoletimMedicao, ItemBoletimMedicao.boletim_id == BoletimMedicao.id)
                .where(
                    ItemBoletimMedicao.item_contratual_id.in_(ids_itens),
                    BoletimMedicao.status.in_(("APROVADO", "FATURADO", "ESTORNADO")),
                )
                .group_by(ItemBoletimMedicao.item_contratual_id)
            )
        ).all()
        acumulados = {item_id: Decimal(total or 0) for item_id, total in acumulados_linhas}

        resposta: list[ItemContratual_ComSaldo_Schema] = []
        for item in itens:
            acumulado = acumulados.get(item.id, Decimal("0.0000"))
            saldo = Decimal(item.quantidade) - acumulado
            base = ItemContratual_FromDB_Schema.model_validate(item)
            resposta.append(
                ItemContratual_ComSaldo_Schema(
                    **base.model_dump(),
                    quantidade_acumulada_anterior=acumulado,
                    saldo_disponivel=saldo,
                )
            )
        return resposta
