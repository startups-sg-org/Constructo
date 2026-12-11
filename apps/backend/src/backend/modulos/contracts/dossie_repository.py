import calendar
import re
import uuid
from datetime import UTC, date, datetime
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from backend.modulos.dominio.modelos import (
    Empreendimento,
    Etapa,
    Evidencia,
    HistoricoProgressoMarco,
    LocalObra,
    Marco,
    ProgressoMarco,
    Taxonomia,
)
from backend.modulos.dominio.regras import TipoLocal
from backend.modulos.evidencias.modulos import ItemProtocolo, ProtocoloEvidencia
from backend.modulos.financeiro.models import LancamentoFinanceiro
from backend.modulos.usuarios.modelos import Usuario

from .medicoes_repository import (
    CENTAVOS,
    STATUS_CONTABILIZADOS,
    MedicaoError,
    MedicoesRepo,
    calcular_percentual_fisico,
)
from .models import (
    AditivoContratual,
    BoletimMedicao,
    Contrato,
    ItemBoletimMedicao,
    ItemContratual,
)
from .schema.medicoes_schema import (
    AditivoDossie_Schema,
    AnaliseAuditoriaDossie_Schema,
    BoletimMedicao_Dossie_Schema,
    BoletimMedicao_FromDB_Schema,
    BoletimSerieItem_Schema,
    ContratoDossie_Schema,
    EmpreendimentoDossie_Schema,
    EmpresaDossie_Schema,
    EventoTimelineDossie_Schema,
    EvidenciaDossie_Schema,
    ItemBoletimDossie_Schema,
    ItemProtocoloDossie_Schema,
    LancamentoDossie_Schema,
    MacroetapaLastroDossie_Schema,
    MarcoProgressoDossie_Schema,
    ProtocoloConformidadeDossie_Schema,
    StatusBoletimEnum,
    VerificacaoAuditoria_Schema,
)


def _formatar_brl(valor: Decimal) -> str:
    v = valor.quantize(CENTAVOS, rounding=ROUND_HALF_UP)
    sinal = "-" if v < 0 else ""
    v_abs = abs(v)
    inteiro, _, frac = f"{v_abs:.2f}".partition(".")
    grupos: list[str] = []
    while len(inteiro) > 3:
        grupos.insert(0, inteiro[-3:])
        inteiro = inteiro[:-3]
    grupos.insert(0, inteiro)
    return f"{sinal}R$ {'.'.join(grupos)},{frac}"


def _normalizar_data(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def _limites_competencia(competencia: str) -> tuple[date, date]:
    ano_str, _, mes_str = competencia.partition("-")
    ano = int(ano_str)
    mes = int(mes_str)
    ultimo_dia = calendar.monthrange(ano, mes)[1]
    return date(ano, mes, 1), date(ano, mes, ultimo_dia)


def _cnpj_valido_estrutural(cnpj: str | None) -> bool:
    digitos = re.sub(r"\D", "", cnpj or "")
    return len(digitos) == 14 and len(set(digitos)) > 1


def _formatar_cnpj(cnpj: str | None) -> str:
    digitos = re.sub(r"\D", "", cnpj or "")
    if len(digitos) != 14:
        return cnpj or "Não informado"
    return f"{digitos[:2]}.{digitos[2:5]}.{digitos[5:8]}/{digitos[8:12]}-{digitos[12:]}"


class DossieMedicaoRepo:
    def __init__(self) -> None:
        self.medicoes_repo = MedicoesRepo()

    async def montar_dossie(
        self, db: AsyncSession, contrato_id: uuid.UUID, boletim_id: uuid.UUID
    ) -> BoletimMedicao_Dossie_Schema:
        boletim = await self.medicoes_repo._buscar_boletim_modelo(db, contrato_id, boletim_id)
        contrato = await db.scalar(
            select(Contrato)
            .options(selectinload(Contrato.contratante), selectinload(Contrato.contratado))
            .where(Contrato.id == contrato_id)
        )
        if contrato is None:
            raise MedicaoError(404, "Contrato não encontrado.")

        empreendimento = await db.get(Empreendimento, contrato.empreendimento_id)
        if empreendimento is None:
            raise MedicaoError(404, "Empreendimento não encontrado.")

        itens_contrato = list(
            (
                await db.scalars(
                    select(ItemContratual)
                    .where(ItemContratual.contrato_id == contrato_id)
                    .order_by(ItemContratual.criado_em.asc())
                )
            ).all()
        )
        mapa_item_contrato = {item.id: item for item in itens_contrato}

        etapas_ids = {item.etapa_id for item in itens_contrato if item.etapa_id is not None}
        mapa_etapas: dict[int, Etapa] = {}
        if etapas_ids:
            etapas_rows = (
                await db.scalars(select(Etapa).where(Etapa.id.in_(etapas_ids)))
            ).all()
            mapa_etapas = {etapa.id: etapa for etapa in etapas_rows}

        # Itens do boletim com memória completa
        itens_dossie: list[ItemBoletimDossie_Schema] = []
        etapas_medidas_ids: set[int] = set()
        saldo_respeitado = True

        for item_bm in boletim.itens:
            item_contrato = mapa_item_contrato.get(item_bm.item_contratual_id)
            if item_contrato is None:
                continue
            acumulado_anterior = await self.medicoes_repo._quantidade_acumulada_item(
                db, item_contrato.id, ate_numero_sequencial=boletim.numero_sequencial
            )
            qtd_contratada = Decimal(item_contrato.quantidade)
            qtd_atual = Decimal(item_bm.quantidade_medida)
            acumulado_atual = acumulado_anterior + qtd_atual
            saldo_restante = qtd_contratada - acumulado_atual
            if saldo_restante < Decimal(0):
                saldo_respeitado = False

            pct_fisico = calcular_percentual_fisico(acumulado_atual, qtd_contratada)
            etapa = (
                mapa_etapas.get(item_contrato.etapa_id)
                if item_contrato.etapa_id is not None
                else None
            )
            if etapa is not None:
                etapas_medidas_ids.add(etapa.id)

            valor_bruto_item = Decimal(item_bm.valor_bruto_item)
            valor_glosa_item = Decimal(item_bm.valor_glosa_item)
            valor_liquido_item = (valor_bruto_item - valor_glosa_item).quantize(
                CENTAVOS, rounding=ROUND_HALF_UP
            )
            saldo_restante_valor = (
                saldo_restante * Decimal(item_bm.valor_unitario_snapshot)
            ).quantize(CENTAVOS, rounding=ROUND_HALF_UP)

            itens_dossie.append(
                ItemBoletimDossie_Schema(
                    id=item_bm.id,
                    boletim_id=item_bm.boletim_id,
                    item_contratual_id=item_bm.item_contratual_id,
                    quantidade_medida=qtd_atual,
                    valor_unitario_snapshot=Decimal(item_bm.valor_unitario_snapshot),
                    bdi_snapshot=Decimal(item_bm.bdi_snapshot),
                    valor_bruto_item=valor_bruto_item,
                    valor_glosa_item=valor_glosa_item,
                    boletim_estornado_id=item_bm.boletim_estornado_id,
                    descricao_item=item_contrato.descricao,
                    unidade=item_contrato.unidade,
                    quantidade_contratada=qtd_contratada,
                    quantidade_acumulada_anterior=acumulado_anterior,
                    quantidade_acumulada_atual=acumulado_atual,
                    saldo_restante=saldo_restante,
                    percentual_fisico_acumulado=pct_fisico,
                    etapa_id=etapa.id if etapa else None,
                    etapa_nome=etapa.nome if etapa else None,
                    preco_unitario_sem_bdi=Decimal(item_contrato.preco_unitario_sem_bdi),
                    valor_liquido_item=valor_liquido_item,
                    saldo_restante_valor=saldo_restante_valor,
                )
            )

        # Série histórica dos boletins do contrato
        todos_bms = list(
            (
                await db.scalars(
                    select(BoletimMedicao)
                    .where(BoletimMedicao.contrato_id == contrato_id)
                    .order_by(BoletimMedicao.numero_sequencial.asc())
                )
            ).all()
        )
        serie_boletins = [
            BoletimSerieItem_Schema(
                id=bm.id,
                numero_sequencial=bm.numero_sequencial,
                competencia=bm.competencia,
                status=StatusBoletimEnum(bm.status),
                valor_bruto=Decimal(bm.valor_bruto),
                valor_glosa=Decimal(bm.valor_glosa),
                valor_reajuste=Decimal(bm.valor_reajuste),
                valor_retencao=Decimal(bm.valor_retencao),
                valor_liquido=Decimal(bm.valor_liquido),
                numero_nota_fiscal=bm.numero_nota_fiscal,
                aprovado_em=bm.aprovado_em,
                faturado_em=bm.faturado_em,
            )
            for bm in todos_bms
        ]

        # Acumulado anterior e consolidado de retenções, reajustes e glosas até este BM
        bms_ate_este = [
            bm
            for bm in todos_bms
            if bm.id == boletim.id
            or (
                bm.numero_sequencial < boletim.numero_sequencial
                and bm.status in STATUS_CONTABILIZADOS
            )
        ]
        retencao_acumulada = sum(
            (Decimal(bm.valor_retencao) for bm in bms_ate_este), Decimal("0.00")
        ).quantize(CENTAVOS, rounding=ROUND_HALF_UP)
        reajuste_acumulado = sum(
            (Decimal(bm.valor_reajuste) for bm in bms_ate_este), Decimal("0.00")
        ).quantize(CENTAVOS, rounding=ROUND_HALF_UP)
        glosa_acumulada = sum(
            (Decimal(bm.valor_glosa) for bm in bms_ate_este), Decimal("0.00")
        ).quantize(CENTAVOS, rounding=ROUND_HALF_UP)

        valor_medido_anterior = sum(
            (
                Decimal(bm.valor_bruto) - Decimal(bm.valor_glosa)
                for bm in todos_bms
                if bm.numero_sequencial < boletim.numero_sequencial
                and bm.status in STATUS_CONTABILIZADOS
            ),
            Decimal("0.00"),
        ).quantize(CENTAVOS, rounding=ROUND_HALF_UP)

        valor_medido_atual = (
            Decimal(boletim.valor_bruto) - Decimal(boletim.valor_glosa)
        ).quantize(CENTAVOS, rounding=ROUND_HALF_UP)
        valor_medido_acumulado = (valor_medido_anterior + valor_medido_atual).quantize(
            CENTAVOS, rounding=ROUND_HALF_UP
        )
        valor_total_contrato = Decimal(contrato.valor_total).quantize(
            CENTAVOS, rounding=ROUND_HALF_UP
        )
        saldo_contratual = (valor_total_contrato - valor_medido_acumulado).quantize(
            CENTAVOS, rounding=ROUND_HALF_UP
        )
        percentual_executado = calcular_percentual_fisico(
            valor_medido_acumulado, valor_total_contrato
        )

        # Aditivos contratuais com impacto financeiro individual e consolidado
        aditivos_rows = list(
            (
                await db.scalars(
                    select(AditivoContratual)
                    .where(AditivoContratual.contrato_id == contrato_id)
                    .order_by(AditivoContratual.criado_em.desc())
                )
            ).all()
        )
        aditivos_dossie: list[AditivoDossie_Schema] = []
        valor_aditivos = Decimal("0.00")
        for a in aditivos_rows:
            item_ref = mapa_item_contrato.get(a.item_contratual_id)
            unit_bdi = (
                Decimal(item_ref.valor_unitario).quantize(CENTAVOS, rounding=ROUND_HALF_UP)
                if item_ref is not None
                else Decimal("0.00")
            )
            delta_qtd = Decimal(a.delta_quantidade)
            impacto = (delta_qtd * unit_bdi).quantize(CENTAVOS, rounding=ROUND_HALF_UP)
            valor_aditivos += impacto
            aditivos_dossie.append(
                AditivoDossie_Schema(
                    id=a.id,
                    item_contratual_id=a.item_contratual_id,
                    item_descricao=item_ref.descricao if item_ref else "Item contratual",
                    unidade=item_ref.unidade if item_ref else "un",
                    numero_termo=a.numero_termo,
                    delta_quantidade=delta_qtd,
                    preco_unitario_com_bdi=unit_bdi,
                    impacto_financeiro=impacto,
                    justificativa=a.justificativa,
                    criado_em=a.criado_em,
                )
            )
        valor_aditivos = valor_aditivos.quantize(CENTAVOS, rounding=ROUND_HALF_UP)
        valor_original_contrato = max(
            Decimal("0.00"), valor_total_contrato - valor_aditivos
        ).quantize(CENTAVOS, rounding=ROUND_HALF_UP)

        # Se nenhuma etapa específica foi marcada nos itens medidos, considera todas as etapas vinculadas ao contrato
        etapas_relevantes_ids = etapas_medidas_ids or etapas_ids
        filhos_por_etapa: dict[int, list[int]] = {}
        todas_etapas_obra = list(
            (
                await db.scalars(
                    select(Etapa)
                    .join(Taxonomia, Etapa.taxonomia_id == Taxonomia.id)
                    .where(Taxonomia.empreendimento_id == empreendimento.id)
                )
            ).all()
        )
        for et in todas_etapas_obra:
            mapa_etapas.setdefault(et.id, et)
            if et.parent_id is not None:
                filhos_por_etapa.setdefault(et.parent_id, []).append(et.id)

        def _expandir_etapas(raiz_id: int, ignorar: set[int] | None = None) -> set[int]:
            visitados = {raiz_id}
            fila = [raiz_id]
            while fila:
                atual = fila.pop(0)
                for filho_id in filhos_por_etapa.get(atual, []):
                    if ignorar and filho_id in ignorar:
                        continue
                    if filho_id not in visitados:
                        visitados.add(filho_id)
                        fila.append(filho_id)
            return visitados

        etapas_expandidas_ids: set[int] = set()
        for e_id in etapas_relevantes_ids:
            etapas_expandidas_ids.update(_expandir_etapas(e_id))

        marcos_etapas: list[Marco] = []
        if etapas_expandidas_ids:
            marcos_etapas = list(
                (
                    await db.scalars(
                        select(Marco)
                        .where(Marco.etapa_id.in_(etapas_expandidas_ids))
                        .order_by(Marco.etapa_id.asc(), Marco.ordem.asc())
                    )
                ).all()
            )
        marcos_ids = [m.id for m in marcos_etapas]
        mapa_marcos = {m.id: m for m in marcos_etapas}

        # Unidades da obra (para compatibilizar avanço físico com o cálculo do Painel quando o marco é aferido por unidade)
        unidades_ids = set(
            (
                await db.scalars(
                    select(LocalObra.id).where(
                        LocalObra.empreendimento_id == empreendimento.id,
                        LocalObra.tipo == TipoLocal.UNIDADE,
                    )
                )
            ).all()
        )

        # Progressos dos marcos por etapa
        progressos_rows: list[ProgressoMarco] = []
        locais_por_id: dict[int, LocalObra] = {}
        if marcos_ids:
            progressos_rows = list(
                (
                    await db.scalars(
                        select(ProgressoMarco).where(ProgressoMarco.marco_id.in_(marcos_ids))
                    )
                ).all()
            )
            locais_ids = {p.local_obra_id for p in progressos_rows}
            if locais_ids:
                locais_rows = (
                    await db.scalars(
                        select(LocalObra).where(
                            LocalObra.id.in_(locais_ids),
                            LocalObra.empreendimento_id == empreendimento.id,
                        )
                    )
                ).all()
                locais_por_id = {loc.id: loc for loc in locais_rows}

        # Evidências restritas estritamente às macroetapas/marcos do contrato medido (sem fallback para outras fases)
        evidencias_dossie: list[EvidenciaDossie_Schema] = []
        evidencias_rows: list[Evidencia] = []
        item_protocolo_ids_atendidos: set[int] = set()
        contagem_evidencias_por_marco: dict[int, int] = {}
        evidencias_fora_escopo_count = 0

        if marcos_ids:
            evidencias_rows = list(
                (
                    await db.scalars(
                        select(Evidencia)
                        .options(
                            selectinload(Evidencia.local_obra),
                            selectinload(Evidencia.marco),
                            selectinload(Evidencia.responsavel),
                        )
                        .join(LocalObra, Evidencia.local_obra_id == LocalObra.id)
                        .where(
                            LocalObra.empreendimento_id == empreendimento.id,
                            Evidencia.marco_id.in_(marcos_ids),
                        )
                        .order_by(Evidencia.capturado_em.desc(), Evidencia.id.desc())
                    )
                ).all()
            )
            evidencias_fora_escopo_count = int(
                await db.scalar(
                    select(func.count(Evidencia.id))
                    .join(LocalObra, Evidencia.local_obra_id == LocalObra.id)
                    .where(
                        LocalObra.empreendimento_id == empreendimento.id,
                        ~Evidencia.marco_id.in_(marcos_ids),
                    )
                )
                or 0
            )
        else:
            evidencias_fora_escopo_count = int(
                await db.scalar(
                    select(func.count(Evidencia.id))
                    .join(LocalObra, Evidencia.local_obra_id == LocalObra.id)
                    .where(LocalObra.empreendimento_id == empreendimento.id)
                )
                or 0
            )

        # Galeria visual geral do empreendimento (usada para garantir imagens da obra no relatório sem alterar a auditoria de escopo)
        ids_evidencias_escopo = {ev.id for ev in evidencias_rows}
        stmt_galeria = (
            select(Evidencia)
            .options(
                selectinload(Evidencia.local_obra),
                selectinload(Evidencia.marco),
                selectinload(Evidencia.responsavel),
            )
            .join(LocalObra, Evidencia.local_obra_id == LocalObra.id)
            .where(LocalObra.empreendimento_id == empreendimento.id)
        )
        if ids_evidencias_escopo:
            stmt_galeria = stmt_galeria.where(~Evidencia.id.in_(ids_evidencias_escopo))
        galeria_rows = list(
            (
                await db.scalars(
                    stmt_galeria.order_by(Evidencia.capturado_em.desc(), Evidencia.id.desc()).limit(6)
                )
            ).all()
        )
        todos_marcos_ev_ids = {ev.marco_id for ev in [*evidencias_rows, *galeria_rows]}
        if todos_marcos_ev_ids - set(mapa_marcos.keys()):
            extras_marcos = (
                await db.scalars(
                    select(Marco).where(Marco.id.in_(todos_marcos_ev_ids - set(mapa_marcos.keys())))
                )
            ).all()
            for em in extras_marcos:
                mapa_marcos[em.id] = em

        etapas_necessarias = {m.etapa_id for m in mapa_marcos.values()} - set(mapa_etapas.keys())
        if etapas_necessarias:
            extras_etapas = (
                await db.scalars(select(Etapa).where(Etapa.id.in_(etapas_necessarias)))
            ).all()
            for ee in extras_etapas:
                mapa_etapas[ee.id] = ee

        itens_prot_ids = {
            ev.item_protocolo_id for ev in evidencias_rows if ev.item_protocolo_id is not None
        }
        mapa_item_prot_nome: dict[int, str] = {}
        if itens_prot_ids:
            itens_prot_rows = (
                await db.scalars(select(ItemProtocolo).where(ItemProtocolo.id.in_(itens_prot_ids)))
            ).all()
            mapa_item_prot_nome = {ip.id: ip.nome for ip in itens_prot_rows}

        contrato_inicio_data = _normalizar_data(contrato.iniciado_em).date()
        _, fim_competencia_data = _limites_competencia(boletim.competencia)
        hoje_data = datetime.now(UTC).date()
        limite_data_valida = max(hoje_data, fim_competencia_data)

        def _serializar_evidencia(ev: Evidencia, *, pertence_escopo: bool) -> EvidenciaDossie_Schema:
            marco_obj = mapa_marcos.get(ev.marco_id)
            etapa_id_ev = marco_obj.etapa_id if marco_obj else 0
            etapa_obj = mapa_etapas.get(etapa_id_ev)
            nome_resp = (
                f"{ev.responsavel.nome} {ev.responsavel.sobrenome}".strip()
                if ev.responsavel
                else "Equipe técnica"
            )
            data_ev_utc = _normalizar_data(ev.capturado_em)
            data_ev = data_ev_utc.date()
            return EvidenciaDossie_Schema(
                id=ev.id,
                arquivo_url=ev.arquivo_url,
                descricao_tecnica=ev.descricao_tecnica,
                capturado_em=ev.capturado_em,
                na_competencia=data_ev_utc.strftime("%Y-%m") == boletim.competencia,
                anterior_ao_contrato=data_ev < contrato_inicio_data,
                pertence_escopo_contrato=pertence_escopo,
                local_nome=ev.local_obra.nome if ev.local_obra else f"Local #{ev.local_obra_id}",
                local_tipo=str(
                    ev.local_obra.tipo.value
                    if hasattr(ev.local_obra.tipo, "value")
                    else ev.local_obra.tipo
                )
                if ev.local_obra
                else "UNIDADE",
                marco_id=ev.marco_id,
                marco_nome=ev.marco.nome if ev.marco else f"Marco #{ev.marco_id}",
                etapa_id=etapa_id_ev,
                etapa_nome=etapa_obj.nome if etapa_obj else "Execução de obra",
                item_protocolo_nome=(
                    mapa_item_prot_nome.get(ev.item_protocolo_id)
                    if ev.item_protocolo_id is not None
                    else None
                ),
                responsavel_nome=nome_resp,
            )

        for ev in evidencias_rows:
            contagem_evidencias_por_marco[ev.marco_id] = (
                contagem_evidencias_por_marco.get(ev.marco_id, 0) + 1
            )
            if ev.item_protocolo_id is not None:
                item_protocolo_ids_atendidos.add(ev.item_protocolo_id)
            evidencias_dossie.append(_serializar_evidencia(ev, pertence_escopo=True))

        evidencias_obra_galeria = [
            _serializar_evidencia(ev, pertence_escopo=False) for ev in galeria_rows
        ]

        # Protocolos ligados aos marcos relevantes
        protocolos_dossie: list[ProtocoloConformidadeDossie_Schema] = []
        if marcos_ids:
            protocolos_rows = list(
                (
                    await db.scalars(
                        select(ProtocoloEvidencia)
                        .options(selectinload(ProtocoloEvidencia.itens))
                        .where(ProtocoloEvidencia.marco_id.in_(marcos_ids))
                        .order_by(ProtocoloEvidencia.id.asc())
                    )
                ).all()
            )
            for prot in protocolos_rows:
                marco_obj = mapa_marcos.get(prot.marco_id) if prot.marco_id else None
                etapa_obj = (
                    mapa_etapas.get(marco_obj.etapa_id) if marco_obj else None
                )
                itens_prot = [
                    ItemProtocoloDossie_Schema(
                        id=ip.id,
                        nome=ip.nome,
                        obrigatorio=ip.obrigatorio,
                        atendido=ip.id in item_protocolo_ids_atendidos,
                    )
                    for ip in prot.itens
                ]
                obrig_total = sum(1 for ip in itens_prot if ip.obrigatorio)
                obrig_atendidos = sum(1 for ip in itens_prot if ip.obrigatorio and ip.atendido)
                ev_reg = contagem_evidencias_por_marco.get(prot.marco_id or 0, 0)
                atendido = ev_reg >= prot.quantidade_minima and (
                    obrig_total == 0 or obrig_atendidos == obrig_total or ev_reg >= obrig_total
                )
                protocolos_dossie.append(
                    ProtocoloConformidadeDossie_Schema(
                        protocolo_id=prot.id,
                        protocolo_nome=prot.nome,
                        descricao=prot.descricao,
                        marco_id=prot.marco_id or 0,
                        marco_nome=marco_obj.nome if marco_obj else "Marco",
                        etapa_nome=etapa_obj.nome if etapa_obj else "Obra",
                        quantidade_minima=prot.quantidade_minima,
                        evidencias_registradas=ev_reg,
                        itens_obrigatorios_total=obrig_total,
                        itens_obrigatorios_atendidos=obrig_atendidos,
                        itens_totais=len(itens_prot),
                        atendido=atendido,
                        itens=itens_prot,
                    )
                )

        # Lastro por macroetapa (contratado + medido anterior + medido atual + progresso físico)
        macroetapas_lastro: list[MacroetapaLastroDossie_Schema] = []
        for etapa_id in sorted(etapas_relevantes_ids):
            etapa_obj = mapa_etapas.get(etapa_id)
            if etapa_obj is None:
                continue

            itens_etapa = [i for i in itens_contrato if i.etapa_id == etapa_id and i.ativo]
            valor_contr_etapa = sum(
                (Decimal(i.valor_total) for i in itens_etapa), Decimal("0.00")
            ).quantize(CENTAVOS, rounding=ROUND_HALF_UP)

            itens_etapa_ids = {i.id for i in itens_etapa}
            valor_ant_etapa = Decimal("0.00")
            if itens_etapa_ids:
                soma_ant = await db.scalar(
                    select(
                        func.coalesce(
                            func.sum(
                                ItemBoletimMedicao.valor_bruto_item
                                - ItemBoletimMedicao.valor_glosa_item
                            ),
                            Decimal("0.00"),
                        )
                    )
                    .join(BoletimMedicao, ItemBoletimMedicao.boletim_id == BoletimMedicao.id)
                    .where(
                        ItemBoletimMedicao.item_contratual_id.in_(itens_etapa_ids),
                        BoletimMedicao.numero_sequencial < boletim.numero_sequencial,
                        BoletimMedicao.status.in_(STATUS_CONTABILIZADOS),
                    )
                )
                valor_ant_etapa = Decimal(soma_ant or 0).quantize(
                    CENTAVOS, rounding=ROUND_HALF_UP
                )

            valor_atual_etapa = sum(
                (i.valor_liquido_item for i in itens_dossie if i.etapa_id == etapa_id),
                Decimal("0.00"),
            ).quantize(CENTAVOS, rounding=ROUND_HALF_UP)

            # Não reconta na etapa pai uma subetapa que já aparece explicitamente como linha própria no contrato
            etapas_com_sub = _expandir_etapas(etapa_id, ignorar=etapas_relevantes_ids - {etapa_id})
            marcos_da_etapa = [m for m in marcos_etapas if m.etapa_id in etapas_com_sub]
            marcos_resumo: list[MarcoProgressoDossie_Schema] = []
            soma_pct_etapa = Decimal("0.00")
            qtd_progs_etapa = 0
            qtd_registros_aferidos_etapa = 0
            qtd_concluidos_etapa = 0

            for marco in marcos_da_etapa:
                progs_m = [
                    p
                    for p in progressos_rows
                    if p.marco_id == marco.id and p.local_obra_id in locais_por_id
                ]
                qtd_registros_aferidos_etapa += len(progs_m)
                total_loc = len(progs_m)
                concl = sum(1 for p in progs_m if p.status == "CONCLUIDO")
                andam = sum(1 for p in progs_m if p.status == "EM_ANDAMENTO")
                nao_inic = sum(1 for p in progs_m if p.status == "NAO_INICIADO")
                locais_conc = [
                    locais_por_id[p.local_obra_id].nome
                    for p in progs_m
                    if p.status == "CONCLUIDO" and p.local_obra_id in locais_por_id
                ]
                if unidades_ids and all(
                    locais_por_id[p.local_obra_id].tipo == TipoLocal.UNIDADE for p in progs_m
                ):
                    unidades_faltantes = len(
                        unidades_ids - {p.local_obra_id for p in progs_m}
                    )
                    nao_inic += unidades_faltantes
                    total_loc += unidades_faltantes
                pct_m = calcular_percentual_fisico(Decimal(concl), Decimal(total_loc))
                qtd_progs_etapa += total_loc
                qtd_concluidos_etapa += concl
                marcos_resumo.append(
                    MarcoProgressoDossie_Schema(
                        marco_id=marco.id,
                        marco_nome=marco.nome,
                        etapa_id=etapa_id,
                        etapa_nome=etapa_obj.nome,
                        total_locais=total_loc,
                        concluidos=concl,
                        em_andamento=andam,
                        nao_iniciados=nao_inic,
                        percentual_concluido=pct_m,
                        locais_concluidos=locais_conc,
                    )
                )

            soma_pct_etapa = calcular_percentual_fisico(
                Decimal(qtd_concluidos_etapa), Decimal(qtd_progs_etapa)
            )
            pct_financeiro_etapa = calcular_percentual_fisico(
                valor_ant_etapa + valor_atual_etapa, valor_contr_etapa
            )
            tem_locais_aferidos = qtd_registros_aferidos_etapa > 0
            qtd_em_andamento_etapa = sum(m.em_andamento for m in marcos_resumo)
            possui_medicao_etapa = (valor_ant_etapa + valor_atual_etapa) > Decimal("0.00")
            divergencia_etapa = possui_medicao_etapa and (
                not tem_locais_aferidos
                or (qtd_concluidos_etapa == 0 and qtd_em_andamento_etapa == 0)
                or (
                    soma_pct_etapa == Decimal("0.00")
                    and pct_financeiro_etapa >= Decimal("50.00")
                )
            )
            macroetapas_lastro.append(
                MacroetapaLastroDossie_Schema(
                    etapa_id=etapa_id,
                    etapa_nome=etapa_obj.nome,
                    valor_contratado_etapa=valor_contr_etapa,
                    valor_medido_anterior_etapa=valor_ant_etapa,
                    valor_medido_atual_etapa=valor_atual_etapa,
                    percentual_fisico_etapa=soma_pct_etapa,
                    percentual_financeiro_etapa=pct_financeiro_etapa,
                    tem_locais_aferidos=tem_locais_aferidos,
                    divergencia_fisico_financeira=divergencia_etapa,
                    marcos=marcos_resumo,
                )
            )

        # Lançamentos financeiros vinculados estritamente a este contrato (exclui receitas/despesas gerais da obra)
        lancs_rows = list(
            (
                await db.scalars(
                    select(LancamentoFinanceiro)
                    .where(
                        LancamentoFinanceiro.empreendimento_id == empreendimento.id,
                        LancamentoFinanceiro.contrato_id == contrato_id,
                    )
                    .order_by(LancamentoFinanceiro.competencia.desc())
                    .limit(12)
                )
            ).all()
        )
        lancamentos_dossie = [
            LancamentoDossie_Schema(
                id=l.id,
                tipo=l.tipo,
                categoria_dre=l.categoria_dre,
                descricao=l.descricao,
                competencia=l.competencia,
                status=l.status,
                valor=Decimal(l.valor),
                data_vencimento=l.data_vencimento.isoformat() if l.data_vencimento else None,
                data_pagamento=l.data_pagamento.isoformat() if l.data_pagamento else None,
            )
            for l in lancs_rows
        ]

        # Linha do tempo auditável (BM + transições de campo nas etapas)
        eventos: list[EventoTimelineDossie_Schema] = [
            EventoTimelineDossie_Schema(
                data_hora=boletim.criado_em,
                tipo="BOLETIM_CRIADO",
                titulo=f"Boletim de Medição #{boletim.numero_sequencial} aberto",
                detalhe=f"Competência {boletim.competencia} · Retenção {boletim.percentual_retencao}% · Reajuste {boletim.percentual_reajuste}%",
                responsavel="Sistema Constructo",
            )
        ]
        if boletim.aprovado_em:
            eventos.append(
                EventoTimelineDossie_Schema(
                    data_hora=boletim.aprovado_em,
                    tipo="BOLETIM_APROVADO",
                    titulo=f"BM #{boletim.numero_sequencial} aprovado para faturamento",
                    detalhe=f"Valor líquido homologado: {_formatar_brl(Decimal(boletim.valor_liquido))}",
                    responsavel="Gestão da Incorporadora",
                )
            )
        if boletim.faturado_em:
            eventos.append(
                EventoTimelineDossie_Schema(
                    data_hora=boletim.faturado_em,
                    tipo="BOLETIM_FATURADO",
                    titulo=f"Faturamento registrado ({boletim.numero_nota_fiscal or 'NF'})",
                    detalhe=f"Liberado em competência {boletim.competencia}",
                    responsavel="Financeiro",
                )
            )

        if progressos_rows:
            progs_ids = [p.id for p in progressos_rows]
            mapa_prog = {p.id: p for p in progressos_rows}
            hist_rows = list(
                (
                    await db.scalars(
                        select(HistoricoProgressoMarco)
                        .where(HistoricoProgressoMarco.progresso_marco_id.in_(progs_ids))
                        .order_by(HistoricoProgressoMarco.alterado_em.desc())
                        .limit(15)
                    )
                ).all()
            )
            usuarios_hist_ids = {h.alterado_por for h in hist_rows}
            mapa_usuarios_hist: dict[int, str] = {}
            if usuarios_hist_ids:
                u_rows = (
                    await db.scalars(
                        select(Usuario).where(Usuario.id.in_(usuarios_hist_ids))
                    )
                ).all()
                mapa_usuarios_hist = {
                    u.id: f"{u.nome} {u.sobrenome}".strip() for u in u_rows
                }

            for h in hist_rows:
                prog_ref = mapa_prog.get(h.progresso_marco_id)
                marco_ref = mapa_marcos.get(prog_ref.marco_id) if prog_ref else None
                local_ref = locais_por_id.get(prog_ref.local_obra_id) if prog_ref else None
                eventos.append(
                    EventoTimelineDossie_Schema(
                        data_hora=h.alterado_em,
                        tipo="CAMPO_PROGRESSO",
                        titulo=(
                            f"{marco_ref.nome if marco_ref else 'Marco'} -> {h.status_novo}"
                        ),
                        detalhe=(
                            f"{local_ref.nome if local_ref else 'Unidade'}"
                            + (f" · {h.observacao}" if h.observacao else "")
                        ),
                        responsavel=mapa_usuarios_hist.get(h.alterado_por, "Equipe de campo"),
                    )
                )

        eventos.sort(key=lambda e: e.data_hora, reverse=True)

        # Parecer técnico determinístico e verificações rigorosas de auditoria
        protocolos_atendidos = sum(1 for p in protocolos_dossie if p.atendido)
        total_protocolos = len(protocolos_dossie)
        valor_bruto_bm = Decimal(boletim.valor_bruto)
        itens_ok = len(itens_dossie) > 0 and valor_bruto_bm > Decimal("0.00")

        evidencias_no_escopo = len(evidencias_dossie)
        evidencias_na_competencia = sum(1 for e in evidencias_dossie if e.na_competencia)
        evidencias_fora_competencia = evidencias_no_escopo - evidencias_na_competencia
        evidencias_anteriores_contrato = sum(1 for e in evidencias_dossie if e.anterior_ao_contrato)
        evidencias_futuras = sum(
            1
            for e in evidencias_dossie
            if _normalizar_data(e.capturado_em).date() > limite_data_valida
        )
        eventos_anteriores_contrato = sum(
            1
            for ev in eventos
            if ev.tipo == "CAMPO_PROGRESSO"
            and _normalizar_data(ev.data_hora).date() < contrato_inicio_data
        )
        aprovacao_inconsistente = bool(
            boletim.aprovado_em
            and _normalizar_data(boletim.aprovado_em) < _normalizar_data(boletim.criado_em)
        )

        etapas_divergentes = [
            m.etapa_nome for m in macroetapas_lastro if m.divergencia_fisico_financeira
        ]
        itens_sem_etapa = [i.descricao_item for i in itens_dossie if i.etapa_id is None]

        # 1. Itens da planilha e valor medido > 0
        verif_itens = VerificacaoAuditoria_Schema(
            codigo="ITENS_PLANILHA",
            titulo="Planilha de quantitativos preenchida",
            aprovado=itens_ok,
            severidade="OK" if itens_ok else "BLOQUEANTE",
            detalhe=(
                f"{len(itens_dossie)} item(ns) medido(s) totalizando {_formatar_brl(valor_bruto_bm)}."
                if itens_ok
                else "Boletim sem itens ou com valor bruto zerado (R$ 0,00)."
            ),
        )

        # 2. Saldo contratual respeitado
        saldo_ok = saldo_respeitado and saldo_contratual >= Decimal("0.00")
        verif_saldo = VerificacaoAuditoria_Schema(
            codigo="SALDO_CONTRATUAL",
            titulo="Saldo contratual respeitado",
            aprovado=saldo_ok,
            severidade="OK" if saldo_ok else "BLOQUEANTE",
            detalhe=(
                f"Saldo restante após esta medição: {_formatar_brl(saldo_contratual)}."
                if saldo_ok
                else "Atenção: há item ou valor acumulado acima do contratado atual."
            ),
        )

        # 3. Coerência entre avanço financeiro e avanço físico em campo
        if etapas_divergentes:
            verif_fisico_fin = VerificacaoAuditoria_Schema(
                codigo="COERENCIA_FISICO_FINANCEIRA",
                titulo="Coerência físico-financeira",
                aprovado=False,
                severidade="BLOQUEANTE",
                detalhe=(
                    "Divergência crítica: medição financeira lançada sem avanço físico "
                    f"ou locais aferidos em campo para {', '.join(etapas_divergentes)}."
                ),
            )
        elif itens_sem_etapa and itens_ok:
            verif_fisico_fin = VerificacaoAuditoria_Schema(
                codigo="COERENCIA_FISICO_FINANCEIRA",
                titulo="Coerência físico-financeira",
                aprovado=False,
                severidade="RESSALVA",
                detalhe=(
                    f"{len(itens_sem_etapa)} item(ns) da EAP sem macroetapa vinculada "
                    "para rastreamento de lastro físico."
                ),
            )
        else:
            verif_fisico_fin = VerificacaoAuditoria_Schema(
                codigo="COERENCIA_FISICO_FINANCEIRA",
                titulo="Coerência físico-financeira",
                aprovado=True,
                severidade="OK",
                detalhe="Avanço financeiro das macroetapas medido com lastro físico compatível em campo.",
            )

        # 4. Evidências fotográficas vinculadas ao escopo
        if evidencias_no_escopo == 0:
            detalhe_fotos = (
                "Nenhuma foto técnica encontrada para as macroetapas medidas neste contrato."
                + (
                    f" ({evidencias_fora_escopo_count} foto(s) de outras etapas da obra foram omitidas por estarem fora do escopo contratual)."
                    if evidencias_fora_escopo_count > 0
                    else ""
                )
            )
            verif_fotos = VerificacaoAuditoria_Schema(
                codigo="LASTRO_FOTOGRAFICO",
                titulo="Evidências fotográficas no escopo",
                aprovado=False,
                severidade="BLOQUEANTE",
                detalhe=detalhe_fotos,
            )
        elif evidencias_na_competencia == 0:
            verif_fotos = VerificacaoAuditoria_Schema(
                codigo="LASTRO_FOTOGRAFICO",
                titulo="Evidências fotográficas no escopo",
                aprovado=False,
                severidade="RESSALVA",
                detalhe=(
                    f"{evidencias_no_escopo} foto(s) vinculada(s) ao escopo, porém nenhuma "
                    f"capturada na competência {boletim.competencia}."
                ),
            )
        else:
            verif_fotos = VerificacaoAuditoria_Schema(
                codigo="LASTRO_FOTOGRAFICO",
                titulo="Evidências fotográficas no escopo",
                aprovado=True,
                severidade="OK",
                detalhe=(
                    f"{evidencias_no_escopo} foto(s) vinculada(s) às macroetapas medidas "
                    f"({evidencias_na_competencia} na competência {boletim.competencia})."
                ),
            )

        # 5. Coerência cronológica
        if (
            evidencias_anteriores_contrato > 0
            or eventos_anteriores_contrato > 0
            or evidencias_futuras > 0
            or aprovacao_inconsistente
        ):
            motivos_crono: list[str] = []
            if evidencias_anteriores_contrato > 0:
                motivos_crono.append(
                    f"{evidencias_anteriores_contrato} foto(s) anterior(es) ao início do contrato ({contrato_inicio_data.strftime('%d/%m/%Y')})"
                )
            if eventos_anteriores_contrato > 0:
                motivos_crono.append(
                    f"{eventos_anteriores_contrato} registro(s) de campo anterior(es) ao início do contrato"
                )
            if evidencias_futuras > 0:
                motivos_crono.append(f"{evidencias_futuras} foto(s) com data futura inválida")
            if aprovacao_inconsistente:
                motivos_crono.append("data de aprovação anterior à abertura do boletim")
            verif_crono = VerificacaoAuditoria_Schema(
                codigo="COERENCIA_CRONOLOGICA",
                titulo="Coerência cronológica dos registros",
                aprovado=False,
                severidade="BLOQUEANTE",
                detalhe="Inconsistência grave de datas: " + "; ".join(motivos_crono) + ".",
            )
        elif evidencias_fora_competencia > 0:
            verif_crono = VerificacaoAuditoria_Schema(
                codigo="COERENCIA_CRONOLOGICA",
                titulo="Coerência cronológica dos registros",
                aprovado=False,
                severidade="RESSALVA",
                detalhe=(
                    f"{evidencias_fora_competencia} evidência(s) registrada(s) fora da competência "
                    f"{boletim.competencia}; classificada(s) como histórico de frente anterior."
                ),
            )
        else:
            verif_crono = VerificacaoAuditoria_Schema(
                codigo="COERENCIA_CRONOLOGICA",
                titulo="Coerência cronológica dos registros",
                aprovado=True,
                severidade="OK",
                detalhe=(
                    f"Datas das evidências e eventos compatíveis com o contrato (início "
                    f"{contrato_inicio_data.strftime('%d/%m/%Y')}) e competência {boletim.competencia}."
                ),
            )

        # 6. Protocolos FVS
        if total_protocolos > 0 and protocolos_atendidos == total_protocolos:
            protocolos_status = "ATENDIDOS"
            verif_protocolos = VerificacaoAuditoria_Schema(
                codigo="CONFORMIDADE_PROTOCOLOS",
                titulo="Protocolos de qualidade (FVS)",
                aprovado=True,
                severidade="OK",
                detalhe=f"{protocolos_atendidos} de {total_protocolos} protocolo(s) obrigatório(s) atendido(s).",
            )
        elif total_protocolos > 0:
            protocolos_status = "PENDENTES"
            verif_protocolos = VerificacaoAuditoria_Schema(
                codigo="CONFORMIDADE_PROTOCOLOS",
                titulo="Protocolos de qualidade (FVS)",
                aprovado=False,
                severidade="BLOQUEANTE",
                detalhe=(
                    f"Apenas {protocolos_atendidos} de {total_protocolos} protocolo(s) FVS "
                    "obrigatório(s) atendido(s)."
                ),
            )
        else:
            protocolos_status = "NAO_APLICAVEL"
            verif_protocolos = VerificacaoAuditoria_Schema(
                codigo="CONFORMIDADE_PROTOCOLOS",
                titulo="Protocolos de qualidade (FVS)",
                aprovado=False,
                severidade="RESSALVA",
                detalhe=(
                    "Nenhum protocolo FVS obrigatório cadastrado/aplicável para os marcos "
                    "das macroetapas medidas."
                ),
            )

        # 7. Cadastro das partes (CNPJ)
        cnpj_contratante_ok = _cnpj_valido_estrutural(contrato.contratante.cnpj)
        cnpj_contratado_ok = _cnpj_valido_estrutural(contrato.contratado.cnpj)
        cadastro_ok = cnpj_contratante_ok and cnpj_contratado_ok
        verif_cadastro = VerificacaoAuditoria_Schema(
            codigo="CADASTRO_PARTES",
            titulo="Integridade cadastral (CNPJs)",
            aprovado=cadastro_ok,
            severidade="OK" if cadastro_ok else "BLOQUEANTE",
            detalhe=(
                f"Contratante ({_formatar_cnpj(contrato.contratante.cnpj)}) e Contratada ({_formatar_cnpj(contrato.contratado.cnpj)}) válidos."
                if cadastro_ok
                else "CNPJ ausente ou em formato inválido no cadastro de Contratante/Contratada."
            ),
        )

        verificacoes = [
            verif_itens,
            verif_saldo,
            verif_fisico_fin,
            verif_fotos,
            verif_crono,
            verif_protocolos,
            verif_cadastro,
        ]

        tem_bloqueante = any(v.severidade == "BLOQUEANTE" for v in verificacoes)
        tem_ressalva = any(v.severidade == "RESSALVA" for v in verificacoes)
        if tem_bloqueante:
            status_geral = "PENDENTE_DE_REVISAO"
        elif tem_ressalva:
            status_geral = "APTO_COM_RESSALVAS"
        else:
            status_geral = "APTO"

        alertas_detalhados = [
            f"[{v.severidade}] {v.titulo}: {v.detalhe}"
            for v in verificacoes
            if v.severidade != "OK"
        ]

        etapas_nomes = ", ".join(
            sorted({i.etapa_nome for i in itens_dossie if i.etapa_nome})
        ) or "escopo geral do contrato"

        resumo_escopo = (
            f"O Boletim de Medição Nº {boletim.numero_sequencial:02d} (competência {boletim.competencia}) "
            f"abrange {len(itens_dossie)} item(ns) contratuais ligados a {etapas_nomes} no contrato "
            f"“{contrato.objeto}”, executado por {contrato.contratado.nome_fantasia}. "
            f"Esta medição soma {_formatar_brl(valor_medido_atual)} após glosas, elevando o acumulado "
            f"para {_formatar_brl(valor_medido_acumulado)} ({percentual_executado}% de {_formatar_brl(valor_total_contrato)} contratados atualizados)."
        )

        memoria_calculo_texto = (
            f"Sobre o valor bruto apurado de {_formatar_brl(Decimal(boletim.valor_bruto))} (já considerando BDI contratual), "
            f"deduziram-se {_formatar_brl(Decimal(boletim.valor_glosa))} em glosas, resultando na base de cálculo "
            f"de {_formatar_brl(valor_medido_atual)}. Aplicou-se reajuste de {boletim.percentual_reajuste}% "
            f"(+{_formatar_brl(Decimal(boletim.valor_reajuste))}) e retenção contratual de {boletim.percentual_retencao}% "
            f"(-{_formatar_brl(Decimal(boletim.valor_retencao))}), consolidando o valor líquido de "
            f"{_formatar_brl(Decimal(boletim.valor_liquido))}."
            + (
                f" O contrato incorpora {len(aditivos_dossie)} termo(s) aditivo(s) somando {_formatar_brl(valor_aditivos)} sobre o valor original de {_formatar_brl(valor_original_contrato)}."
                if aditivos_dossie
                else ""
            )
        )

        lastro_fisico_texto = (
            f"Em campo, foram consolidadas {len(macroetapas_lastro)} macroetapa(s) relacionadas ao contrato e "
            f"{len(evidencias_dossie)} evidência(s) fotográfica(s) vinculada(s) exclusivamente às frentes medidas"
            + (
                f" ({evidencias_fora_escopo_count} foto(s) de outras etapas foram excluídas do anexo por estarem fora do escopo). "
                if evidencias_fora_escopo_count > 0
                else ". "
            )
            + (
                f"Dos {total_protocolos} protocolo(s) FVS aplicáveis, {protocolos_atendidos} atingiram o mínimo exigido."
                if total_protocolos > 0
                else "Não há protocolos FVS obrigatórios vinculados às etapas deste contrato (não aplicável)."
            )
        )

        if status_geral == "APTO":
            recomendacao_final = (
                "Dossiê consistente: todos os critérios quantitativos, cronológicos, "
                "físico-financeiros, cadastrais e fotográficos foram atendidos para aprovação."
            )
        elif status_geral == "APTO_COM_RESSALVAS":
            recomendacao_final = (
                "Dossiê apto com ressalvas: sem pendências bloqueantes, mas recomenda-se "
                "registrar justificativa para os pontos sinalizados antes da homologação final."
            )
        else:
            recomendacao_final = (
                "Aprovação bloqueada / Pendente de revisão: corrija as divergências críticas "
                "apontadas no motor de auditoria antes de homologar este boletim."
            )

        return BoletimMedicao_Dossie_Schema(
            empreendimento=EmpreendimentoDossie_Schema(
                id=empreendimento.id,
                nome=empreendimento.nome,
                descricao=empreendimento.descricao,
                endereco=empreendimento.endereco,
                status=empreendimento.status,
                cidade_uf=empreendimento.cidade_uf,
                tipologia=empreendimento.tipologia,
                construtora_nome=empreendimento.construtora_nome,
                previsao_entrega=empreendimento.previsao_entrega,
                capa_url=empreendimento.capa_url,
            ),
            contrato=ContratoDossie_Schema(
                id=contrato.id,
                objeto=contrato.objeto,
                descricao=contrato.descricao,
                status=contrato.status,
                bdi_padrao=Decimal(contrato.bdi_padrao),
                valor_original=valor_original_contrato,
                valor_aditivos=valor_aditivos,
                valor_total=valor_total_contrato,
                iniciado_em=contrato.iniciado_em,
                finalizado_em=contrato.finalizado_em,
                contratante=EmpresaDossie_Schema(
                    id=contrato.contratante.id,
                    razao_social=contrato.contratante.razao_social,
                    nome_fantasia=contrato.contratante.nome_fantasia,
                    cnpj=contrato.contratante.cnpj,
                    email=contrato.contratante.email,
                    telefone=contrato.contratante.telefone,
                    type=contrato.contratante.type,
                ),
                contratado=EmpresaDossie_Schema(
                    id=contrato.contratado.id,
                    razao_social=contrato.contratado.razao_social,
                    nome_fantasia=contrato.contratado.nome_fantasia,
                    cnpj=contrato.contratado.cnpj,
                    email=contrato.contratado.email,
                    telefone=contrato.contratado.telefone,
                    type=contrato.contratado.type,
                ),
                valor_medido_anterior=valor_medido_anterior,
                valor_medido_atual=valor_medido_atual,
                valor_medido_acumulado=valor_medido_acumulado,
                retencao_acumulada=retencao_acumulada,
                reajuste_acumulado=reajuste_acumulado,
                glosa_acumulada=glosa_acumulada,
                saldo_contratual=saldo_contratual,
                percentual_executado=percentual_executado,
            ),
            boletim=BoletimMedicao_FromDB_Schema.model_validate(boletim),
            itens=itens_dossie,
            serie_boletins=serie_boletins,
            aditivos=aditivos_dossie,
            macroetapas_lastro=macroetapas_lastro,
            protocolos_conformidade=protocolos_dossie,
            evidencias=evidencias_dossie,
            evidencias_obra_galeria=evidencias_obra_galeria,
            lancamentos_financeiros=lancamentos_dossie,
            historico_eventos=eventos,
            analise_auditoria=AnaliseAuditoriaDossie_Schema(
                status_geral=status_geral,
                resumo_escopo=resumo_escopo,
                memoria_calculo_texto=memoria_calculo_texto,
                lastro_fisico_texto=lastro_fisico_texto,
                recomendacao_final=recomendacao_final,
                evidencias_fora_escopo_count=evidencias_fora_escopo_count,
                protocolos_aplicaveis_status=protocolos_status,
                alertas_detalhados=alertas_detalhados,
                verificacoes=verificacoes,
            ),
        )
