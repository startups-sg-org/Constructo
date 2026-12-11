import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { Empreendimento } from "@constructo/shared";
import {
    Bar,
    BarChart,
    CartesianGrid,
    Legend,
    Line,
    LineChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

import BarraFiltrosRetratil, {
    type FiltroChipAtivo,
} from "../../../componentes/observatorio/BarraFiltrosRetratil";
import CabecalhoPainelObservatorio from "../../../componentes/observatorio/CabecalhoPainelObservatorio";
import CardAnalitico from "../../../componentes/observatorio/CardAnalitico";
import {
    BarrasHorizontaisRanking,
    DonutCalloutSvg,
    RankingLollipop,
    SparklineArea,
    type ItemDonutCallout,
    type ItemRankingBarra,
} from "../../../componentes/observatorio/GraficosObservatorio";
import { PROGRESS_UPDATED_EVENT } from "../../../componentes/ProgressOverview/ProgressOverview";
import {
    formatarMoedaDecimal,
    listarBoletinsMedicao,
    listarContratosEmpreendimento,
    obterProgressoEmpreendimento,
    type BoletimMedicao,
    type ContratoResumo,
    type ProgressoEmpreendimento,
    type StatusBoletim,
} from "../../../features/contratos/contratos.service";
import type { FotoEstagioObra } from "../../../features/empreendimentos/resolverFotoEstagioObra";
import { ehUrlImagem, resolverUrlEvidencia } from "../../../features/evidencias/evidencias.service";
import type { Taxonomia } from "../../../features/empreendimentos/empreendimentos.service";
import {
    formatarCompetenciaCurta,
    formatarCompetenciaMMYYYY,
    obterDreEmpreendimento,
    obterEvolucaoMensal,
    type DreEmpreendimento,
    type EvolucaoMensalItem,
    type RegimeFinanceiro,
} from "../../../features/financeiro/financeiro.service";
import { buildPainelObraReport } from "../../../features/relatorios/constructoReports";
import { useGeradorRelatorioPdf } from "../../../features/relatorios/pdfGenerator";
import { formatarDataCaptura } from "../../evidencias/evidenciaFormatters";
import type { Evidencia } from "../../evidencias/types";
import type { ResumoEstrutura } from "./visaoGeral.types";

type PainelAnaliticoObraProps = {
    empreendimento: Empreendimento;
    fotoEstagio?: FotoEstagioObra | null;
    evidencias?: Evidencia[];
    progresso: ProgressoEmpreendimento | null;
    resumoEstrutura: ResumoEstrutura | null;
    taxonomia: Taxonomia | null;
    dreInicial: DreEmpreendimento | null;
    evolucaoInicial: EvolucaoMensalItem[];
    onIrParaObra: () => void;
    onIrParaDocumentos: () => void;
};

const CORES_DRE = [
    "#F97316",
    "#38BDF8",
    "#2DD4BF",
    "#D8B673",
    "#94A3B8",
    "#8B5CF6",
] as const;

const ROTULOS_STATUS_BOLETIM: Record<StatusBoletim, string> = {
    RASCUNHO: "Rascunho",
    EM_ANALISE: "Em análise",
    APROVADO: "Aprovado",
    FATURADO: "Faturado",
    ESTORNADO: "Estornado",
};

const CORES_STATUS_CONTRATO: Record<ContratoResumo["status"], string> = {
    ativo: "#22C55E",
    finalizado: "#38BDF8",
    inativo: "#F59E0B",
};

function formatarEixoBRL(valor: number): string {
    const abs = Math.abs(valor);
    const sinal = valor < 0 ? "-" : "";
    if (abs >= 1_000_000) return `${sinal}R$ ${(abs / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${sinal}R$ ${(abs / 1_000).toFixed(0)}k`;
    return `${sinal}R$ ${abs.toFixed(0)}`;
}

export default function PainelAnaliticoObra({
    empreendimento,
    fotoEstagio = null,
    evidencias = [],
    progresso,
    resumoEstrutura,
    taxonomia,
    dreInicial,
    evolucaoInicial,
    onIrParaObra,
    onIrParaDocumentos,
}: PainelAnaliticoObraProps) {
    const [filtrosAbertos, setFiltrosAbertos] = useState(false);
    const [regime, setRegime] = useState<RegimeFinanceiro>("competencia");
    const [etapaFiltro, setEtapaFiltro] = useState<string>("TODAS");
    const [contratoFiltro, setContratoFiltro] = useState<string>("TODOS");

    const [drePorFiltro, setDrePorFiltro] = useState<Record<string, DreEmpreendimento>>({});
    const [evolucaoPorFiltro, setEvolucaoPorFiltro] = useState<
        Record<string, EvolucaoMensalItem[]>
    >({});
    const [progressoPorContrato, setProgressoPorContrato] = useState<
        Record<string, ProgressoEmpreendimento>
    >({});
    const [versaoRecarga, setVersaoRecarga] = useState(0);
    const [contratos, setContratos] = useState<ContratoResumo[]>([]);
    const [boletins, setBoletins] = useState<BoletimMedicao[]>([]);
    const { gerando: gerandoPdf, baixarPdf } = useGeradorRelatorioPdf();

    const contratoSelecionadoId = contratoFiltro !== "TODOS" ? contratoFiltro : null;
    const chaveFinanceira = `${versaoRecarga}:${regime}:${contratoSelecionadoId ?? "TODOS"}`;
    const usandoBaseInicial =
        versaoRecarga === 0 && regime === "competencia" && contratoSelecionadoId === null;

    const progressoAtivo = contratoSelecionadoId
        ? (progressoPorContrato[`${versaoRecarga}:${contratoSelecionadoId}`] ?? progresso)
        : progresso;
    const dre = drePorFiltro[chaveFinanceira] ?? (usandoBaseInicial ? dreInicial : null);
    const evolucao = useMemo(
        () =>
            evolucaoPorFiltro[chaveFinanceira] ?? (usandoBaseInicial ? evolucaoInicial : []),
        [evolucaoInicial, evolucaoPorFiltro, chaveFinanceira, usandoBaseInicial],
    );

    useEffect(() => {
        const aoAtualizar = () => setVersaoRecarga((v) => v + 1);
        window.addEventListener(PROGRESS_UPDATED_EVENT, aoAtualizar);
        return () => window.removeEventListener(PROGRESS_UPDATED_EVENT, aoAtualizar);
    }, []);

    useEffect(() => {
        const controller = new AbortController();

        obterDreEmpreendimento(
            empreendimento.id,
            regime,
            null,
            { signal: controller.signal },
            contratoSelecionadoId,
        )
            .then((dados) => {
                if (!controller.signal.aborted) {
                    setDrePorFiltro((atual) => ({ ...atual, [chaveFinanceira]: dados }));
                }
            })
            .catch(() => undefined);

        obterEvolucaoMensal(
            empreendimento.id,
            regime,
            { signal: controller.signal },
            contratoSelecionadoId,
        )
            .then((dados) => {
                if (!controller.signal.aborted) {
                    setEvolucaoPorFiltro((atual) => ({ ...atual, [chaveFinanceira]: dados }));
                }
            })
            .catch(() => undefined);

        if (contratoSelecionadoId) {
            const chaveContrato = `${versaoRecarga}:${contratoSelecionadoId}`;
            obterProgressoEmpreendimento(
                empreendimento.id,
                { signal: controller.signal },
                contratoSelecionadoId,
            )
                .then((dados) => {
                    if (!controller.signal.aborted) {
                        setProgressoPorContrato((atual) => ({ ...atual, [chaveContrato]: dados }));
                    }
                })
                .catch(() => undefined);
        }

        return () => controller.abort();
    }, [chaveFinanceira, contratoSelecionadoId, empreendimento.id, regime, versaoRecarga]);

    useEffect(() => {
        const controller = new AbortController();

        listarContratosEmpreendimento(empreendimento.id, { signal: controller.signal })
            .then(async (listaContratos) => {
                if (controller.signal.aborted) return;
                setContratos(listaContratos);

                if (listaContratos.length === 0) {
                    setBoletins([]);
                    return;
                }

                const resultados = await Promise.allSettled(
                    listaContratos.map((c) =>
                        listarBoletinsMedicao(c.id, { signal: controller.signal }),
                    ),
                );
                if (controller.signal.aborted) return;

                const todosBoletins = resultados.flatMap((res) =>
                    res.status === "fulfilled" ? res.value : [],
                );
                setBoletins(todosBoletins);
            })
            .catch(() => undefined);

        return () => controller.abort();
    }, [empreendimento.id, versaoRecarga]);

    const etapaFiltroEfetivo = useMemo(() => {
        if (etapaFiltro === "TODAS") return "TODAS";
        const lista = progressoAtivo?.macroetapas ?? [];
        if (lista.length === 0) return etapaFiltro;
        return lista.some((item) => String(item.etapa_id) === etapaFiltro)
            ? etapaFiltro
            : "TODAS";
    }, [etapaFiltro, progressoAtivo?.macroetapas]);

    const macroetapasFiltradas = useMemo(() => {
        const lista = progressoAtivo?.macroetapas ?? [];
        if (etapaFiltroEfetivo === "TODAS") return lista;
        return lista.filter((item) => String(item.etapa_id) === etapaFiltroEfetivo);
    }, [etapaFiltroEfetivo, progressoAtivo?.macroetapas]);

    const contratosFiltrados = useMemo(() => {
        if (contratoFiltro === "TODOS") return contratos;
        return contratos.filter((c) => c.id === contratoFiltro);
    }, [contratoFiltro, contratos]);

    const boletinsFiltrados = useMemo(() => {
        if (contratoFiltro === "TODOS") return boletins;
        return boletins.filter((b) => b.contrato_id === contratoFiltro);
    }, [boletins, contratoFiltro]);

    const chipsAtivos = useMemo<FiltroChipAtivo[]>(() => {
        const chips: FiltroChipAtivo[] = [
            {
                id: "regime",
                rotulo: `Regime: ${regime === "competencia" ? "Competência" : "Caixa"}`,
            },
        ];

        if (etapaFiltroEfetivo !== "TODAS") {
            const etapa = (progressoAtivo?.macroetapas ?? []).find(
                (item) => String(item.etapa_id) === etapaFiltroEfetivo,
            );
            chips.push({
                id: "etapa",
                rotulo: `Macroetapa: ${etapa?.nome ?? etapaFiltroEfetivo}`,
                aoRemover: () => setEtapaFiltro("TODAS"),
            });
        }

        if (contratoFiltro !== "TODOS") {
            const contrato = contratos.find((c) => c.id === contratoFiltro);
            chips.push({
                id: "contrato",
                rotulo: `Contrato: ${contrato?.objeto ?? contratoFiltro}`,
                aoRemover: () => setContratoFiltro("TODOS"),
            });
        }

        return chips;
    }, [contratoFiltro, contratos, etapaFiltroEfetivo, progressoAtivo?.macroetapas, regime]);

    const filtroEtapaAtivo = etapaFiltroEfetivo !== "TODAS";
    const totalMarcos = filtroEtapaAtivo
        ? macroetapasFiltradas.reduce((acc, item) => acc + item.total, 0)
        : (progressoAtivo?.total ?? 0);
    const marcosConcluidos = filtroEtapaAtivo
        ? macroetapasFiltradas.reduce((acc, item) => acc + item.concluidos, 0)
        : (progressoAtivo?.concluidos ?? 0);
    const pctFisicoRaw = filtroEtapaAtivo
        ? macroetapasFiltradas.length === 1
            ? Number(
                  macroetapasFiltradas[0].percentual_fisico ??
                      macroetapasFiltradas[0].percentual ??
                      0,
              )
            : totalMarcos > 0
              ? (marcosConcluidos / totalMarcos) * 100
              : 0
        : Number(progressoAtivo?.percentual_fisico ?? progressoAtivo?.percentual ?? 0);
    const pctFisico = Math.max(0, Math.min(100, Math.round(pctFisicoRaw)));

    const valorMedidoMacroetapas = macroetapasFiltradas.reduce(
        (acc, item) => acc + (Number(item.valor_medido) || 0),
        0,
    );
    const boletinsEstornadosIds = useMemo(() => {
        const ids = new Set<string>();
        for (const b of boletins) {
            for (const item of b.itens ?? []) {
                if (item.boletim_estornado_id) {
                    ids.add(item.boletim_estornado_id);
                }
            }
        }
        return ids;
    }, [boletins]);
    const valorMedidoBoletinsRecorte = boletinsFiltrados
        .filter((b) => {
            if (boletinsEstornadosIds.has(b.id) || b.status === "ESTORNADO") {
                return false;
            }
            return regime === "caixa"
                ? b.status === "FATURADO" && Boolean(b.faturado_em)
                : b.status === "APROVADO" || b.status === "FATURADO";
        })
        .reduce((acc, b) => acc + ((Number(b.valor_bruto) || 0) - (Number(b.valor_glosa) || 0)), 0);

    const custoDreNum = Number(dre?.kpis.custo_total ?? 0);
    const custoTotalNum = filtroEtapaAtivo
        ? valorMedidoMacroetapas
        : dre !== null
          ? regime === "caixa" || custoDreNum > 0
              ? custoDreNum
              : contratoSelecionadoId
                ? valorMedidoBoletinsRecorte
                : Number(progressoAtivo?.valor_medido ?? 0)
          : contratoSelecionadoId
            ? valorMedidoBoletinsRecorte
            : regime === "caixa"
              ? 0
              : Number(progressoAtivo?.valor_medido ?? 0);
    const valorExecutadoLabel = formatarMoedaDecimal(custoTotalNum.toFixed(2));

    const pontosSparklineSaidas = useMemo(
        () => evolucao.map((item) => Math.max(0, Number(item.saidas))),
        [evolucao],
    );

    const pontosSparklineAvanco = useMemo(() => {
        if (macroetapasFiltradas.length >= 2) {
            return macroetapasFiltradas.map((item) =>
                Number(item.percentual_fisico ?? item.percentual ?? 0),
            );
        }
        return pctFisico > 0 ? [0, pctFisico] : [];
    }, [macroetapasFiltradas, pctFisico]);

    // Linha 2 — Donut 1: Composição DRE
    const donutCustosDre = useMemo<ItemDonutCallout[]>(() => {
        const linhas = (dre?.linhas ?? []).filter(
            (l) =>
                (l.tipo_linha === "CUSTO" ||
                    l.tipo_linha === "DESPESA" ||
                    l.tipo_linha === "DEDUCAO") &&
                Number(l.valor) !== 0,
        );
        const totalAbs = linhas.reduce((acc, item) => acc + Math.abs(Number(item.valor)), 0);
        if (totalAbs <= 0) return [];

        return linhas.map((item, idx) => {
            const abs = Math.abs(Number(item.valor));
            return {
                rotulo: item.nome
                    .replace(/^\([+-=]\)\s*/, "")
                    .replace(/^Custos Diretos — /, "")
                    .split(" (")[0],
                valor: abs,
                percentual: Math.round((abs / totalAbs) * 100),
                cor: CORES_DRE[idx % CORES_DRE.length],
                valorFormatado: formatarMoedaDecimal(abs.toFixed(2)),
            };
        });
    }, [dre?.linhas]);

    // Linha 2 — Donut 2: Marcos por Status
    const donutMarcosStatus = useMemo<ItemDonutCallout[]>(() => {
        const concluidos = macroetapasFiltradas.reduce((acc, e) => acc + e.concluidos, 0);
        const andamento = macroetapasFiltradas.reduce((acc, e) => acc + e.em_andamento, 0);
        const naoIniciados = macroetapasFiltradas.reduce((acc, e) => acc + e.nao_iniciados, 0);
        const soma = concluidos + andamento + naoIniciados;
        if (soma <= 0) return [];

        return [
            {
                rotulo: "Concluídos",
                valor: concluidos,
                percentual: Math.round((concluidos / soma) * 100),
                cor: "#22C55E",
            },
            {
                rotulo: "Em andamento",
                valor: andamento,
                percentual: Math.round((andamento / soma) * 100),
                cor: "#F97316",
            },
            {
                rotulo: "Não iniciados",
                valor: naoIniciados,
                percentual: Math.round((naoIniciados / soma) * 100),
                cor: "#94A3B8",
            },
        ];
    }, [macroetapasFiltradas]);

    // Linha 3 e 4 — Séries temporais
    const serieFluxoMensal = useMemo(
        () =>
            evolucao.map((item) => ({
                mes: formatarCompetenciaCurta(item.competencia),
                entradas: Number(item.entradas),
                saidas: Number(item.saidas),
                saldoAcumulado: Number(item.saldo_acumulado),
            })),
        [evolucao],
    );

    const seriePorMacroetapa = useMemo(
        () =>
            macroetapasFiltradas.slice(0, 8).map((item) => ({
                nome: item.nome.length > 14 ? `${item.nome.slice(0, 12)}…` : item.nome,
                contratado: Number(item.valor_contratado),
                medido: Number(item.valor_medido),
            })),
        [macroetapasFiltradas],
    );

    // Linha 5 — Distribuição da Estrutura + Boletins por Status
    const donutEstrutura = useMemo<ItemDonutCallout[]>(() => {
        if (!resumoEstrutura) return [];
        const total =
            resumoEstrutura.torres +
            resumoEstrutura.pavimentos +
            resumoEstrutura.unidades;
        if (total <= 0) return [];
        return [
            {
                rotulo: "Torres / Blocos",
                valor: resumoEstrutura.torres,
                percentual: Math.round((resumoEstrutura.torres / total) * 100),
                cor: "#38BDF8",
            },
            {
                rotulo: "Pavimentos",
                valor: resumoEstrutura.pavimentos,
                percentual: Math.round((resumoEstrutura.pavimentos / total) * 100),
                cor: "#D8B673",
            },
            {
                rotulo: "Unidades",
                valor: resumoEstrutura.unidades,
                percentual: Math.round((resumoEstrutura.unidades / total) * 100),
                cor: "#2DD4BF",
            },
        ];
    }, [resumoEstrutura]);

    const serieStatusBoletins = useMemo(() => {
        const contagens: Record<StatusBoletim, number> = {
            FATURADO: 0,
            APROVADO: 0,
            EM_ANALISE: 0,
            RASCUNHO: 0,
            ESTORNADO: 0,
        };
        for (const b of boletinsFiltrados) {
            contagens[b.status] += 1;
        }
        const total = boletinsFiltrados.length || 1;
        return (Object.keys(contagens) as StatusBoletim[]).map((status) => ({
            status: ROTULOS_STATUS_BOLETIM[status],
            quantidade: contagens[status],
            participacao: Math.round((contagens[status] / total) * 100),
        }));
    }, [boletinsFiltrados]);

    // Linha 6 & 7 — Rankings
    const rankingLollipopMacroetapas = useMemo<ItemRankingBarra[]>(() => {
        return [...macroetapasFiltradas]
            .sort((a, b) => Number(b.valor_medido) - Number(a.valor_medido))
            .slice(0, 8)
            .map((etapa, _, arr) => {
                const max = Math.max(...arr.map((i) => Number(i.valor_medido)), 1);
                const val = Number(etapa.valor_medido);
                return {
                    id: etapa.etapa_id,
                    rotulo: etapa.nome,
                    valor: val,
                    valorFormatado: formatarMoedaDecimal(etapa.valor_medido),
                    percentualProporcional: (val / max) * 100,
                    cor: "#F97316",
                };
            });
    }, [macroetapasFiltradas]);

    const rankingAvancoMacroetapas = useMemo<ItemRankingBarra[]>(() => {
        return [...macroetapasFiltradas]
            .sort((a, b) => Number(b.percentual_fisico) - Number(a.percentual_fisico))
            .slice(0, 8)
            .map((etapa) => {
                const pct = Math.max(0, Math.min(100, Math.round(Number(etapa.percentual_fisico ?? etapa.percentual))));
                const cor = pct >= 100 ? "#22C55E" : pct > 0 ? "#F97316" : "#64748B";
                return {
                    id: etapa.etapa_id,
                    rotulo: etapa.nome,
                    valor: pct,
                    valorFormatado: `${pct}%`,
                    percentualProporcional: pct,
                    cor,
                };
            });
    }, [macroetapasFiltradas]);

    const rankingContratosStatus = useMemo<ItemRankingBarra[]>(() => {
        const sorted = [...contratosFiltrados].sort(
            (a, b) => Number(b.valor_total) - Number(a.valor_total),
        );
        const max = Math.max(...sorted.map((c) => Number(c.valor_total)), 1);
        return sorted.slice(0, 8).map((c) => ({
            id: c.id,
            rotulo: c.objeto,
            valor: Number(c.valor_total),
            valorFormatado: formatarMoedaDecimal(c.valor_total),
            percentualProporcional: (Number(c.valor_total) / max) * 100,
            cor: CORES_STATUS_CONTRATO[c.status],
            statusRotulo: c.status,
        }));
    }, [contratosFiltrados]);

    return (
        <div className="grid gap-5 pb-20">
            {/* 1. Barra de Filtros Retrátil (CIGMA) */}
            <BarraFiltrosRetratil
                quantidadeAplicada={chipsAtivos.length}
                resumoInline={`${regime === "competencia" ? "Competência" : "Caixa"} · ${contratosFiltrados.length} contrato(s) · ${macroetapasFiltradas.length} macroetapa(s)`}
                aberto={filtrosAbertos}
                onAlternar={() => setFiltrosAbertos((v) => !v)}
                onLimparTodos={() => {
                    setRegime("competencia");
                    setEtapaFiltro("TODAS");
                    setContratoFiltro("TODOS");
                }}
            >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className="grid gap-1 text-xs text-[var(--lp-text-muted)]">
                        Regime contábil
                        <select
                            value={regime}
                            onChange={(e) => setRegime(e.target.value as RegimeFinanceiro)}
                            className="h-9 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] px-3 text-xs text-[var(--lp-text-primary)]"
                        >
                            <option value="competencia">Regime de Competência</option>
                            <option value="caixa">Regime de Caixa</option>
                        </select>
                    </label>

                    <label className="grid gap-1 text-xs text-[var(--lp-text-muted)]">
                        Macroetapa
                        <select
                            value={etapaFiltroEfetivo}
                            onChange={(e) => setEtapaFiltro(e.target.value)}
                            className="h-9 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] px-3 text-xs text-[var(--lp-text-primary)]"
                        >
                            <option value="TODAS">Todas as macroetapas</option>
                            {(progressoAtivo?.macroetapas ?? taxonomia?.etapas?.map((e) => ({ etapa_id: e.id, nome: e.nome })) ?? []).map((etapa) => (
                                <option key={etapa.etapa_id} value={String(etapa.etapa_id)}>
                                    {etapa.nome}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="grid gap-1 text-xs text-[var(--lp-text-muted)]">
                        Contrato
                        <select
                            value={contratoFiltro}
                            onChange={(e) => setContratoFiltro(e.target.value)}
                            className="h-9 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] px-3 text-xs text-[var(--lp-text-primary)]"
                        >
                            <option value="TODOS">Todos os contratos</option>
                            {contratos.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.objeto}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
            </BarraFiltrosRetratil>

            {/* 2. Cabeçalho do Painel */}
            <CabecalhoPainelObservatorio
                eyebrow="Painel analítico da obra"
                titulo={`Painel — ${empreendimento.nome}`}
                subtitulo={`Base consultada: ${contratosFiltrados.length} contratos, ${boletinsFiltrados.length} boletins de medição e ${totalMarcos} marcos construtivos`}
                chipsAtivos={chipsAtivos}
                acoes={
                    <>
                        <button
                            type="button"
                            disabled={gerandoPdf}
                            onClick={() => {
                                const etapaNome =
                                    etapaFiltroEfetivo === "TODAS"
                                        ? "Todas as macroetapas"
                                        : ((progressoAtivo?.macroetapas ?? []).find(
                                              (e) => String(e.etapa_id) === etapaFiltroEfetivo,
                                          )?.nome ?? etapaFiltroEfetivo);
                                const contratoNome =
                                    contratoFiltro === "TODOS"
                                        ? "Todos os contratos"
                                        : (contratos.find((c) => c.id === contratoFiltro)
                                              ?.objeto ?? contratoFiltro);
                                const evidenciasImagem = evidencias.filter(
                                    (ev) => Boolean(ev.arquivo_url) && ehUrlImagem(ev.arquivo_url),
                                );
                                const fotosObra =
                                    evidenciasImagem.length > 0
                                        ? evidenciasImagem.slice(0, 6).map((ev) => ({
                                              url: resolverUrlEvidencia(ev.arquivo_url),
                                              badge: "CAMPO",
                                              title: ev.marco.nome,
                                              subtitle:
                                                  ev.descricao_tecnica ||
                                                  "Registro fotográfico de acompanhamento de obra",
                                              meta: `${ev.local_obra.nome} • ${ev.responsavel.nome} • ${formatarDataCaptura(ev.capturado_em)}`,
                                          }))
                                        : fotoEstagio
                                          ? [
                                                {
                                                    url: fotoEstagio.url,
                                                    badge:
                                                        fotoEstagio.origem === "capa"
                                                            ? "CAPA"
                                                            : "ESTÁGIO",
                                                    title: empreendimento.nome,
                                                    subtitle:
                                                        fotoEstagio.legenda ??
                                                        "Registro visual representativo da obra",
                                                    meta: `${empreendimento.endereco ?? "Empreendimento Constructo"} • Status: ${empreendimento.status}`,
                                                },
                                            ]
                                          : undefined;
                                void baixarPdf(
                                    () =>
                                        buildPainelObraReport({
                                            empreendimento,
                                            progresso: progressoAtivo
                                                ? {
                                                      ...progressoAtivo,
                                                      total: totalMarcos,
                                                      concluidos: marcosConcluidos,
                                                      percentual: pctFisico,
                                                      percentual_fisico: pctFisicoRaw.toFixed(2),
                                                      valor_medido: filtroEtapaAtivo
                                                          ? valorMedidoMacroetapas.toFixed(2)
                                                          : progressoAtivo.valor_medido,
                                                      macroetapas: macroetapasFiltradas,
                                                  }
                                                : null,
                                            dre,
                                            evolucao,
                                            contratos: contratosFiltrados,
                                            boletins: boletinsFiltrados,
                                            regime,
                                            etapaFiltroNome: etapaNome,
                                            contratoFiltroNome: contratoNome,
                                            fotosObra,
                                        }),
                                    {
                                        coverPhotoUrl: fotoEstagio?.url,
                                    },
                                );
                            }}
                            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-[#DC2626] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:cursor-wait disabled:opacity-65"
                        >
                            <i className="bi bi-file-earmark-pdf" aria-hidden="true" />
                            {gerandoPdf ? "Gerando PDF..." : "Baixar relatório (PDF)"}
                        </button>
                        <button
                            type="button"
                            onClick={onIrParaObra}
                            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] px-3.5 text-xs font-medium text-[var(--lp-text-primary)] transition-colors hover:border-[var(--lp-gold-border)] hover:bg-[var(--lp-surface-hover)]"
                        >
                            <span>&rarr; Ver Obra</span>
                        </button>
                    </>
                }
            />

            {/* 3. Grade Analítica Progressiva (2 Colunas — padrão CIGMA) */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* Print 1 Row 1: KPI Físico + KPI Financeiro com Sparkline */}
                <CardAnalitico
                    titulo="Avanço Físico Global"
                    fonte="Módulo de Engenharia e Taxonomia"
                >
                    <p className="text-3xl font-bold tracking-tight tabular-nums text-[var(--lp-text-primary)] sm:text-4xl">
                        {pctFisico}%
                    </p>
                    <p className="mt-1 text-xs text-[var(--lp-text-muted)]">
                        {marcosConcluidos} de {totalMarcos} marcos concluídos no recorte selecionado
                    </p>
                    <SparklineArea pontos={pontosSparklineAvanco} cor="#22C55E" />
                </CardAnalitico>

                <CardAnalitico
                    titulo="Desembolso e Custo Executado"
                    fonte="DRE Financeiro e Boletins de Medição"
                >
                    <div className="flex flex-wrap items-baseline gap-2">
                        <p className="text-3xl font-bold tracking-tight tabular-nums text-[var(--lp-text-primary)] sm:text-4xl">
                            {valorExecutadoLabel}
                        </p>
                        <span className="text-xs font-medium text-[var(--lp-text-muted)]">
                            ({regime === "competencia" ? "competência" : "caixa"})
                        </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--lp-text-muted)]">
                        Receita líquida: {formatarMoedaDecimal(dre?.kpis.receita_liquida ?? "0")} · Margem:{" "}
                        {dre?.kpis.margem_liquida_percentual ?? "0"}%
                        {filtroEtapaAtivo && " (DRE do contrato/obra)"}
                    </p>
                    <SparklineArea
                        pontos={pontosSparklineSaidas}
                        cor={custoTotalNum > 0 ? "#F97316" : "#D8B673"}
                    />
                </CardAnalitico>

                {/* Print 1 Row 2: 2 Donuts com Callout */}
                <CardAnalitico
                    titulo="Composição de Custos por Categoria (DRE)"
                    fonte="Módulo Financeiro — DRE da Obra"
                >
                    <DonutCalloutSvg
                        itens={donutCustosDre}
                        vazioMensagem="Nenhum lançamento ou medição contabilizada na DRE ainda."
                    />
                </CardAnalitico>

                <CardAnalitico
                    titulo="Marcos Construtivos por Status"
                    fonte="Taxonomia e Acompanhamento de Campo"
                >
                    <DonutCalloutSvg
                        itens={donutMarcosStatus}
                        vazioMensagem="Configure a taxonomia para acompanhar o status dos marcos."
                    />
                </CardAnalitico>

                {/* Print 2 Row 3: Orçado vs Medido por Macroetapa & Fluxo Mensal */}
                <CardAnalitico
                    titulo="Contratado vs. Medido por Macroetapa"
                    fonte="Contratos e Planilha Orçamentária (EAP)"
                >
                    {seriePorMacroetapa.length === 0 ? (
                        <p className="py-12 text-center text-xs text-[var(--lp-text-muted)]">
                            Sem macroetapas orçadas vinculadas até o momento.
                        </p>
                    ) : (
                        <div className="h-60 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={seriePorMacroetapa} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                                    <CartesianGrid stroke="var(--lp-border-soft)" strokeDasharray="3 3" vertical={false} />
                                    <XAxis
                                        dataKey="nome"
                                        tick={{ fill: "var(--lp-text-muted)", fontSize: 10 }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        tick={{ fill: "var(--lp-text-muted)", fontSize: 10 }}
                                        tickFormatter={formatarEixoBRL}
                                        axisLine={false}
                                        tickLine={false}
                                        width={62}
                                    />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: "var(--lp-surface)",
                                            borderColor: "var(--lp-border)",
                                            borderRadius: "10px",
                                            fontSize: "12px",
                                        }}
                                        formatter={(value) => formatarMoedaDecimal(String(value ?? 0))}
                                    />
                                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                                    <Bar dataKey="contratado" name="Contratado" fill="#D8B673" radius={[4, 4, 0, 0]} />
                                    <Bar dataKey="medido" name="Medido" fill="#2DD4BF" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </CardAnalitico>

                <CardAnalitico
                    titulo="Entradas vs. Saídas por Competência"
                    fonte="Módulo Financeiro"
                >
                    {serieFluxoMensal.length === 0 ? (
                        <p className="py-12 text-center text-xs text-[var(--lp-text-muted)]">
                            Sem movimentações mensais registradas neste regime.
                        </p>
                    ) : (
                        <div className="h-60 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={serieFluxoMensal} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                                    <CartesianGrid stroke="var(--lp-border-soft)" strokeDasharray="3 3" vertical={false} />
                                    <XAxis
                                        dataKey="mes"
                                        tick={{ fill: "var(--lp-text-muted)", fontSize: 10 }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        tick={{ fill: "var(--lp-text-muted)", fontSize: 10 }}
                                        tickFormatter={formatarEixoBRL}
                                        axisLine={false}
                                        tickLine={false}
                                        width={62}
                                    />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: "var(--lp-surface)",
                                            borderColor: "var(--lp-border)",
                                            borderRadius: "10px",
                                            fontSize: "12px",
                                        }}
                                        formatter={(value) => formatarMoedaDecimal(String(value ?? 0))}
                                    />
                                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                                    <Bar dataKey="entradas" name="Entradas" fill="#22C55E" radius={[4, 4, 0, 0]} />
                                    <Bar dataKey="saidas" name="Saídas" fill="#F97316" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </CardAnalitico>

                {/* Print 2 Row 4: 2 Gráficos de Linha Acumulada */}
                <CardAnalitico
                    titulo="Curva Mensal de Desembolso"
                    fonte="Módulo Financeiro — Regime selecionado"
                >
                    {serieFluxoMensal.length === 0 ? (
                        <p className="py-12 text-center text-xs text-[var(--lp-text-muted)]">
                            Aguardando lançamentos mensais para traçar a curva.
                        </p>
                    ) : (
                        <div className="h-56 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={serieFluxoMensal} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                                    <CartesianGrid stroke="var(--lp-border-soft)" strokeDasharray="3 3" vertical={false} />
                                    <XAxis
                                        dataKey="mes"
                                        tick={{ fill: "var(--lp-text-muted)", fontSize: 10 }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        tick={{ fill: "var(--lp-text-muted)", fontSize: 10 }}
                                        tickFormatter={formatarEixoBRL}
                                        axisLine={false}
                                        tickLine={false}
                                        width={62}
                                    />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: "var(--lp-surface)",
                                            borderColor: "var(--lp-border)",
                                            borderRadius: "10px",
                                            fontSize: "12px",
                                        }}
                                        formatter={(value) => formatarMoedaDecimal(String(value ?? 0))}
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="saidas"
                                        name="Desembolso"
                                        stroke="#F97316"
                                        strokeWidth={2.4}
                                        dot={{ r: 3, fill: "#F97316" }}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </CardAnalitico>

                <CardAnalitico
                    titulo="Saldo Acumulado por Mês"
                    fonte="Módulo Financeiro — Fluxo Consolidado"
                >
                    {serieFluxoMensal.length === 0 ? (
                        <p className="py-12 text-center text-xs text-[var(--lp-text-muted)]">
                            Sem dados de saldo acumulado para exibir.
                        </p>
                    ) : (
                        <div className="h-56 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={serieFluxoMensal} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                                    <CartesianGrid stroke="var(--lp-border-soft)" strokeDasharray="3 3" vertical={false} />
                                    <XAxis
                                        dataKey="mes"
                                        tick={{ fill: "var(--lp-text-muted)", fontSize: 10 }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        tick={{ fill: "var(--lp-text-muted)", fontSize: 10 }}
                                        tickFormatter={formatarEixoBRL}
                                        axisLine={false}
                                        tickLine={false}
                                        width={62}
                                    />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: "var(--lp-surface)",
                                            borderColor: "var(--lp-border)",
                                            borderRadius: "10px",
                                            fontSize: "12px",
                                        }}
                                        formatter={(value) => formatarMoedaDecimal(String(value ?? 0))}
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="saldoAcumulado"
                                        name="Saldo acumulado"
                                        stroke="#2DD4BF"
                                        strokeWidth={2.4}
                                        dot={{ r: 3, fill: "#2DD4BF" }}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </CardAnalitico>

                {/* Print 3 Row 5: Estrutura física + Participação de Boletins por Status */}
                <CardAnalitico
                    titulo="Estrutura Física Cadastrada"
                    subtitulo="Proporção entre torres/blocos, pavimentos e unidades da obra."
                    fonte="Módulo de Estrutura Física"
                >
                    <DonutCalloutSvg
                        itens={donutEstrutura}
                        vazioMensagem="Nenhuma torre, pavimento ou unidade cadastrada ainda."
                    />
                </CardAnalitico>

                <CardAnalitico
                    titulo="Status dos Boletins de Medição"
                    subtitulo="Participação percentual dos boletins por etapa de aprovação e faturamento."
                    fonte="Módulo de Contratos e Medições"
                >
                    {boletinsFiltrados.length === 0 ? (
                        <p className="py-12 text-center text-xs text-[var(--lp-text-muted)]">
                            Nenhum boletim de medição emitido para os filtros selecionados.
                        </p>
                    ) : (
                        <div className="h-56 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={serieStatusBoletins} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                                    <CartesianGrid stroke="var(--lp-border-soft)" strokeDasharray="3 3" vertical={false} />
                                    <XAxis
                                        dataKey="status"
                                        tick={{ fill: "var(--lp-text-muted)", fontSize: 10 }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        tick={{ fill: "var(--lp-text-muted)", fontSize: 10 }}
                                        tickFormatter={(v) => `${v}%`}
                                        axisLine={false}
                                        tickLine={false}
                                        width={40}
                                    />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: "var(--lp-surface)",
                                            borderColor: "var(--lp-border)",
                                            borderRadius: "10px",
                                            fontSize: "12px",
                                        }}
                                        formatter={(value) => `${value}%`}
                                    />
                                    <Bar dataKey="participacao" name="Participação" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </CardAnalitico>

                {/* Print 4 & 5: Rankings Lollipop + Barras Horizontais com Status */}
                <CardAnalitico
                    titulo="Macroetapas com Maior Volume Medido"
                    fonte="Boletins de Medição / EAP"
                >
                    <RankingLollipop
                        itens={rankingLollipopMacroetapas}
                        vazioMensagem="Sem macroetapas com medição registrada."
                    />
                </CardAnalitico>

                <CardAnalitico
                    titulo="Contratos por Valor e Status"
                    notaRodape="A cor representa o estado vigente do contrato na obra."
                    fonte="Módulo de Contratos"
                >
                    <BarrasHorizontaisRanking
                        itens={rankingContratosStatus}
                        vazioMensagem="Nenhum contrato vinculado a este empreendimento."
                        legendaStatus={[
                            { rotulo: "Ativo", cor: "#22C55E" },
                            { rotulo: "Finalizado", cor: "#38BDF8" },
                            { rotulo: "Inativo", cor: "#F59E0B" },
                        ]}
                    />
                </CardAnalitico>

                <CardAnalitico
                    titulo="Avanço Físico por Macroetapa (%)"
                    notaRodape="Percentual calculado sobre os marcos concluídos em cada etapa."
                    fonte="Taxonomia e Campo"
                    className="lg:col-span-2"
                >
                    <BarrasHorizontaisRanking
                        itens={rankingAvancoMacroetapas}
                        vazioMensagem="Nenhuma macroetapa configurada."
                        legendaStatus={[
                            { rotulo: "Concluída (100%)", cor: "#22C55E" },
                            { rotulo: "Em execução", cor: "#F97316" },
                            { rotulo: "Não iniciada", cor: "#64748B" },
                        ]}
                    />
                </CardAnalitico>

                {/* Print 6: 2 Tabelas Top-N + 1 Tabela Full-Width */}
                <CardAnalitico
                    titulo="Ranking de Macroetapas"
                    fonte="Engenharia e Medições"
                >
                    {macroetapasFiltradas.length === 0 ? (
                        <p className="py-6 text-center text-xs text-[var(--lp-text-muted)]">
                            Sem macroetapas disponíveis.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-left text-xs">
                                <thead>
                                    <tr className="border-b border-[var(--lp-border)] text-[11px] uppercase tracking-wider text-[var(--lp-text-muted)]">
                                        <th className="py-2 pr-3 font-medium">Macroetapa</th>
                                        <th className="py-2 px-3 text-right font-medium">Físico</th>
                                        <th className="py-2 pl-3 text-right font-medium">Medido</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {macroetapasFiltradas.slice(0, 8).map((etapa) => (
                                        <tr
                                            key={etapa.etapa_id}
                                            className="border-b border-[var(--lp-border-soft)] last:border-b-0"
                                        >
                                            <td className="py-2.5 pr-3 font-medium text-[var(--lp-text-primary)]">
                                                {etapa.nome}
                                            </td>
                                            <td className="py-2.5 px-3 text-right tabular-nums text-[var(--lp-text-muted)]">
                                                {Math.round(Number(etapa.percentual_fisico ?? etapa.percentual))}%
                                            </td>
                                            <td className="py-2.5 pl-3 text-right font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                                {formatarMoedaDecimal(etapa.valor_medido)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardAnalitico>

                <CardAnalitico
                    titulo="Últimos Boletins de Medição"
                    acaoCabecalho={
                        <button
                            type="button"
                            onClick={onIrParaDocumentos}
                            className="cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium text-[var(--lp-gold-text)] hover:bg-[var(--lp-gold-soft)]"
                        >
                            Ver na biblioteca &rarr;
                        </button>
                    }
                    fonte="Módulo de Medições"
                >
                    {boletinsFiltrados.length === 0 ? (
                        <p className="py-6 text-center text-xs text-[var(--lp-text-muted)]">
                            Nenhum boletim emitido ainda.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-left text-xs">
                                <thead>
                                    <tr className="border-b border-[var(--lp-border)] text-[11px] uppercase tracking-wider text-[var(--lp-text-muted)]">
                                        <th className="py-2 pr-3 font-medium">Boletim</th>
                                        <th className="py-2 px-3 font-medium">Status</th>
                                        <th className="py-2 pl-3 text-right font-medium">Líquido</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {boletinsFiltrados.slice(0, 8).map((b) => (
                                        <tr
                                            key={b.id}
                                            className="border-b border-[var(--lp-border-soft)] last:border-b-0"
                                        >
                                            <td className="py-2.5 pr-3 font-medium text-[var(--lp-text-primary)]">
                                                <Link
                                                    to={`/admin/empreendimentos/${empreendimento.id}/contratos/${b.contrato_id}/medicoes/${b.id}`}
                                                    className="text-[var(--lp-gold-text)] no-underline hover:underline"
                                                >
                                                    BM Nº {String(b.numero_sequencial).padStart(2, "0")} ·{" "}
                                                    {formatarCompetenciaMMYYYY(b.competencia)}
                                                </Link>
                                            </td>
                                            <td className="py-2.5 px-3 text-[var(--lp-text-muted)]">
                                                {ROTULOS_STATUS_BOLETIM[b.status]}
                                            </td>
                                            <td className="py-2.5 pl-3 text-right font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                                {formatarMoedaDecimal(b.valor_liquido)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardAnalitico>

                {/* Tabela Full-Width: Classificação DRE */}
                <CardAnalitico
                    titulo="Classificação Financeira (DRE da Obra)"
                    fonte="Demonstração do Resultado do Exercício"
                    className="lg:col-span-2"
                >
                    {!dre || dre.linhas.length === 0 ? (
                        <p className="py-6 text-center text-xs text-[var(--lp-text-muted)]">
                            Nenhuma linha DRE apurada para este empreendimento.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-left text-xs">
                                <thead>
                                    <tr className="border-b border-[var(--lp-border)] text-[11px] uppercase tracking-wider text-[var(--lp-text-muted)]">
                                        <th className="py-2 pr-3 font-medium">Categoria / Linha</th>
                                        <th className="py-2 px-3 text-right font-medium">Valor (R$)</th>
                                        <th className="py-2 pl-3 text-right font-medium">Participação (% AV)</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {dre.linhas.map((linha) => {
                                        const destaque =
                                            linha.tipo_linha === "SUBTOTAL" ||
                                            linha.tipo_linha === "RESULTADO";
                                        return (
                                            <tr
                                                key={linha.codigo}
                                                className="border-b border-[var(--lp-border-soft)] last:border-b-0"
                                            >
                                                <td
                                                    className={
                                                        destaque
                                                            ? "py-2.5 pr-3 font-semibold text-[var(--lp-text-primary)]"
                                                            : "py-2.5 pr-3 text-[var(--lp-text-body)]"
                                                    }
                                                >
                                                    {linha.nome}
                                                </td>
                                                <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                                    {formatarMoedaDecimal(linha.valor)}
                                                </td>
                                                <td className="py-2.5 pl-3 text-right tabular-nums text-[var(--lp-text-muted)]">
                                                    {linha.percentual_av}%
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardAnalitico>
            </div>
        </div>
    );
}
