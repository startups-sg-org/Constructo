import type { Empreendimento } from "@constructo/shared";
import {
    formatarCnpj,
    formatarDataHoraSegura,
    formatarMoedaDecimal,
    type BoletimMedicao,
    type BoletimMedicaoDossie,
    type ContratoResumo,
    type ProgressoEmpreendimento,
    type StatusBoletim,
} from "../contratos/contratos.service";
import { resolverFotoEstagioAtualObra } from "../empreendimentos/resolverFotoEstagioObra";
import { ehUrlImagem, resolverUrlEvidencia } from "../evidencias/evidencias.service";
import {
    formatarCompetenciaCurta,
    formatarCompetenciaMMYYYY,
    type DreEmpreendimento,
    type EvolucaoMensalItem,
    type RegimeFinanceiro,
} from "../financeiro/financeiro.service";
import { formatCompactNumber } from "./pdfCanvas";
import { PageFlow, splitNote, tableBlock } from "./pdfLayout";
import { CONSTRUCTO_PALETTES, INK } from "./pdfStyles";
import type {
    ChartImage,
    PhotoEvidenceItem,
    RelatorioSpec,
} from "./pdfTypes";

const ROTULO_STATUS_BOLETIM: Record<StatusBoletim, string> = {
    RASCUNHO: "Rascunho",
    EM_ANALISE: "Em análise",
    APROVADO: "Aprovado",
    FATURADO: "Faturado",
    ESTORNADO: "Estornado",
};

const CORES_DRE = [
    "#D97706",
    "#0F766E",
    "#0284C7",
    "#9A6B16",
    "#64748B",
    "#8B5CF6",
] as const;

function slugArquivo(texto: string): string {
    return texto
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 48);
}

function formatarDataPt(iso: string | null | undefined): string {
    if (!iso) return "-";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    return `${dd}/${mm}/${d.getFullYear()}`;
}

function formatarDataHoraPt(iso: string | null | undefined): string {
    return formatarDataHoraSegura(iso);
}

function num(v: string | number | null | undefined): number {
    const n = Number(v ?? 0);
    return Number.isFinite(n) ? n : 0;
}

function formatarMoedaCurta(valor: number): string {
    const abs = Math.abs(valor);
    const sinal = valor < 0 ? "-" : "";
    if (abs >= 1_000_000) return `${sinal}R$ ${(abs / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${sinal}R$ ${(abs / 1_000).toFixed(0)}k`;
    return `${sinal}R$ ${abs.toFixed(0)}`;
}

function numeroBm(seq: number): string {
    return `BM-${String(seq).padStart(2, "0")}`;
}

export interface OpcoesDossiePdf {
    parecerGestor?: string;
    graficosCapturados?: Array<{
        titulo: string;
        subtitulo?: string;
        fonte?: string;
        image: ChartImage;
    }>;
}

/**
 * Monta o relatório PDF executivo completo de um Boletim de Medição a partir do payload do dossiê.
 * Inclui capa com KPIs, análise técnica estruturada, cascata financeira, gráficos históricos,
 * planilha EAP completa, lastro de qualidade, anexo fotográfico, linha do tempo e assinaturas.
 */
export function buildDossieBoletimReport(
    dossie: BoletimMedicaoDossie,
    opcoes: OpcoesDossiePdf = {},
): RelatorioSpec {
    const {
        empreendimento,
        contrato,
        boletim,
        itens,
        serie_boletins: serieBoletins,
        aditivos,
        macroetapas_lastro: macroetapas,
        protocolos_conformidade: protocolos,
        evidencias,
        evidencias_obra_galeria: galeriaObra = [],
        lancamentos_financeiros: lancamentos,
        historico_eventos: historico,
        analise_auditoria: auditoria,
    } = dossie;

    const bmLabel = numeroBm(boletim.numero_sequencial);
    const competenciaLabel = formatarCompetenciaMMYYYY(boletim.competencia);
    const statusLabel = ROTULO_STATUS_BOLETIM[boletim.status] ?? boletim.status;
    const geradoEm = new Date().toLocaleString("pt-BR");

    const valorBruto = num(boletim.valor_bruto);
    const valorGlosa = num(boletim.valor_glosa);
    const valorReajuste = num(boletim.valor_reajuste);
    const valorRetencao = num(boletim.valor_retencao);
    const valorLiquido = num(boletim.valor_liquido);

    const medAnt = num(contrato.valor_medido_anterior);
    const medAtual = num(contrato.valor_medido_atual);
    const saldoContratual = Math.max(0, num(contrato.saldo_contratual));

    const flow = new PageFlow("Identificação e Cascata Financeira");

    // 1. Página Executiva: Highlight Valor Líquido + Identificação Partes + Posição Contratual
    flow.add({
        id: "bm-highlight",
        kind: "highlight",
        title: `Resumo Financeiro do ${bmLabel} (${competenciaLabel})`,
        subtitle: `Status atual: ${statusLabel} • Nota Fiscal: ${boletim.numero_nota_fiscal ?? "Aguardando faturamento"}`,
        source: "Módulo de Contratos & Medições Constructo",
        layout: "full",
        data: {
            label: "Valor Líquido Homologável do Boletim",
            value: formatarMoedaDecimal(boletim.valor_liquido),
            note: `Auditado contra lastro físico (${contrato.percentual_executado}% executado acumulado no contrato)`,
            breakdown: [
                {
                    label: "Valor Bruto Medido",
                    value: formatarMoedaDecimal(boletim.valor_bruto),
                    color: "#0284C7",
                },
                {
                    label: "Glosas Técnicas (-)",
                    value: formatarMoedaDecimal(boletim.valor_glosa),
                    color: "#B91C1C",
                },
                {
                    label: `Reajuste (${boletim.percentual_reajuste}%)`,
                    value: formatarMoedaDecimal(boletim.valor_reajuste),
                    color: "#15803D",
                },
                {
                    label: `Retenção Caução (${boletim.percentual_retencao}%)`,
                    value: formatarMoedaDecimal(boletim.valor_retencao),
                    color: "#B45309",
                },
            ],
        },
    });

    flow.add({
        id: "bm-partes",
        kind: "facts",
        title: "Identificação Institucional e Partes",
        subtitle: `${empreendimento.nome} • ${empreendimento.cidade_uf ?? empreendimento.endereco ?? "Obra em execução"}`,
        layout: "half",
        columns: 1,
        items: [
            {
                label: "Contratante (Empreendedor)",
                value: contrato.contratante.razao_social,
                hint: `CNPJ ${formatarCnpj(contrato.contratante.cnpj)} • ${contrato.contratante.email}`,
            },
            {
                label: "Contratada (Executora)",
                value: contrato.contratado.razao_social,
                hint: `CNPJ ${formatarCnpj(contrato.contratado.cnpj)} • ${contrato.contratado.telefone}`,
            },
            {
                label: "Objeto Contratual",
                value: contrato.objeto,
                hint: `Início: ${formatarDataPt(contrato.iniciado_em)} • BDI padrão: ${contrato.bdi_padrao}%`,
            },
        ],
    });

    flow.add({
        id: "bm-posicao-contrato",
        kind: "facts",
        title: "Posição Acumulada do Contrato",
        subtitle: `Consolidado até ${competenciaLabel}`,
        layout: "half",
        columns: 2,
        items: [
            {
                label: "Valor Global",
                value: formatarMoedaDecimal(contrato.valor_total),
            },
            {
                label: "Executado Acum.",
                value: `${contrato.percentual_executado}%`,
            },
            {
                label: "Medido Anterior",
                value: formatarMoedaDecimal(contrato.valor_medido_anterior),
            },
            {
                label: "Medido Atual",
                value: formatarMoedaDecimal(contrato.valor_medido_atual),
            },
            {
                label: "Acumulado Total",
                value: formatarMoedaDecimal(contrato.valor_medido_acumulado),
            },
            {
                label: "Saldo a Medir",
                value: formatarMoedaDecimal(contrato.saldo_contratual),
            },
        ],
    });

    // 2. Composição Financeira + Análise Técnica + Auditoria 4 Pontos
    flow.nextPage("Análise Técnica e Auditoria");

    flow.add({
        id: "bm-composicao-execucao",
        kind: "composition",
        title: "Execução Financeira do Contrato",
        subtitle: "Proporção entre histórico anterior, medição vigente e saldo remanescente",
        source: "Medições acumuladas do contrato",
        layout: "half",
        format: formatarMoedaCurta,
        segments: [
            {
                label: "Acumulado Anterior",
                value: medAnt,
                formatted: formatarMoedaDecimal(contrato.valor_medido_anterior),
                color: "#475569",
            },
            {
                label: `${bmLabel} Vigente`,
                value: medAtual,
                formatted: formatarMoedaDecimal(contrato.valor_medido_atual),
                color: "#C59B3E",
            },
            {
                label: "Saldo Contratual",
                value: saldoContratual,
                formatted: formatarMoedaDecimal(contrato.saldo_contratual),
                color: "#0F766E",
            },
        ],
    });

    const baseApurada = Math.max(0, valorBruto + valorReajuste);
    const labelBaseComposicao =
        valorReajuste > 0 ? "Base Reajustada (Bruto + Reajuste)" : "Valor Bruto Medido";

    flow.add({
        id: "bm-composicao-cascata",
        kind: "composition",
        title: `Destino da Medição (${bmLabel})`,
        subtitle: `${labelBaseComposicao}: ${formatarMoedaDecimal(baseApurada.toFixed(2))} (100,0% = Líquido + Retenção + Glosas)`,
        source: "Memória de cálculo exata do boletim",
        layout: "half",
        format: formatarMoedaCurta,
        segments: [
            {
                label: "Líquido Liberado",
                value: Math.max(0, valorLiquido),
                formatted: formatarMoedaDecimal(boletim.valor_liquido),
                color: "#15803D",
            },
            {
                label: "Retenção Caução",
                value: Math.max(0, valorRetencao),
                formatted: formatarMoedaDecimal(boletim.valor_retencao),
                color: "#D97706",
            },
            {
                label: "Glosas Técnicas",
                value: Math.max(0, valorGlosa),
                formatted: formatarMoedaDecimal(boletim.valor_glosa),
                color: "#B91C1C",
            },
        ],
    });

    const rotuloAuditoriaBadge =
        auditoria.status_geral === "APTO"
            ? "APTO"
            : auditoria.status_geral === "APTO_COM_RESSALVAS"
              ? "APTO C/ RESSALVAS"
              : "PENDENTE REVISÃO";
    const toneAuditoria =
        auditoria.status_geral === "APTO"
            ? "positivo"
            : auditoria.status_geral === "APTO_COM_RESSALVAS"
              ? "alerta"
              : "critico";

    const notasTecnicas = [
        ...splitNote({
            title: "1. Resumo Executivo e Escopo Medido",
            badge: statusLabel,
            tone: "padrao",
            body: auditoria.resumo_escopo,
        }),
        ...splitNote({
            title: "2. Memória de Cálculo, Reajustes e Retenções",
            badge: `Bruto ${formatarMoedaCurta(valorBruto)}`,
            tone: "padrao",
            body: auditoria.memoria_calculo_texto,
        }),
        ...splitNote({
            title: "3. Lastro Físico em Campo e Evidências",
            badge: `${evidencias.length} fotos`,
            tone: evidencias.length > 0 ? "positivo" : "critico",
            body: auditoria.lastro_fisico_texto,
        }),
        ...splitNote({
            title: "4. Recomendação Final de Auditoria",
            badge: rotuloAuditoriaBadge,
            tone: toneAuditoria,
            body: auditoria.recomendacao_final,
        }),
    ];

    if (opcoes.parecerGestor?.trim()) {
        notasTecnicas.push(
            ...splitNote({
                title: "Parecer Adicional do Gestor / Fiscalização",
                badge: "Observação",
                tone: "padrao",
                body: opcoes.parecerGestor.trim(),
            }),
        );
    }

    flow.add({
        id: "bm-parecer-tecnico",
        kind: "notes",
        title: "Memória Técnica e Parecer de Engenharia",
        subtitle: "Síntese auditável de escopo, cálculo, lastro físico e deliberação",
        source: "Motor de Auditoria Constructo",
        layout: "full",
        items: notasTecnicas,
    });

    flow.add({
        id: "bm-verificacoes-4pontos",
        kind: "notes",
        title: "Matriz de Auditoria Automatizada",
        subtitle: "Verificações cruzadas entre medição, contrato, cronograma, cronologia, cadastro e FVS",
        layout: "full",
        items: auditoria.verificacoes.map((v) => ({
            title: `${v.codigo} — ${v.titulo}`,
            badge:
                v.severidade === "BLOQUEANTE"
                    ? "Bloqueante"
                    : v.aprovado
                      ? "Aprovado"
                      : "Ressalva",
            tone:
                v.severidade === "BLOQUEANTE"
                    ? "critico"
                    : v.aprovado
                      ? "positivo"
                      : "alerta",
            body: v.detalhe,
        })),
    });

    // 3. Curva Histórica de Boletins e Execução por Macroetapa
    flow.nextPage("Indicadores e Séries Históricas");

    if (serieBoletins.length > 0) {
        flow.add({
            id: "bm-serie-boletins",
            kind: "columns",
            title: "Evolução Histórica dos Boletins de Medição",
            subtitle: "Valor bruto (colunas) vs valor líquido (linha) ao longo das competências",
            source: "Histórico contratual de medições",
            layout: "half",
            unit: "Valor Bruto",
            secondaryLabel: "Valor Líquido",
            color: "#C59B3E",
            secondaryColor: "#0F766E",
            format: formatarMoedaCurta,
            points: serieBoletins.map((s) => ({
                label: numeroBm(s.numero_sequencial),
                value: num(s.valor_bruto),
                secondary: num(s.valor_liquido),
            })),
        });
    }

    if (macroetapas.length > 0) {
        flow.add({
            id: "bm-avanco-macroetapas",
            kind: "bars",
            title: "Lastro Físico vs. Medição Financeira por Macroetapa",
            subtitle: "Comparativo entre % físico aferido em campo e % financeiro medido na EAP",
            source: "Taxonomia em campo e EAP contratual",
            layout: serieBoletins.length > 0 ? "half" : "full",
            color: "#15803D",
            format: (v) => `${v.toFixed(0)}%`,
            items: macroetapas.map((m) => {
                const pctFis = num(m.percentual_fisico_etapa);
                const pctFin =
                    m.percentual_financeiro_etapa !== undefined
                        ? num(m.percentual_financeiro_etapa)
                        : m.valor_contratado_etapa && num(m.valor_contratado_etapa) > 0
                          ? ((num(m.valor_medido_anterior_etapa) + num(m.valor_medido_atual_etapa)) /
                                num(m.valor_contratado_etapa)) *
                            100
                          : 0;
                const valBar = pctFis > 0 ? pctFis : pctFin;
                const avisoSemLocais =
                    m.divergencia_fisico_financeira || m.tem_locais_aferidos === false
                        ? " [DIVERG.: sem locais em campo]"
                        : "";
                return {
                    label: m.etapa_nome,
                    value: Math.min(100, valBar),
                    formatted: `Campo ${pctFis.toFixed(1)}% | EAP ${pctFin.toFixed(1)}%${avisoSemLocais}`,
                    color: m.divergencia_fisico_financeira
                        ? "#B91C1C"
                        : pctFis >= 100
                          ? "#15803D"
                          : valBar > 0
                            ? "#C59B3E"
                            : "#64748B",
                };
            }),
        });
    }

    if (opcoes.graficosCapturados && opcoes.graficosCapturados.length > 0) {
        for (let i = 0; i < opcoes.graficosCapturados.length; i += 1) {
            const g = opcoes.graficosCapturados[i];
            flow.add({
                id: `bm-chart-dom-${i}`,
                kind: "chart",
                title: g.titulo,
                subtitle: g.subtitulo,
                source: g.fonte,
                layout: opcoes.graficosCapturados.length > 1 ? "half" : "full",
                image: g.image,
            });
        }
    }

    // 4. Planilha EAP Completa & Termos Aditivos
    flow.nextPage("Planilha Orçamentária (EAP) e Aditivos");

    let saldoTotalValor = 0;
    const linhasEap = itens.map((it, idx) => {
        const saldoQtd = num(it.saldo_restante);
        const unitComBdi = num(it.valor_unitario_snapshot);
        const saldoValor =
            it.saldo_restante_valor !== undefined
                ? num(it.saldo_restante_valor)
                : saldoQtd * unitComBdi;
        saldoTotalValor += saldoValor;

        return [
            `${idx + 1}. ${it.descricao_item}${it.etapa_nome ? `\n[${it.etapa_nome}]` : ""}`,
            it.unidade,
            formatarMoedaDecimal(it.valor_unitario_snapshot),
            num(it.quantidade_contratada).toLocaleString("pt-BR", { maximumFractionDigits: 2 }),
            num(it.quantidade_acumulada_anterior).toLocaleString("pt-BR", { maximumFractionDigits: 2 }),
            num(it.quantidade_medida).toLocaleString("pt-BR", { maximumFractionDigits: 2 }),
            `${saldoQtd.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}\n${formatarMoedaDecimal(saldoValor.toFixed(2))}`,
            formatarMoedaDecimal(it.valor_liquido_item),
        ];
    });
    linhasEap.push([
        `TOTAL (${itens.length} itens • ${contrato.percentual_executado}% exec.)`,
        "-",
        "-",
        "-",
        "-",
        "-",
        formatarMoedaDecimal(saldoTotalValor.toFixed(2)),
        formatarMoedaDecimal(contrato.valor_medido_atual),
    ]);

    const chunksEap = tableBlock(
        {
            id: "bm-tabela-eap",
            kind: "table",
            title: `Planilha Item a Item — ${bmLabel}`,
            subtitle: `Unitário c/ BDI (${contrato.bdi_padrao}%), quantidades contratada/anterior/atual, saldo remanescente (qtd e R$) e medido líquido`,
            source: "Planilha Contratual EAP",
            layout: "full",
            columns: [
                { label: "Item / Macroetapa", align: "left", minWidth: 112, wrap: true },
                { label: "Un.", align: "center", minWidth: 24, noEllipsize: true },
                { label: "Unit. c/ BDI", align: "right", minWidth: 50, noEllipsize: true },
                { label: "Contr.", align: "right", minWidth: 38, noEllipsize: true },
                { label: "Ant.", align: "right", minWidth: 36, noEllipsize: true },
                { label: "Atual", align: "right", minWidth: 36, noEllipsize: true },
                { label: "Saldo (Qtd / R$)", align: "right", minWidth: 64, wrap: true, noEllipsize: true },
                { label: "Medido c/ BDI", align: "right", minWidth: 60, noEllipsize: true },
            ],
            highlightLastRow: true,
        },
        linhasEap,
        14,
    );
    chunksEap.forEach((sec) => flow.add(sec, "Planilha Orçamentária (EAP) e Aditivos"));

    if (aditivos.length > 0) {
        const valorOriginalFmt = formatarMoedaDecimal(
            contrato.valor_original ?? contrato.valor_total,
        );
        const valorAtualizadoFmt = formatarMoedaDecimal(contrato.valor_total);
        const impactoTotal = aditivos.reduce(
            (acc, a) => acc + num(a.impacto_financeiro),
            0,
        );

        flow.add({
            id: "bm-aditivos",
            kind: "table",
            title: "Termos Aditivos de Escopo, Quantitativos e Impacto Global",
            subtitle: `Contrato original: ${valorOriginalFmt} -> Aditivos: ${formatarMoedaDecimal(impactoTotal.toFixed(2))} -> Valor atualizado: ${valorAtualizadoFmt}`,
            source: "Gestão de Aditivos Constructo",
            layout: "full",
            columns: [
                { label: "Termo", align: "left", minWidth: 54, noEllipsize: true },
                { label: "Item Contratual", align: "left", minWidth: 96, wrap: true },
                { label: "Delta Qtd", align: "right", minWidth: 46, noEllipsize: true },
                { label: "Impacto (R$)", align: "right", minWidth: 62, noEllipsize: true },
                { label: "Justificativa", align: "left", minWidth: 112, wrap: true },
                { label: "Data", align: "center", minWidth: 52, noEllipsize: true },
            ],
            rows: aditivos.map((a) => {
                const deltaStr =
                    num(a.delta_quantidade) >= 0
                        ? `+${num(a.delta_quantidade).toLocaleString("pt-BR")} ${a.unidade ?? ""}`.trim()
                        : `${num(a.delta_quantidade).toLocaleString("pt-BR")} ${a.unidade ?? ""}`.trim();
                const impactoStr = a.impacto_financeiro !== undefined
                    ? `${num(a.impacto_financeiro) >= 0 ? "+" : ""}${formatarMoedaDecimal(a.impacto_financeiro)}`
                    : "Incorporado";
                return [
                    a.numero_termo,
                    a.item_descricao,
                    deltaStr,
                    impactoStr,
                    a.justificativa,
                    formatarDataPt(a.criado_em),
                ];
            }),
        });
    }

    // 5. Lastro Físico (Marcos + Protocolos de Qualidade)
    flow.nextPage("Lastro Físico e Protocolos FVS");

    if (protocolos.length > 0) {
        flow.add({
            id: "bm-protocolos",
            kind: "table",
            title: "Conformidade de Protocolos de Inspeção (FVS)",
            subtitle: "Checklist técnico obrigatório e evidências fotográficas vinculadas aos marcos",
            source: "Engenharia de Qualidade & Protocolos",
            layout: "full",
            columns: [
                { label: "Protocolo", align: "left", minWidth: 105, wrap: true },
                { label: "Macroetapa / Marco", align: "left", minWidth: 105, wrap: true },
                { label: "Fotos", align: "center", minWidth: 40, noEllipsize: true },
                { label: "Checklist", align: "center", minWidth: 46, noEllipsize: true },
                { label: "Situação", align: "center", minWidth: 58, noEllipsize: true },
            ],
            rows: protocolos.map((p) => [
                p.protocolo_nome,
                `${p.etapa_nome} • ${p.marco_nome}`,
                `${p.evidencias_registradas}/${p.quantidade_minima}`,
                `${p.itens_obrigatorios_atendidos}/${p.itens_obrigatorios_total}`,
                p.atendido ? "CONFORME" : "PENDENTE",
            ]),
        });
    } else {
        flow.add({
            id: "bm-protocolos-na",
            kind: "notes",
            title: "Protocolos de Qualidade e Inspeção (FVS)",
            subtitle: "Critério de obrigatoriedade de checklists de campo para as macroetapas medidas",
            layout: "full",
            items: [
                {
                    title: "Status de Protocolos FVS no Escopo",
                    badge: "NÃO APLICÁVEL",
                    tone: "alerta",
                    body: "Nenhum protocolo FVS obrigatório foi cadastrado ou exigido para os marcos das macroetapas medidas neste contrato. Recomenda-se registrar justificativa técnica ou cadastrar FVS caso o serviço exija inspeção formal.",
                },
            ],
        });
    }

    const linhasMarcos = macroetapas.flatMap((m) =>
        m.marcos.map((mk) => [
            m.etapa_nome,
            mk.marco_nome,
            mk.total_locais > 0
                ? `${mk.concluidos}/${mk.total_locais} locais`
                : "0/0 (Sem locais)",
            `${mk.em_andamento}`,
            `${num(mk.percentual_concluido).toFixed(0)}%`,
        ]),
    );
    if (linhasMarcos.length > 0) {
        tableBlock(
            {
                id: "bm-marcos",
                kind: "table",
                title: "Avanço Físico por Marco Construtivo",
                subtitle: "Detalhamento de frentes de serviço concluídas e em andamento em campo",
                source: "Acompanhamento de Campo",
                layout: "full",
                columns: [
                    { label: "Macroetapa", align: "left", minWidth: 96, wrap: true },
                    { label: "Marco", align: "left", minWidth: 118, wrap: true },
                    { label: "Locais Concl.", align: "center", minWidth: 66, noEllipsize: true },
                    { label: "Andam.", align: "center", minWidth: 42, noEllipsize: true },
                    { label: "% Concl.", align: "right", minWidth: 46, noEllipsize: true },
                ],
            },
            linhasMarcos,
            16,
        ).forEach((sec) => flow.add(sec, "Lastro Físico e Protocolos FVS"));
    }

    // 6. Anexo Fotográfico de Campo
    const evidenciasImagem = evidencias.filter(
        (ev) => Boolean(ev.arquivo_url) && ehUrlImagem(ev.arquivo_url),
    );
    const galeriaObraImagem = galeriaObra.filter(
        (ev) => Boolean(ev.arquivo_url) && ehUrlImagem(ev.arquivo_url),
    );

    if (evidenciasImagem.length > 0) {
        const fotos: PhotoEvidenceItem[] = evidenciasImagem.slice(0, 18).map((ev) => ({
            url: resolverUrlEvidencia(ev.arquivo_url),
            badge: ev.anterior_ao_contrato
                ? "ANTERIOR AO CONTRATO"
                : ev.na_competencia
                  ? "Na competência"
                  : "Histórica (escopo)",
            title: `${ev.etapa_nome} • ${ev.marco_nome}`,
            subtitle: ev.descricao_tecnica || ev.item_protocolo_nome || "Registro fotográfico de campo",
            meta: `${ev.local_nome} • ${ev.responsavel_nome} • ${formatarDataHoraPt(ev.capturado_em)}`,
        }));

        const porPagina = 6;
        for (let i = 0; i < fotos.length; i += porPagina) {
            flow.nextPage("Anexo Fotográfico e Evidências");
            flow.add({
                id: `bm-fotos-${i / porPagina + 1}`,
                kind: "photos",
                title:
                    i === 0
                        ? `Anexo Fotográfico Comprobatório (${fotos.length} registros)`
                        : "Anexo Fotográfico Comprobatório (continuação)",
                subtitle: `Registros visuais vinculados exclusivamente às macroetapas do contrato (${competenciaLabel})`,
                source: "Registros de Campo Constructo",
                layout: "full",
                columns: 2,
                items: fotos.slice(i, i + porPagina),
            });
        }
    } else {
        const fotosGeraisObra: PhotoEvidenceItem[] =
            galeriaObraImagem.length > 0
                ? galeriaObraImagem.slice(0, 6).map((ev) => ({
                      url: resolverUrlEvidencia(ev.arquivo_url),
                      badge: "REGISTRO DA OBRA",
                      title: `${ev.etapa_nome} • ${ev.marco_nome}`,
                      subtitle:
                          ev.descricao_tecnica ||
                          ev.item_protocolo_nome ||
                          "Registro visual do empreendimento (outra frente/etapa)",
                      meta: `${ev.local_nome} • ${ev.responsavel_nome} • ${formatarDataHoraPt(ev.capturado_em)}`,
                  }))
                : [
                      (() => {
                          const fotoEstagio = resolverFotoEstagioAtualObra({
                              empreendimentoId: empreendimento.id,
                              capaUrl: empreendimento.capa_url,
                          });
                          return {
                              url: fotoEstagio.url,
                              badge:
                                  fotoEstagio.origem === "capa"
                                      ? "CAPA DA OBRA"
                                      : "PANORAMA DA OBRA",
                              title: empreendimento.nome,
                              subtitle:
                                  fotoEstagio.legenda ??
                                  "Panorama visual representativo do empreendimento",
                              meta: `${empreendimento.cidade_uf ?? empreendimento.endereco ?? "Obra em acompanhamento"} • Status: ${empreendimento.status}`,
                          };
                      })(),
                  ];

        flow.nextPage("Registro Visual da Obra");
        flow.add({
            id: "bm-fotos-obra-1",
            kind: "photos",
            title: "Registro Visual do Empreendimento (Fora do Escopo Medido)",
            subtitle:
                galeriaObraImagem.length > 0
                    ? `Sem fotos vinculadas às macroetapas deste contrato — exibindo ${fotosGeraisObra.length} registro(s) geral(is) da obra para contextualização`
                    : "Sem evidências fotográficas vinculadas às macroetapas deste contrato — exibindo registro visual do empreendimento",
            source: "Registros Gerais da Obra • Constructo",
            layout: "full",
            columns: 2,
            items: fotosGeraisObra,
        });
    }

    // 7. Conciliação Financeira do Contrato, Timeline e Homologação
    flow.nextPage("Conciliação Contratual e Homologação");

    flow.add({
        id: "bm-conciliacao-contrato",
        kind: "facts",
        title: "Conciliação Financeira Específica do Contrato",
        subtitle: "Consolidado exclusivo do contrato (saldos, aditivos, reajustes, retenções e NF)",
        source: "Contratos & Medições Constructo",
        layout: "full",
        columns: 3,
        items: [
            {
                label: "Contrato Original",
                value: formatarMoedaDecimal(contrato.valor_original ?? contrato.valor_total),
            },
            {
                label: "Aditivos Acumulados",
                value: formatarMoedaDecimal(contrato.valor_aditivos ?? "0.00"),
            },
            {
                label: "Contrato Atualizado",
                value: formatarMoedaDecimal(contrato.valor_total),
            },
            {
                label: "Retenções Acum.",
                value: formatarMoedaDecimal(contrato.retencao_acumulada ?? boletim.valor_retencao),
            },
            {
                label: "Reajustes Acum.",
                value: formatarMoedaDecimal(contrato.reajuste_acumulado ?? boletim.valor_reajuste),
            },
            {
                label: "Faturamento / NF",
                value: boletim.numero_nota_fiscal ?? "Aguardando NF",
                hint: boletim.faturado_em
                    ? `Faturado em ${formatarDataHoraPt(boletim.faturado_em)}`
                    : `Glosas acumuladas: ${formatarMoedaDecimal(contrato.glosa_acumulada ?? boletim.valor_glosa)}`,
            },
        ],
    });

    if (lancamentos.length > 0) {
        tableBlock(
            {
                id: "bm-lancamentos",
                kind: "table",
                title: "Lançamentos Financeiros Vinculados ao Contrato",
                subtitle: "Movimentações financeiras associadas diretamente a este contrato",
                source: "Módulo Financeiro / Contratos",
                layout: "full",
                columns: [
                    { label: "Comp.", align: "center", minWidth: 48, noEllipsize: true },
                    { label: "Descrição", align: "left", minWidth: 120, wrap: true },
                    { label: "Categoria DRE", align: "left", minWidth: 88, wrap: true },
                    { label: "Status", align: "center", minWidth: 50, noEllipsize: true },
                    { label: "Valor", align: "right", minWidth: 66, noEllipsize: true },
                ],
            },
            lancamentos.slice(0, 24).map((l) => [
                formatarCompetenciaMMYYYY(l.competencia),
                l.descricao,
                l.categoria_dre.replace(/_/g, " "),
                l.status,
                formatarMoedaDecimal(l.valor),
            ]),
            12,
        ).forEach((sec) => flow.add(sec, "Conciliação Contratual e Homologação"));
    }

    if (historico.length > 0) {
        flow.add({
            id: "bm-timeline",
            kind: "table",
            title: "Trilha de Auditoria e Eventos do Boletim",
            subtitle: "Registro cronológico completo de abertura, campo, aprovação e faturamento",
            source: "Trilha de Auditoria",
            layout: "full",
            columns: [
                { label: "Data / Hora", align: "left", minWidth: 86, noEllipsize: true },
                { label: "Evento", align: "left", minWidth: 96, wrap: true },
                { label: "Responsável", align: "left", minWidth: 74, wrap: true },
                { label: "Detalhamento", align: "left", minWidth: 120, wrap: true },
            ],
            rows: historico.slice(0, 12).map((h) => [
                formatarDataHoraPt(h.data_hora),
                h.titulo,
                h.responsavel ?? "Sistema",
                h.detalhe ?? "-",
            ]),
        });
    }

    flow.add({
        id: "bm-assinaturas",
        kind: "signatures",
        title: "Quadro de Responsáveis Técnicos e Homologação",
        subtitle: "Assinaturas, registro profissional, data/hora e status formal do boletim",
        layout: "full",
        items: [
            {
                role: "Engenharia de Campo / Vistoria",
                name: evidencias[0]?.responsavel_nome ?? "Responsável Técnico de Campo",
                credential: "Registro Profissional (CREA/CAU): conferir cadastro",
                signedAt: evidencias[0]
                    ? formatarDataHoraPt(evidencias[0].capturado_em)
                    : undefined,
                status: `${evidencias.length} evidência(s) no escopo`,
            },
            {
                role: "Contratada — Responsável Técnico",
                name: contrato.contratado.nome_fantasia || contrato.contratado.razao_social,
                credential: `CNPJ ${formatarCnpj(contrato.contratado.cnpj)}`,
                signedAt: formatarDataHoraPt(boletim.criado_em),
                status: `Solicitação ${bmLabel}`,
            },
            {
                role: "Contratante — Fiscalização / Gestor",
                name: contrato.contratante.nome_fantasia || contrato.contratante.razao_social,
                credential: `CNPJ ${formatarCnpj(contrato.contratante.cnpj)}`,
                signedAt: boletim.aprovado_em
                    ? formatarDataHoraPt(boletim.aprovado_em)
                    : undefined,
                status: boletim.aprovado_em
                    ? "Homologado pela Gestão"
                    : "Aguardando aprovação formal",
            },
            {
                role: "Controladoria Financeira",
                name: empreendimento.construtora_nome || "Controladoria Constructo",
                credential: boletim.numero_nota_fiscal
                    ? `NF-e ${boletim.numero_nota_fiscal}`
                    : "Liberação Financeira",
                signedAt: boletim.faturado_em
                    ? formatarDataHoraPt(boletim.faturado_em)
                    : undefined,
                status: boletim.faturado_em
                    ? "Faturado e conciliado"
                    : statusLabel,
            },
        ],
    });

    const checksOk = auditoria.verificacoes.filter((v) => v.aprovado).length;
    const evidenciasFoto = evidenciasImagem[0];
    const fotoGaleria = galeriaObraImagem[0];

    const secPages = flow.build();
    return {
        filename: `dossie-${bmLabel.toLowerCase()}-${slugArquivo(empreendimento.nome)}.pdf`,
        palette: CONSTRUCTO_PALETTES.dossie,
        requireAllPhotos: evidenciasImagem.length > 0,
        cover: {
            module: "Boletim de Medição • Dossiê de Auditoria",
            title: `Boletim de Medição ${bmLabel}`,
            subtitle: `${empreendimento.nome} • ${contrato.objeto} • Contratada: ${contrato.contratado.razao_social}`,
            tag: `${statusLabel.toUpperCase()} • ${competenciaLabel}`,
            period: `Valor Global Contratual: ${formatarMoedaDecimal(contrato.valor_total)} • Execução: ${contrato.percentual_executado}%`,
            photoCaption: evidenciasFoto
                ? `${empreendimento.nome} — ${evidenciasFoto.etapa_nome}`
                : fotoGaleria
                  ? `${empreendimento.nome} — ${fotoGaleria.etapa_nome}`
                  : empreendimento.nome,
            stats: [
                {
                    label: "Valor Líquido",
                    value: formatarMoedaDecimal(boletim.valor_liquido),
                },
                {
                    label: "Valor Bruto",
                    value: formatarMoedaDecimal(boletim.valor_bruto),
                },
                {
                    label: "Avanço Contrato",
                    value: `${contrato.percentual_executado}%`,
                },
                {
                    label: "Auditoria",
                    value: `${rotuloAuditoriaBadge} (${checksOk}/${auditoria.verificacoes.length})`,
                },
            ],
        },
        pages: secPages,
        backCover: {
            module: "Rastreabilidade Documental • Constructo",
            title: `Dossiê ${bmLabel} — ${empreendimento.nome}`,
            subtitle: "Parâmetros contratuais e auditoria consolidada no momento da emissão.",
            generatedAt: geradoEm,
            filters: [
                { label: "Empreendimento", value: empreendimento.nome },
                { label: "Contrato", value: contrato.objeto },
                { label: "Contratada", value: `${contrato.contratado.razao_social} (${formatarCnpj(contrato.contratado.cnpj)})` },
                { label: "Competência / Status", value: `${competenciaLabel} • ${statusLabel}` },
                { label: "Auditoria Técnica", value: `${auditoria.status_geral} (${checksOk}/${auditoria.verificacoes.length} critérios aprovados)` },
                { label: "Escopo do Dossiê", value: `${itens.length} itens EAP • ${evidencias.length} evidências • ${protocolos.length} protocolos` },
            ],
        },
        sources: [
            "Módulo Contratos & Medições",
            "Taxonomia & Marcos Físicos",
            "Protocolos FVS",
            "Financeiro & DRE",
        ],
        filterSummary: `${empreendimento.nome} • ${contrato.objeto} • ${bmLabel} (${competenciaLabel})`,
    };
}

export interface EntradaRelatorioPainelObra {
    empreendimento: Empreendimento;
    progresso: ProgressoEmpreendimento | null;
    dre: DreEmpreendimento | null;
    evolucao: EvolucaoMensalItem[];
    contratos: ContratoResumo[];
    boletins: BoletimMedicao[];
    regime: RegimeFinanceiro;
    etapaFiltroNome: string;
    contratoFiltroNome: string;
    fotosObra?: PhotoEvidenceItem[];
    graficosCapturados?: Array<{
        titulo: string;
        subtitulo?: string;
        fonte?: string;
        image: ChartImage;
    }>;
}

/**
 * Monta o relatório PDF executivo do Painel Analítico da Obra preservando o recorte ativo
 * (Regime contábil, filtro de Macroetapa e filtro de Contrato), gráficos vetoriais e DRE.
 */
export function buildPainelObraReport(
    input: EntradaRelatorioPainelObra,
): RelatorioSpec {
    const {
        empreendimento,
        progresso,
        dre,
        evolucao,
        contratos,
        boletins,
        regime,
        etapaFiltroNome,
        contratoFiltroNome,
        fotosObra,
    } = input;

    const regimeLabel = regime === "competencia" ? "Competência" : "Caixa";
    const pctFisico = Math.max(
        0,
        Math.min(100, Math.round(num(progresso?.percentual_fisico ?? progresso?.percentual))),
    );
    const filtroEtapaAtivo = etapaFiltroNome !== "Todas as macroetapas";
    const custoTotal = filtroEtapaAtivo
        ? progresso?.valor_medido ?? "0"
        : dre?.kpis.custo_total ?? progresso?.valor_medido ?? "0";
    const receitaLiquida = dre?.kpis.receita_liquida ?? "0";
    const resultadoLiquido = dre?.kpis.resultado_liquido ?? "0";
    const margem = dre?.kpis.margem_liquida_percentual ?? "0";

    const flow = new PageFlow("Indicadores Executivos e Composições");

    // 1. Highlight Executivo
    flow.add({
        id: "painel-highlight",
        kind: "highlight",
        title: `Desempenho Consolidado — ${empreendimento.nome}`,
        subtitle: `Regime: ${regimeLabel} • Macroetapa: ${etapaFiltroNome} • Contrato: ${contratoFiltroNome}`,
        source: "Módulo de Engenharia & DRE Constructo",
        layout: "full",
        data: {
            label: "Avanço Físico Global da Obra",
            value: `${pctFisico}%`,
            note: `${progresso?.concluidos ?? 0} de ${progresso?.total ?? 0} marcos concluídos • ${contratos.length} contrato(s) e ${boletins.length} boletim(ns) no recorte${filtroEtapaAtivo ? " (Receita/Margem refletem DRE do contrato/obra)" : ""}`,
            breakdown: [
                {
                    label: "Custo / Executado",
                    value: formatarMoedaDecimal(custoTotal),
                    color: "#D97706",
                },
                {
                    label: "Receita Líquida",
                    value: formatarMoedaDecimal(receitaLiquida),
                    color: "#0284C7",
                },
                {
                    label: "Resultado Líquido",
                    value: formatarMoedaDecimal(resultadoLiquido),
                    color: num(resultadoLiquido) >= 0 ? "#15803D" : "#B91C1C",
                },
                {
                    label: "Margem Líquida",
                    value: `${num(margem).toFixed(1)}%`,
                    color: "#0F766E",
                },
            ],
        },
    });

    // Composição DRE + Marcos por Status
    const linhasCusto = (dre?.linhas ?? []).filter(
        (l) =>
            (l.tipo_linha === "CUSTO" ||
                l.tipo_linha === "DESPESA" ||
                l.tipo_linha === "DEDUCAO") &&
            num(l.valor) !== 0,
    );
    if (linhasCusto.length > 0) {
        flow.add({
            id: "painel-comp-dre",
            kind: "composition",
            title: "Composição de Custos e Despesas (DRE)",
            subtitle: `Distribuição proporcional sob o regime de ${regimeLabel}`,
            source: "Módulo Financeiro / DRE",
            layout: "half",
            format: formatarMoedaCurta,
            segments: linhasCusto.map((l, idx) => ({
                label: l.nome
                    .replace(/^\([+-=]\)\s*/, "")
                    .replace(/^Custos Diretos — /, "")
                    .split(" (")[0],
                value: Math.abs(num(l.valor)),
                formatted: formatarMoedaDecimal(String(Math.abs(num(l.valor)).toFixed(2))),
                color: CORES_DRE[idx % CORES_DRE.length],
            })),
        });
    }

    const macroetapas = progresso?.macroetapas ?? [];
    if (macroetapas.length > 0) {
        const conc = macroetapas.reduce((a, e) => a + e.concluidos, 0);
        const andam = macroetapas.reduce((a, e) => a + e.em_andamento, 0);
        const naoInic = macroetapas.reduce((a, e) => a + e.nao_iniciados, 0);

        flow.add({
            id: "painel-comp-marcos",
            kind: "composition",
            title: "Situação dos Marcos Construtivos",
            subtitle: "Distribuição das entregas físicas por etapa de execução",
            source: "Acompanhamento de Campo",
            layout: linhasCusto.length > 0 ? "half" : "full",
            format: (v) => `${Math.round(v)} marcos`,
            segments: [
                { label: "Concluídos", value: conc, formatted: `${conc}`, color: "#15803D" },
                { label: "Em andamento", value: andam, formatted: `${andam}`, color: "#D97706" },
                { label: "Não iniciados", value: naoInic, formatted: `${naoInic}`, color: "#64748B" },
            ],
        });
    }

    // 2. Séries Temporais e Comparativos
    flow.nextPage("Evolução Financeira e Macroetapas");

    if (evolucao.length > 0) {
        flow.add({
            id: "painel-fluxo-mensal",
            kind: "columns",
            title: "Fluxo Mensal — Entradas vs Saídas",
            subtitle: `Série histórica mensal no regime de ${regimeLabel}`,
            source: "Módulo Financeiro Constructo",
            layout: "half",
            unit: "Entradas",
            secondaryLabel: "Saídas",
            color: "#15803D",
            secondaryColor: "#D97706",
            format: formatarMoedaCurta,
            points: evolucao.map((item) => ({
                label: formatarCompetenciaCurta(item.competencia),
                value: num(item.entradas),
                secondary: num(item.saidas),
            })),
        });

        flow.add({
            id: "painel-saldo-acum",
            kind: "line",
            title: "Curva de Saldo Acumulado",
            subtitle: "Evolução acumulada de caixa / competência do empreendimento",
            source: "Módulo Financeiro Constructo",
            layout: "half",
            unit: "Saldo Acumulado",
            color: "#0F766E",
            baseline: 0,
            baselineLabel: "Equilíbrio (R$ 0)",
            format: formatarMoedaCurta,
            points: evolucao.map((item) => ({
                label: formatarCompetenciaCurta(item.competencia),
                value: num(item.saldo_acumulado),
            })),
        });
    }

    if (macroetapas.length > 0) {
        flow.add({
            id: "painel-ranking-valor",
            kind: "ranking",
            title: "Macroetapas por Volume Financeiro Medido",
            subtitle: "Ranking decrescente de valor medido acumulado",
            source: "Boletins de Medição + EAP",
            layout: "half",
            color: "#C59B3E",
            format: formatarMoedaCurta,
            items: [...macroetapas]
                .sort((a, b) => num(b.valor_medido) - num(a.valor_medido))
                .slice(0, 8)
                .map((m) => ({
                    label: m.nome,
                    value: num(m.valor_medido),
                    formatted: formatarMoedaDecimal(m.valor_medido),
                    color: "#C59B3E",
                })),
        });

        flow.add({
            id: "painel-bars-avanco",
            kind: "bars",
            title: "Progresso Físico por Macroetapa (%)",
            subtitle: "Comparativo percentual de execução no recorte",
            source: "Taxonomia Constructo",
            layout: "half",
            format: (v) => `${v.toFixed(0)}%`,
            items: [...macroetapas]
                .sort(
                    (a, b) =>
                        num(b.percentual_fisico ?? b.percentual) -
                        num(a.percentual_fisico ?? a.percentual),
                )
                .slice(0, 8)
                .map((m) => {
                    const pct = Math.max(
                        0,
                        Math.min(100, num(m.percentual_fisico ?? m.percentual)),
                    );
                    return {
                        label: m.nome,
                        value: pct,
                        formatted: `${pct.toFixed(0)}%`,
                        color: pct >= 100 ? "#15803D" : pct > 0 ? "#D97706" : "#64748B",
                    };
                }),
        });
    }

    // Gráficos SVG capturados em tema claro se passados
    if (input.graficosCapturados && input.graficosCapturados.length > 0) {
        flow.nextPage("Gráficos Analíticos Renderizados");
        input.graficosCapturados.forEach((g, idx) => {
            flow.add({
                id: `painel-chart-${idx}`,
                kind: "chart",
                title: g.titulo,
                subtitle: g.subtitulo,
                source: g.fonte,
                layout: input.graficosCapturados!.length > 1 ? "half" : "full",
                image: g.image,
            });
        });
    }

    // 3. Contratos, Boletins & DRE Gerencial
    flow.nextPage("Contratos, Medições e DRE");

    if (contratos.length > 0) {
        const statusMedidos = new Set<StatusBoletim>(["APROVADO", "FATURADO", "ESTORNADO"]);
        const medidoPorContrato = new Map<string, number>();
        for (const b of boletins) {
            if (!statusMedidos.has(b.status)) continue;
            medidoPorContrato.set(
                b.contrato_id,
                (medidoPorContrato.get(b.contrato_id) ?? 0) + (num(b.valor_bruto) - num(b.valor_glosa)),
            );
        }

        flow.add({
            id: "painel-tabela-contratos",
            kind: "table",
            title: "Carteira de Contratos da Obra",
            subtitle: "Posição contratual, contratada e avanço apurado via boletins de medição",
            source: "Módulo Contratos",
            layout: "full",
            columns: [
                { label: "Objeto / Contrato", align: "left", minWidth: 120, wrap: true },
                { label: "Contratada", align: "left", minWidth: 80, wrap: true },
                { label: "Status", align: "center", minWidth: 48, noEllipsize: true },
                { label: "Valor Global", align: "right", minWidth: 68, noEllipsize: true },
                { label: "Medido (BMs)", align: "right", minWidth: 68, noEllipsize: true },
                { label: "% Exec.", align: "right", minWidth: 44, noEllipsize: true },
            ],
            rows: contratos.map((c) => {
                const totalCtr = Math.max(0, num(c.valor_total));
                const medidoCtr = Math.max(0, medidoPorContrato.get(c.id) ?? 0);
                const pctCtr = totalCtr > 0 ? Math.min(100, (medidoCtr / totalCtr) * 100) : 0;
                return [
                    c.objeto,
                    c.contratado.nome_fantasia,
                    c.status.toUpperCase(),
                    formatarMoedaDecimal(c.valor_total),
                    formatarMoedaDecimal(medidoCtr.toFixed(2)),
                    `${pctCtr.toFixed(1)}%`,
                ];
            }),
        });
    }

    if (boletins.length > 0) {
        tableBlock(
            {
                id: "painel-tabela-boletins",
                kind: "table",
                title: "Boletins de Medição do Recorte",
                subtitle: "Relação consolidada de medições emitidas e seus valores líquidos",
                source: "Módulo de Medições",
                layout: "full",
                columns: [
                    { label: "Boletim", align: "left", minWidth: 50, noEllipsize: true },
                    { label: "Competência", align: "center", minWidth: 60, noEllipsize: true },
                    { label: "Status", align: "center", minWidth: 64, noEllipsize: true },
                    { label: "Valor Bruto", align: "right", minWidth: 72, noEllipsize: true },
                    { label: "Valor Líquido", align: "right", minWidth: 72, noEllipsize: true },
                ],
            },
            boletins.map((b) => [
                numeroBm(b.numero_sequencial),
                formatarCompetenciaMMYYYY(b.competencia),
                ROTULO_STATUS_BOLETIM[b.status] ?? b.status,
                formatarMoedaDecimal(b.valor_bruto),
                formatarMoedaDecimal(b.valor_liquido),
            ]),
            14,
        ).forEach((sec) => flow.add(sec, "Contratos, Medições e DRE"));
    }

    if (dre && dre.linhas.length > 0) {
        tableBlock(
            {
                id: "painel-tabela-dre",
                kind: "table",
                title: `Demonstrativo de Resultado (DRE — Regime de ${regimeLabel})`,
                subtitle: "Linhas contábeis consolidadas com Análise Vertical (% AV)",
                source: "Módulo Financeiro Constructo",
                layout: "full",
                columns: [
                    { label: "Código", align: "left", minWidth: 46, noEllipsize: true },
                    { label: "Conta Gerencial", align: "left", minWidth: 170, wrap: true },
                    { label: "Valor (R$)", align: "right", minWidth: 78, noEllipsize: true },
                    { label: "% AV", align: "right", minWidth: 48, noEllipsize: true },
                ],
                highlightLastRow: true,
            },
            dre.linhas.map((l) => [
                l.codigo,
                `${"  ".repeat(Math.max(0, l.nivel - 1))}${l.nome}`,
                formatarMoedaDecimal(l.valor),
                `${num(l.percentual_av).toFixed(1)}%`,
            ]),
            20,
        ).forEach((sec) => flow.add(sec, "Contratos, Medições e DRE"));
    }

    if (fotosObra && fotosObra.length > 0) {
        flow.nextPage("Registro Fotográfico da Obra");
        flow.add({
            id: "painel-fotos-obra",
            kind: "photos",
            title: `Registro Fotográfico da Obra (${Math.min(6, fotosObra.length)} registros)`,
            subtitle: "Acompanhamento visual recente das frentes de serviço e marcos da obra",
            source: "Diário Visual Constructo",
            layout: "full",
            columns: 2,
            items: fotosObra.slice(0, 6),
        });
    }

    const geradoEm = new Date().toLocaleString("pt-BR");
    const filtrosTexto = `Regime: ${regimeLabel} • Macroetapa: ${etapaFiltroNome} • Contrato: ${contratoFiltroNome}`;

    return {
        filename: `relatorio-painel-${slugArquivo(empreendimento.nome)}.pdf`,
        palette: CONSTRUCTO_PALETTES.painel,
        cover: {
            module: "Painel Analítico da Obra • Constructo",
            title: `Painel — ${empreendimento.nome}`,
            subtitle: `Consolidado físico-financeiro, contratos, boletins de medição e DRE (${contratos.length} contrato(s), ${boletins.length} boletins e ${progresso?.total ?? 0} marcos).`,
            tag: `REGIME DE ${regimeLabel.toUpperCase()}`,
            period: empreendimento.endereco ?? "Obra em acompanhamento contínuo",
            photoCaption: empreendimento.nome,
            stats: [
                { label: "Avanço Físico", value: `${pctFisico}%` },
                { label: "Custo Executado", value: formatarMoedaCurta(num(custoTotal)) },
                { label: "Receita Líquida", value: formatarMoedaCurta(num(receitaLiquida)) },
                { label: "Margem Líquida", value: `${num(margem).toFixed(1)}%` },
            ],
        },
        pages: flow.build(),
        backCover: {
            module: "Parâmetros e Filtros Aplicados",
            title: `Relatório Gerencial — ${empreendimento.nome}`,
            subtitle: "Este relatório reflete os dados filtrados na tela do Painel Analítico.",
            generatedAt: geradoEm,
            filters: [
                { label: "Empreendimento", value: empreendimento.nome },
                { label: "Regime Contábil", value: regimeLabel },
                { label: "Filtro Macroetapa", value: etapaFiltroNome },
                { label: "Filtro Contrato", value: contratoFiltroNome },
                { label: "Base Consultada", value: `${contratos.length} contrato(s) • ${boletins.length} boletins • ${macroetapas.length} macroetapas` },
            ],
        },
        sources: [
            "Painel Analítico Constructo",
            "Contratos & Medições",
            "Taxonomia Física",
            `DRE (${regimeLabel})`,
        ],
        filterSummary: filtrosTexto,
    };
}

export interface DocumentoSimplesPdfInput {
    id: string;
    categoriaEtiqueta: string;
    titulo: string;
    subtitulo: string;
    dataExibicao: string;
    detalheMeta: string;
    descricaoCompleta: string;
    empreendimentoNome: string;
}

/** Gera ficha PDF institucional enxuta para contratos ou protocolos selecionados na Biblioteca. */
export function buildDocumentoBibliotecaReport(
    doc: DocumentoSimplesPdfInput,
): RelatorioSpec {
    const flow = new PageFlow("Ficha Técnica Documental");
    flow.add({
        id: "doc-ficha",
        kind: "facts",
        title: doc.titulo,
        subtitle: doc.subtitulo,
        source: "Acervo Documental Constructo",
        layout: "full",
        columns: 2,
        items: [
            { label: "Empreendimento", value: doc.empreendimentoNome },
            { label: "Categoria", value: doc.categoriaEtiqueta },
            { label: "Competência / Data", value: doc.dataExibicao },
            { label: "Referência / Escopo", value: doc.detalheMeta },
        ],
    });
    flow.add({
        id: "doc-descricao",
        kind: "notes",
        title: "Detalhamento e Conteúdo Técnico",
        layout: "full",
        items: [
            {
                title: doc.subtitulo,
                badge: doc.categoriaEtiqueta,
                tone: "padrao",
                body: doc.descricaoCompleta,
            },
        ],
    });

    return {
        filename: `${slugArquivo(doc.id)}-${slugArquivo(doc.empreendimentoNome)}.pdf`,
        palette: CONSTRUCTO_PALETTES.painel,
        cover: {
            module: `Acervo Documental • ${doc.categoriaEtiqueta}`,
            title: doc.titulo,
            subtitle: `${doc.empreendimentoNome} — ${doc.subtitulo}`,
            tag: doc.categoriaEtiqueta,
            period: doc.dataExibicao,
            stats: [
                { label: "Documento", value: doc.categoriaEtiqueta },
                { label: "Referência", value: doc.dataExibicao },
            ],
        },
        pages: flow.build(),
        sources: ["Biblioteca de Documentos Constructo"],
        filterSummary: `${doc.empreendimentoNome} • ${doc.titulo}`,
    };
}

/** Exporta utilitário de formatação reutilizado em testes. */
export const formatarCompetenciaResumoPdf = formatarCompetenciaCurta;
export const formatarCompactoPdf = formatCompactNumber;
export const COR_PDF_TEXTO_PADRAO = INK.text;
