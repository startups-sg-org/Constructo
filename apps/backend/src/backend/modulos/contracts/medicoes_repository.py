import uuid
from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from .models import (
    BoletimMedicao,
    Contrato,
    ItemBoletimMedicao,
    ItemContratual,
)
from .schema.medicoes_schema import (
    BoletimMedicao_Create_Schema,
    BoletimMedicao_Detalhe_Schema,
    BoletimMedicao_Faturar_Schema,
    BoletimMedicao_FromDB_Schema,
    BoletimMedicao_ItensUpdate_Schema,
    ItemBoletimMedicao_Detalhe_Schema,
    StatusBoletimEnum,
)

CENTAVOS = Decimal("0.01")
QUANTIDADE_ZERO = Decimal("0.0000")
STATUS_ATIVOS_ABERTOS = (StatusBoletimEnum.RASCUNHO.value, StatusBoletimEnum.EM_ANALISE.value)
STATUS_CONTABILIZADOS = (
    StatusBoletimEnum.APROVADO.value,
    StatusBoletimEnum.FATURADO.value,
    StatusBoletimEnum.ESTORNADO.value,
)


class MedicaoError(Exception):
    def __init__(self, status_code: int, detail: str) -> None:
        self.status_code = status_code
        self.detail = detail
        super().__init__(detail)


def calcular_totais_boletim(
    itens: list[ItemBoletimMedicao],
    percentual_retencao: Decimal,
    percentual_reajuste: Decimal = Decimal("0.00"),
) -> tuple[Decimal, Decimal, Decimal, Decimal, Decimal]:
    """Calcula bruto, glosa, reajuste, retenção e líquido a partir dos itens arredondados."""
    valor_bruto = sum(
        (Decimal(item.valor_bruto_item) for item in itens), Decimal("0.00")
    ).quantize(CENTAVOS, rounding=ROUND_HALF_UP)
    valor_glosa = sum(
        (Decimal(item.valor_glosa_item) for item in itens), Decimal("0.00")
    ).quantize(CENTAVOS, rounding=ROUND_HALF_UP)
    base = (valor_bruto - valor_glosa).quantize(CENTAVOS, rounding=ROUND_HALF_UP)
    valor_reajuste = (base * percentual_reajuste / Decimal(100)).quantize(
        CENTAVOS, rounding=ROUND_HALF_UP
    )
    valor_retencao = (base * percentual_retencao / Decimal(100)).quantize(
        CENTAVOS, rounding=ROUND_HALF_UP
    )
    valor_liquido = (base + valor_reajuste - valor_retencao).quantize(
        CENTAVOS, rounding=ROUND_HALF_UP
    )
    return valor_bruto, valor_glosa, valor_reajuste, valor_retencao, valor_liquido


def calcular_percentual_fisico(
    acumulado: Decimal, contratado: Decimal
) -> Decimal:
    """Retorna percentual físico acumulado com guarda contra divisão por zero."""
    if contratado <= Decimal(0):
        return Decimal("0.00")
    return (acumulado * Decimal(100) / contratado).quantize(
        CENTAVOS, rounding=ROUND_HALF_UP
    )


class MedicoesRepo:
    async def _buscar_boletim_modelo(
        self,
        db: AsyncSession,
        contrato_id: uuid.UUID,
        boletim_id: uuid.UUID,
        *,
        for_update: bool = False,
    ) -> BoletimMedicao:
        stmt = (
            select(BoletimMedicao)
            .options(selectinload(BoletimMedicao.itens))
            .where(
                BoletimMedicao.id == boletim_id,
                BoletimMedicao.contrato_id == contrato_id,
            )
        )
        if for_update:
            stmt = stmt.with_for_update()
        boletim = (await db.execute(stmt)).scalar_one_or_none()
        if boletim is None:
            raise MedicaoError(404, "Boletim de medição não encontrado.")
        return boletim

    async def _quantidade_acumulada_item(
        self,
        db: AsyncSession,
        item_contratual_id: uuid.UUID,
        *,
        ate_numero_sequencial: int | None = None,
    ) -> Decimal:
        stmt = (
            select(
                func.coalesce(
                    func.sum(ItemBoletimMedicao.quantidade_medida), QUANTIDADE_ZERO
                )
            )
            .join(BoletimMedicao, ItemBoletimMedicao.boletim_id == BoletimMedicao.id)
            .where(
                ItemBoletimMedicao.item_contratual_id == item_contratual_id,
                BoletimMedicao.status.in_(STATUS_CONTABILIZADOS),
            )
        )
        if ate_numero_sequencial is not None:
            stmt = stmt.where(BoletimMedicao.numero_sequencial < ate_numero_sequencial)
        total = await db.scalar(stmt)
        return Decimal(total or 0)

    async def criar_boletim(
        self,
        db: AsyncSession,
        contrato_id: uuid.UUID,
        payload: BoletimMedicao_Create_Schema,
    ) -> BoletimMedicao_FromDB_Schema:
        contrato = await db.scalar(
            select(Contrato).where(Contrato.id == contrato_id).with_for_update()
        )
        if contrato is None:
            raise MedicaoError(404, "Contrato não encontrado.")
        if contrato.status != "ativo":
            raise MedicaoError(403, "Só é permitido abrir medições para contratos ATIVOS.")

        bm_aberto = await db.scalar(
            select(BoletimMedicao.id).where(
                BoletimMedicao.contrato_id == contrato_id,
                BoletimMedicao.status.in_(STATUS_ATIVOS_ABERTOS),
            )
        )
        if bm_aberto is not None:
            raise MedicaoError(
                409,
                "Existe um boletim de medição anterior em rascunho ou em análise. "
                "Aprove ou finalize o boletim pendente antes de abrir um novo.",
            )

        ultimo_num = await db.scalar(
            select(func.coalesce(func.max(BoletimMedicao.numero_sequencial), 0)).where(
                BoletimMedicao.contrato_id == contrato_id
            )
        )
        boletim = BoletimMedicao(
            id=uuid.uuid4(),
            contrato_id=contrato_id,
            numero_sequencial=(ultimo_num or 0) + 1,
            competencia=payload.competencia,
            status=StatusBoletimEnum.RASCUNHO.value,
            percentual_retencao=payload.percentual_retencao.quantize(
                CENTAVOS, rounding=ROUND_HALF_UP
            ),
            percentual_reajuste=payload.percentual_reajuste.quantize(
                CENTAVOS, rounding=ROUND_HALF_UP
            ),
        )
        db.add(boletim)
        await db.flush()
        boletim_carregado = await self._buscar_boletim_modelo(db, contrato_id, boletim.id)
        return BoletimMedicao_FromDB_Schema.model_validate(boletim_carregado)

    async def registrar_itens(
        self,
        db: AsyncSession,
        contrato_id: uuid.UUID,
        boletim_id: uuid.UUID,
        payload: BoletimMedicao_ItensUpdate_Schema,
    ) -> BoletimMedicao_FromDB_Schema:
        boletim = await self._buscar_boletim_modelo(
            db, contrato_id, boletim_id, for_update=True
        )
        if boletim.status != StatusBoletimEnum.RASCUNHO.value:
            raise MedicaoError(
                403,
                "Somente boletins em status RASCUNHO podem ter itens alterados.",
            )

        ids_vistos: set[uuid.UUID] = set()
        for entrada in payload.itens:
            if entrada.item_contratual_id in ids_vistos:
                raise MedicaoError(
                    422,
                    "Não é permitido repetir o mesmo item contratual no mesmo boletim.",
                )
            ids_vistos.add(entrada.item_contratual_id)

        novos_itens: list[ItemBoletimMedicao] = []
        for entrada in payload.itens:
            item_contrato = await db.scalar(
                select(ItemContratual)
                .where(
                    ItemContratual.id == entrada.item_contratual_id,
                    ItemContratual.contrato_id == contrato_id,
                )
                .with_for_update()
            )
            if item_contrato is None:
                raise MedicaoError(
                    404,
                    f"Item contratual {entrada.item_contratual_id} não pertence ao contrato.",
                )
            if not item_contrato.ativo:
                raise MedicaoError(
                    422,
                    f"Item contratual '{item_contrato.descricao}' está inativo.",
                )

            acumulado_anterior = await self._quantidade_acumulada_item(
                db, item_contrato.id, ate_numero_sequencial=boletim.numero_sequencial
            )
            quantidade_contratada = Decimal(item_contrato.quantidade)
            saldo_disponivel = quantidade_contratada - acumulado_anterior
            if entrada.quantidade_medida > saldo_disponivel:
                raise MedicaoError(
                    422,
                    f"Quantidade medida ({entrada.quantidade_medida}) para '{item_contrato.descricao}' "
                    f"excede o saldo contratual disponível ({saldo_disponivel}).",
                )

            valor_unitario_snap = Decimal(item_contrato.valor_unitario).quantize(
                CENTAVOS, rounding=ROUND_HALF_UP
            )
            bdi_snap = Decimal(item_contrato.bdi_percentual).quantize(
                CENTAVOS, rounding=ROUND_HALF_UP
            )
            valor_bruto_item = (
                entrada.quantidade_medida * valor_unitario_snap
            ).quantize(CENTAVOS, rounding=ROUND_HALF_UP)
            valor_glosa_item = entrada.valor_glosa_item.quantize(
                CENTAVOS, rounding=ROUND_HALF_UP
            )
            if valor_glosa_item > valor_bruto_item:
                raise MedicaoError(
                    422,
                    f"Glosa ({valor_glosa_item}) não pode superar o valor bruto do item ({valor_bruto_item}).",
                )

            novos_itens.append(
                ItemBoletimMedicao(
                    id=uuid.uuid4(),
                    boletim_id=boletim.id,
                    item_contratual_id=item_contrato.id,
                    quantidade_medida=entrada.quantidade_medida,
                    valor_unitario_snapshot=valor_unitario_snap,
                    bdi_snapshot=bdi_snap,
                    valor_bruto_item=valor_bruto_item,
                    valor_glosa_item=valor_glosa_item,
                )
            )

        boletim.itens.clear()
        await db.flush()
        boletim.itens.extend(novos_itens)
        bruto, glosa, reajuste, retencao, liquido = calcular_totais_boletim(
            novos_itens,
            Decimal(boletim.percentual_retencao),
            Decimal(boletim.percentual_reajuste),
        )
        boletim.valor_bruto = bruto
        boletim.valor_glosa = glosa
        boletim.valor_reajuste = reajuste
        boletim.valor_retencao = retencao
        boletim.valor_liquido = liquido
        await db.flush()

        atualizado = await self._buscar_boletim_modelo(db, contrato_id, boletim.id)
        return BoletimMedicao_FromDB_Schema.model_validate(atualizado)

    async def enviar_analise(
        self, db: AsyncSession, contrato_id: uuid.UUID, boletim_id: uuid.UUID
    ) -> BoletimMedicao_FromDB_Schema:
        boletim = await self._buscar_boletim_modelo(
            db, contrato_id, boletim_id, for_update=True
        )
        if boletim.status != StatusBoletimEnum.RASCUNHO.value:
            raise MedicaoError(
                403, "Somente boletins em RASCUNHO podem ser enviados para análise."
            )
        if not boletim.itens:
            raise MedicaoError(
                422, "O boletim precisa ter ao menos um item medido antes de ir para análise."
            )
        boletim.status = StatusBoletimEnum.EM_ANALISE.value
        await db.flush()
        return BoletimMedicao_FromDB_Schema.model_validate(
            await self._buscar_boletim_modelo(db, contrato_id, boletim.id)
        )

    async def aprovar_boletim(
        self, db: AsyncSession, contrato_id: uuid.UUID, boletim_id: uuid.UUID
    ) -> BoletimMedicao_FromDB_Schema:
        boletim = await self._buscar_boletim_modelo(
            db, contrato_id, boletim_id, for_update=True
        )
        if boletim.status != StatusBoletimEnum.EM_ANALISE.value:
            raise MedicaoError(
                403, "Somente boletins EM_ANALISE podem ser aprovados."
            )

        for item_bm in boletim.itens:
            item_contrato = await db.scalar(
                select(ItemContratual)
                .where(ItemContratual.id == item_bm.item_contratual_id)
                .with_for_update()
            )
            assert item_contrato is not None
            acumulado_anterior = await self._quantidade_acumulada_item(
                db, item_contrato.id, ate_numero_sequencial=boletim.numero_sequencial
            )
            if acumulado_anterior + Decimal(item_bm.quantidade_medida) > Decimal(
                item_contrato.quantidade
            ):
                raise MedicaoError(
                    422,
                    f"Saldo contratual insuficiente para aprovar '{item_contrato.descricao}'.",
                )

        boletim.status = StatusBoletimEnum.APROVADO.value
        boletim.aprovado_em = datetime.now(UTC)
        await db.flush()
        return BoletimMedicao_FromDB_Schema.model_validate(
            await self._buscar_boletim_modelo(db, contrato_id, boletim.id)
        )

    async def faturar_boletim(
        self,
        db: AsyncSession,
        contrato_id: uuid.UUID,
        boletim_id: uuid.UUID,
        payload: BoletimMedicao_Faturar_Schema,
    ) -> BoletimMedicao_FromDB_Schema:
        boletim = await self._buscar_boletim_modelo(
            db, contrato_id, boletim_id, for_update=True
        )
        if boletim.status != StatusBoletimEnum.APROVADO.value:
            raise MedicaoError(
                403, "Somente boletins APROVADO podem ser faturados."
            )
        boletim.status = StatusBoletimEnum.FATURADO.value
        boletim.numero_nota_fiscal = payload.numero_nota_fiscal.strip()
        boletim.faturado_em = datetime.now(UTC)
        await db.flush()
        return BoletimMedicao_FromDB_Schema.model_validate(
            await self._buscar_boletim_modelo(db, contrato_id, boletim.id)
        )

    async def estornar_boletim(
        self, db: AsyncSession, contrato_id: uuid.UUID, boletim_id: uuid.UUID
    ) -> BoletimMedicao_FromDB_Schema:
        original = await self._buscar_boletim_modelo(
            db, contrato_id, boletim_id, for_update=True
        )
        if original.status not in (
            StatusBoletimEnum.APROVADO.value,
            StatusBoletimEnum.FATURADO.value,
        ):
            raise MedicaoError(
                403, "Somente boletins APROVADO ou FATURADO podem ser estornados."
            )

        ja_estornado = await db.scalar(
            select(ItemBoletimMedicao.id).where(
                ItemBoletimMedicao.boletim_estornado_id == original.id
            )
        )
        if ja_estornado is not None:
            raise MedicaoError(409, "Este boletim de medição já foi estornado.")

        bm_aberto = await db.scalar(
            select(BoletimMedicao.id).where(
                BoletimMedicao.contrato_id == contrato_id,
                BoletimMedicao.status.in_(STATUS_ATIVOS_ABERTOS),
            )
        )
        if bm_aberto is not None:
            raise MedicaoError(
                409,
                "Finalize ou aprove o boletim em aberto antes de registrar um estorno.",
            )

        ultimo_num = await db.scalar(
            select(func.coalesce(func.max(BoletimMedicao.numero_sequencial), 0)).where(
                BoletimMedicao.contrato_id == contrato_id
            )
        )
        estorno = BoletimMedicao(
            id=uuid.uuid4(),
            contrato_id=contrato_id,
            numero_sequencial=(ultimo_num or 0) + 1,
            competencia=original.competencia,
            status=StatusBoletimEnum.ESTORNADO.value,
            percentual_retencao=original.percentual_retencao,
            percentual_reajuste=original.percentual_reajuste,
            valor_bruto=-Decimal(original.valor_bruto),
            valor_glosa=-Decimal(original.valor_glosa),
            valor_reajuste=-Decimal(original.valor_reajuste),
            valor_retencao=-Decimal(original.valor_retencao),
            valor_liquido=-Decimal(original.valor_liquido),
            numero_nota_fiscal=original.numero_nota_fiscal,
            aprovado_em=datetime.now(UTC),
        )
        db.add(estorno)
        await db.flush()

        for item_orig in original.itens:
            acumulado = await self._quantidade_acumulada_item(
                db, item_orig.item_contratual_id
            )
            if acumulado - Decimal(item_orig.quantidade_medida) < Decimal(0):
                raise MedicaoError(
                    422,
                    "O estorno resultaria em quantidade acumulada negativa.",
                )
            db.add(
                ItemBoletimMedicao(
                    id=uuid.uuid4(),
                    boletim_id=estorno.id,
                    item_contratual_id=item_orig.item_contratual_id,
                    quantidade_medida=-Decimal(item_orig.quantidade_medida),
                    valor_unitario_snapshot=item_orig.valor_unitario_snapshot,
                    bdi_snapshot=item_orig.bdi_snapshot,
                    valor_bruto_item=-Decimal(item_orig.valor_bruto_item),
                    valor_glosa_item=-Decimal(item_orig.valor_glosa_item),
                    boletim_estornado_id=original.id,
                )
            )

        await db.flush()
        return BoletimMedicao_FromDB_Schema.model_validate(
            await self._buscar_boletim_modelo(db, contrato_id, estorno.id)
        )

    async def listar_boletins(
        self, db: AsyncSession, contrato_id: uuid.UUID
    ) -> list[BoletimMedicao_FromDB_Schema]:
        stmt = (
            select(BoletimMedicao)
            .options(selectinload(BoletimMedicao.itens))
            .where(BoletimMedicao.contrato_id == contrato_id)
            .order_by(BoletimMedicao.numero_sequencial.asc())
        )
        boletins = (await db.scalars(stmt)).all()
        return [BoletimMedicao_FromDB_Schema.model_validate(b) for b in boletins]

    async def obter_detalhe_boletim(
        self, db: AsyncSession, contrato_id: uuid.UUID, boletim_id: uuid.UUID
    ) -> BoletimMedicao_Detalhe_Schema:
        boletim = await self._buscar_boletim_modelo(db, contrato_id, boletim_id)
        itens_detalhe: list[ItemBoletimMedicao_Detalhe_Schema] = []
        for item_bm in boletim.itens:
            item_contrato = await db.scalar(
                select(ItemContratual).where(
                    ItemContratual.id == item_bm.item_contratual_id
                )
            )
            assert item_contrato is not None
            acumulado_anterior = await self._quantidade_acumulada_item(
                db, item_contrato.id, ate_numero_sequencial=boletim.numero_sequencial
            )
            qtd_contratada = Decimal(item_contrato.quantidade)
            qtd_atual = Decimal(item_bm.quantidade_medida)
            acumulado_atual = acumulado_anterior + qtd_atual
            saldo_restante = qtd_contratada - acumulado_atual
            percentual = calcular_percentual_fisico(acumulado_atual, qtd_contratada)
            itens_detalhe.append(
                ItemBoletimMedicao_Detalhe_Schema(
                    id=item_bm.id,
                    boletim_id=item_bm.boletim_id,
                    item_contratual_id=item_bm.item_contratual_id,
                    quantidade_medida=qtd_atual,
                    valor_unitario_snapshot=Decimal(item_bm.valor_unitario_snapshot),
                    bdi_snapshot=Decimal(item_bm.bdi_snapshot),
                    valor_bruto_item=Decimal(item_bm.valor_bruto_item),
                    valor_glosa_item=Decimal(item_bm.valor_glosa_item),
                    boletim_estornado_id=item_bm.boletim_estornado_id,
                    descricao_item=item_contrato.descricao,
                    unidade=item_contrato.unidade,
                    quantidade_contratada=qtd_contratada,
                    quantidade_acumulada_anterior=acumulado_anterior,
                    quantidade_acumulada_atual=acumulado_atual,
                    saldo_restante=saldo_restante,
                    percentual_fisico_acumulado=percentual,
                )
            )

        return BoletimMedicao_Detalhe_Schema(
            id=boletim.id,
            contrato_id=boletim.contrato_id,
            numero_sequencial=boletim.numero_sequencial,
            competencia=boletim.competencia,
            status=StatusBoletimEnum(boletim.status),
            percentual_retencao=Decimal(boletim.percentual_retencao),
            percentual_reajuste=Decimal(boletim.percentual_reajuste),
            valor_bruto=Decimal(boletim.valor_bruto),
            valor_glosa=Decimal(boletim.valor_glosa),
            valor_reajuste=Decimal(boletim.valor_reajuste),
            valor_retencao=Decimal(boletim.valor_retencao),
            valor_liquido=Decimal(boletim.valor_liquido),
            numero_nota_fiscal=boletim.numero_nota_fiscal,
            aprovado_em=boletim.aprovado_em,
            faturado_em=boletim.faturado_em,
            criado_em=boletim.criado_em,
            atualizado_em=boletim.atualizado_em,
            itens=itens_detalhe,
        )
