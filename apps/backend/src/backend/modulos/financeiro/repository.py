import uuid
from datetime import date
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.modulos.contracts.models import BoletimMedicao, Contrato, ItemBoletimMedicao
from backend.modulos.contracts.schema.medicoes_schema import StatusBoletimEnum
from backend.modulos.dominio.modelos import Empreendimento

from .models import LancamentoFinanceiro
from .schemas import (
    CategoriaDreEnum,
    DreEmpreendimento_Schema,
    EvolucaoMensalItem_Schema,
    KpisDre_Schema,
    LancamentoFinanceiro_Create_Schema,
    LancamentoFinanceiro_FromDB_Schema,
    LancamentoFinanceiro_Update_Schema,
    LinhaDre_Schema,
    RegimeFinanceiroEnum,
    StatusLancamentoEnum,
    TipoLancamentoEnum,
    TipoLinhaDreEnum,
    validar_correspondencia_tipo_categoria,
)

CENTAVOS = Decimal("0.01")
ZERO = Decimal("0.00")
STATUS_BOLETINS_REALIZADOS = (
    StatusBoletimEnum.APROVADO.value,
    StatusBoletimEnum.FATURADO.value,
)


class FinanceiroError(Exception):
    def __init__(self, status_code: int, detail: str) -> None:
        self.status_code = status_code
        self.detail = detail
        super().__init__(detail)


def _arredondar(valor: Decimal) -> Decimal:
    return valor.quantize(CENTAVOS, rounding=ROUND_HALF_UP)


def _valor_negativo_dre(valor: Decimal) -> Decimal:
    quantizado = _arredondar(valor)
    if quantizado == ZERO:
        return ZERO
    return -quantizado


def _percentual_av(valor: Decimal, receita_liquida: Decimal) -> Decimal:
    if receita_liquida == ZERO:
        return ZERO
    base = abs(receita_liquida)
    return (valor * Decimal(100) / base).quantize(CENTAVOS, rounding=ROUND_HALF_UP)


def _competencia_de_data(valor_data: date) -> str:
    return f"{valor_data.year:04d}-{valor_data.month:02d}"


class FinanceiroRepo:
    async def _exigir_empreendimento(self, db: AsyncSession, empreendimento_id: int) -> None:
        existe = await db.scalar(
            select(Empreendimento.id).where(Empreendimento.id == empreendimento_id)
        )
        if existe is None:
            raise FinanceiroError(404, "Empreendimento não encontrado.")

    async def _validar_contrato_empreendimento(
        self, db: AsyncSession, empreendimento_id: int, contrato_id: uuid.UUID | None
    ) -> None:
        if contrato_id is None:
            return
        contrato_emp_id = await db.scalar(
            select(Contrato.empreendimento_id).where(Contrato.id == contrato_id)
        )
        if contrato_emp_id is None:
            raise FinanceiroError(404, "Contrato vinculado não encontrado.")
        if contrato_emp_id != empreendimento_id:
            raise FinanceiroError(
                422, "O contrato informado não pertence a este empreendimento."
            )

    async def _buscar_lancamento(
        self, db: AsyncSession, empreendimento_id: int, lancamento_id: uuid.UUID
    ) -> LancamentoFinanceiro:
        lancamento = await db.scalar(
            select(LancamentoFinanceiro).where(
                LancamentoFinanceiro.id == lancamento_id,
                LancamentoFinanceiro.empreendimento_id == empreendimento_id,
            )
        )
        if lancamento is None:
            raise FinanceiroError(404, "Lançamento financeiro não encontrado.")
        return lancamento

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
        await self._exigir_empreendimento(db, empreendimento_id)
        stmt = select(LancamentoFinanceiro).where(
            LancamentoFinanceiro.empreendimento_id == empreendimento_id
        )
        if tipo is not None:
            stmt = stmt.where(LancamentoFinanceiro.tipo == tipo.value)
        if categoria_dre is not None:
            stmt = stmt.where(LancamentoFinanceiro.categoria_dre == categoria_dre.value)
        if status is not None:
            stmt = stmt.where(LancamentoFinanceiro.status == status.value)
        elif regime == RegimeFinanceiroEnum.CAIXA:
            stmt = stmt.where(
                LancamentoFinanceiro.status == StatusLancamentoEnum.PAGO.value,
                LancamentoFinanceiro.data_pagamento.is_not(None),
            )

        if competencia is not None and regime != RegimeFinanceiroEnum.CAIXA:
            stmt = stmt.where(LancamentoFinanceiro.competencia == competencia)

        stmt = stmt.order_by(
            LancamentoFinanceiro.competencia.desc(),
            LancamentoFinanceiro.criado_em.desc(),
        )
        registros = list((await db.scalars(stmt)).all())

        if competencia is not None and regime == RegimeFinanceiroEnum.CAIXA:
            registros = [
                reg
                for reg in registros
                if reg.data_pagamento is not None
                and _competencia_de_data(reg.data_pagamento) == competencia
            ]

        return [LancamentoFinanceiro_FromDB_Schema.model_validate(item) for item in registros]

    async def criar_lancamento(
        self,
        db: AsyncSession,
        empreendimento_id: int,
        payload: LancamentoFinanceiro_Create_Schema,
    ) -> LancamentoFinanceiro_FromDB_Schema:
        await self._exigir_empreendimento(db, empreendimento_id)
        await self._validar_contrato_empreendimento(db, empreendimento_id, payload.contrato_id)

        obj = LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento_id,
            tipo=payload.tipo.value,
            categoria_dre=payload.categoria_dre.value,
            descricao=payload.descricao.strip(),
            competencia=payload.competencia,
            data_vencimento=payload.data_vencimento,
            data_pagamento=payload.data_pagamento,
            status=payload.status.value,
            valor=_arredondar(payload.valor),
            contrato_id=payload.contrato_id,
            observacao=payload.observacao.strip() if payload.observacao else None,
        )
        db.add(obj)
        await db.flush()
        await db.refresh(obj)
        return LancamentoFinanceiro_FromDB_Schema.model_validate(obj)

    async def atualizar_lancamento(
        self,
        db: AsyncSession,
        empreendimento_id: int,
        lancamento_id: uuid.UUID,
        payload: LancamentoFinanceiro_Update_Schema,
    ) -> LancamentoFinanceiro_FromDB_Schema:
        await self._exigir_empreendimento(db, empreendimento_id)
        obj = await self._buscar_lancamento(db, empreendimento_id, lancamento_id)
        dados = payload.model_dump(exclude_unset=True)

        if "contrato_id" in dados:
            await self._validar_contrato_empreendimento(
                db, empreendimento_id, dados["contrato_id"]
            )

        novo_tipo = TipoLancamentoEnum(dados.get("tipo", obj.tipo))
        nova_categoria = CategoriaDreEnum(dados.get("categoria_dre", obj.categoria_dre))
        try:
            validar_correspondencia_tipo_categoria(novo_tipo, nova_categoria)
        except ValueError as erro:
            raise FinanceiroError(422, str(erro)) from erro

        novo_status = StatusLancamentoEnum(dados.get("status", obj.status))
        nova_data_pagamento = dados.get("data_pagamento", obj.data_pagamento)
        if novo_status == StatusLancamentoEnum.PAGO and nova_data_pagamento is None:
            raise FinanceiroError(
                422,
                "Informe a data de pagamento/recebimento para lançamentos com status PAGO.",
            )

        for campo, valor in dados.items():
            if hasattr(valor, "value"):
                setattr(obj, campo, valor.value)
            elif campo == "valor" and valor is not None:
                setattr(obj, campo, _arredondar(valor))
            elif campo in ("descricao", "observacao") and isinstance(valor, str):
                limpo = valor.strip()
                setattr(obj, campo, limpo if limpo or campo == "descricao" else None)
            else:
                setattr(obj, campo, valor)

        await db.flush()
        await db.refresh(obj)
        return LancamentoFinanceiro_FromDB_Schema.model_validate(obj)

    async def excluir_lancamento(
        self,
        db: AsyncSession,
        empreendimento_id: int,
        lancamento_id: uuid.UUID,
    ) -> None:
        await self._exigir_empreendimento(db, empreendimento_id)
        obj = await self._buscar_lancamento(db, empreendimento_id, lancamento_id)
        await db.delete(obj)
        await db.flush()

    async def _carregar_movimentos_obra(
        self,
        db: AsyncSession,
        empreendimento_id: int,
        regime: RegimeFinanceiroEnum,
        contrato_id: uuid.UUID | None = None,
    ) -> tuple[list[tuple[str, str, str, Decimal]], list[tuple[str, Decimal]]]:
        """Retorna lançamentos ativos e boletins válidos mapeados à competência do regime."""
        if contrato_id is not None:
            await self._validar_contrato_empreendimento(db, empreendimento_id, contrato_id)

        stmt_lancamentos = select(
            LancamentoFinanceiro.competencia,
            LancamentoFinanceiro.data_pagamento,
            LancamentoFinanceiro.status,
            LancamentoFinanceiro.tipo,
            LancamentoFinanceiro.categoria_dre,
            LancamentoFinanceiro.valor,
        ).where(
            LancamentoFinanceiro.empreendimento_id == empreendimento_id,
            LancamentoFinanceiro.status != StatusLancamentoEnum.CANCELADO.value,
        )
        if contrato_id is not None:
            stmt_lancamentos = stmt_lancamentos.where(
                LancamentoFinanceiro.contrato_id == contrato_id
            )
        if regime == RegimeFinanceiroEnum.CAIXA:
            stmt_lancamentos = stmt_lancamentos.where(
                LancamentoFinanceiro.status == StatusLancamentoEnum.PAGO.value,
                LancamentoFinanceiro.data_pagamento.is_not(None),
            )

        linhas_lanc = (await db.execute(stmt_lancamentos)).all()
        lancamentos_normalizados: list[tuple[str, str, str, Decimal]] = []
        for comp, data_pag, _status, tipo, cat, valor in linhas_lanc:
            mes_ref = (
                _competencia_de_data(data_pag)
                if regime == RegimeFinanceiroEnum.CAIXA and data_pag is not None
                else comp
            )
            lancamentos_normalizados.append((mes_ref, tipo, cat, Decimal(valor)))

        # Boletins estornados (origem referenciada em boletim_estornado_id) não entram.
        subquery_estornados = select(ItemBoletimMedicao.boletim_estornado_id).where(
            ItemBoletimMedicao.boletim_estornado_id.is_not(None)
        )
        stmt_boletins = (
            select(
                BoletimMedicao.competencia,
                BoletimMedicao.faturado_em,
                BoletimMedicao.valor_liquido,
            )
            .join(Contrato, BoletimMedicao.contrato_id == Contrato.id)
            .where(
                Contrato.empreendimento_id == empreendimento_id,
                BoletimMedicao.id.not_in(subquery_estornados),
            )
        )
        if contrato_id is not None:
            stmt_boletins = stmt_boletins.where(BoletimMedicao.contrato_id == contrato_id)
        if regime == RegimeFinanceiroEnum.CAIXA:
            stmt_boletins = stmt_boletins.where(
                BoletimMedicao.status == StatusBoletimEnum.FATURADO.value,
                BoletimMedicao.faturado_em.is_not(None),
            )
        else:
            stmt_boletins = stmt_boletins.where(
                BoletimMedicao.status.in_(STATUS_BOLETINS_REALIZADOS)
            )

        linhas_bm = (await db.execute(stmt_boletins)).all()
        boletins_normalizados: list[tuple[str, Decimal]] = []
        for comp, faturado_em, valor_liquido in linhas_bm:
            mes_ref = (
                _competencia_de_data(faturado_em.date())
                if regime == RegimeFinanceiroEnum.CAIXA and faturado_em is not None
                else comp
            )
            boletins_normalizados.append((mes_ref, Decimal(valor_liquido)))

        return lancamentos_normalizados, boletins_normalizados

    async def obter_evolucao_mensal(
        self,
        db: AsyncSession,
        empreendimento_id: int,
        regime: RegimeFinanceiroEnum,
        contrato_id: uuid.UUID | None = None,
    ) -> list[EvolucaoMensalItem_Schema]:
        await self._exigir_empreendimento(db, empreendimento_id)
        lancamentos, boletins = await self._carregar_movimentos_obra(
            db, empreendimento_id, regime, contrato_id=contrato_id
        )

        acumulador: dict[str, dict[str, Decimal]] = {}

        def obter_mes(mes: str) -> dict[str, Decimal]:
            if mes not in acumulador:
                acumulador[mes] = {"entradas": ZERO, "saidas": ZERO}
            return acumulador[mes]

        for mes, tipo, _cat, valor in lancamentos:
            alvo = obter_mes(mes)
            if tipo == TipoLancamentoEnum.RECEITA.value:
                alvo["entradas"] += valor
            else:
                alvo["saidas"] += valor

        for mes, valor_bm in boletins:
            alvo = obter_mes(mes)
            alvo["saidas"] += valor_bm

        saldo_acumulado = ZERO
        serie: list[EvolucaoMensalItem_Schema] = []
        for mes in sorted(acumulador.keys()):
            entradas = _arredondar(acumulador[mes]["entradas"])
            saidas = _arredondar(acumulador[mes]["saidas"])
            resultado_mes = _arredondar(entradas - saidas)
            saldo_acumulado = _arredondar(saldo_acumulado + resultado_mes)
            serie.append(
                EvolucaoMensalItem_Schema(
                    competencia=mes,
                    entradas=entradas,
                    saidas=saidas,
                    resultado_mes=resultado_mes,
                    saldo_acumulado=saldo_acumulado,
                )
            )
        return serie

    async def obter_dre(
        self,
        db: AsyncSession,
        empreendimento_id: int,
        regime: RegimeFinanceiroEnum,
        competencia: str | None = None,
        contrato_id: uuid.UUID | None = None,
    ) -> DreEmpreendimento_Schema:
        await self._exigir_empreendimento(db, empreendimento_id)
        lancamentos, boletins = await self._carregar_movimentos_obra(
            db, empreendimento_id, regime, contrato_id=contrato_id
        )

        totais: dict[str, Decimal] = {
            CategoriaDreEnum.RECEITA_BRUTA.value: ZERO,
            CategoriaDreEnum.DEDUCAO_IMPOSTO.value: ZERO,
            CategoriaDreEnum.CUSTO_DIRETO_MATERIAL.value: ZERO,
            CategoriaDreEnum.CUSTO_DIRETO_MAO_OBRA.value: ZERO,
            CategoriaDreEnum.CUSTO_DIRETO_OUTROS.value: ZERO,
            CategoriaDreEnum.DESPESA_ADMINISTRATIVA.value: ZERO,
        }
        for mes, _tipo, categoria, valor in lancamentos:
            if competencia is not None and mes != competencia:
                continue
            totais[categoria] = totais.get(categoria, ZERO) + valor

        custo_empreitadas = ZERO
        for mes, valor_bm in boletins:
            if competencia is not None and mes != competencia:
                continue
            custo_empreitadas += valor_bm

        receita_bruta = _arredondar(totais[CategoriaDreEnum.RECEITA_BRUTA.value])
        deducoes = _arredondar(totais[CategoriaDreEnum.DEDUCAO_IMPOSTO.value])
        receita_liquida = _arredondar(receita_bruta - deducoes)

        empreitadas = _arredondar(custo_empreitadas)
        materiais = _arredondar(totais[CategoriaDreEnum.CUSTO_DIRETO_MATERIAL.value])
        mao_obra = _arredondar(totais[CategoriaDreEnum.CUSTO_DIRETO_MAO_OBRA.value])
        outros_custos = _arredondar(totais[CategoriaDreEnum.CUSTO_DIRETO_OUTROS.value])
        custos_diretos_total = _arredondar(empreitadas + materiais + mao_obra + outros_custos)

        margem_bruta = _arredondar(receita_liquida - custos_diretos_total)
        despesas_admin = _arredondar(totais[CategoriaDreEnum.DESPESA_ADMINISTRATIVA.value])
        resultado_liquido = _arredondar(margem_bruta - despesas_admin)

        custo_total_kpi = _arredondar(custos_diretos_total + despesas_admin)
        margem_liquida_pct = (
            _percentual_av(resultado_liquido, receita_liquida)
            if receita_liquida > ZERO
            else ZERO
        )

        linhas_definicao: list[tuple[str, str, Decimal, TipoLinhaDreEnum, int, bool]] = [
            ("1", "(+) Receita Bruta Operacional", receita_bruta, TipoLinhaDreEnum.RECEITA, 0, False),
            (
                "2",
                "(-) Deduções e Impostos",
                _valor_negativo_dre(deducoes),
                TipoLinhaDreEnum.DEDUCAO,
                0,
                False,
            ),
            ("3", "(=) Receita Líquida", receita_liquida, TipoLinhaDreEnum.SUBTOTAL, 0, False),
            (
                "4",
                "(-) Custos Diretos da Obra",
                _valor_negativo_dre(custos_diretos_total),
                TipoLinhaDreEnum.SUBTOTAL,
                0,
                False,
            ),
            (
                "4.1",
                "(-) Empreitadas e Contratos Medidos",
                _valor_negativo_dre(empreitadas),
                TipoLinhaDreEnum.CUSTO,
                1,
                True,
            ),
            (
                "4.2",
                "(-) Materiais e Insumos",
                _valor_negativo_dre(materiais),
                TipoLinhaDreEnum.CUSTO,
                1,
                False,
            ),
            (
                "4.3",
                "(-) Mão de Obra Própria",
                _valor_negativo_dre(mao_obra),
                TipoLinhaDreEnum.CUSTO,
                1,
                False,
            ),
            (
                "4.4",
                "(-) Equipamentos e Outros Custos Diretos",
                _valor_negativo_dre(outros_custos),
                TipoLinhaDreEnum.CUSTO,
                1,
                False,
            ),
            (
                "5",
                "(=) Margem Bruta / Lucro Bruto da Obra",
                margem_bruta,
                TipoLinhaDreEnum.SUBTOTAL,
                0,
                False,
            ),
            (
                "6",
                "(-) Despesas Administrativas e Indiretas",
                _valor_negativo_dre(despesas_admin),
                TipoLinhaDreEnum.DESPESA,
                0,
                False,
            ),
            (
                "7",
                "(=) Resultado Líquido da Obra",
                resultado_liquido,
                TipoLinhaDreEnum.RESULTADO,
                0,
                False,
            ),
        ]

        linhas = [
            LinhaDre_Schema(
                codigo=codigo,
                nome=nome,
                valor=valor,
                percentual_av=_percentual_av(valor, receita_liquida),
                tipo_linha=tipo_linha,
                nivel=nivel,
                origem_automatica=origem_automatica,
            )
            for codigo, nome, valor, tipo_linha, nivel, origem_automatica in linhas_definicao
        ]

        return DreEmpreendimento_Schema(
            empreendimento_id=empreendimento_id,
            regime=regime,
            competencia_selecionada=competencia,
            kpis=KpisDre_Schema(
                receita_liquida=receita_liquida,
                custo_total=custo_total_kpi,
                resultado_liquido=resultado_liquido,
                margem_liquida_percentual=margem_liquida_pct,
            ),
            linhas=linhas,
        )
