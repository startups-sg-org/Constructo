import type { Empreendimento } from "@constructo/shared";
import {
    CartesianGrid,
    Line,
    LineChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

import {
    formatarMoedaDecimal,
    type ProgressoEmpreendimento,
} from "../../../features/contratos/contratos.service";
import type { Taxonomia } from "../../../features/empreendimentos/empreendimentos.service";
import type { FotoEstagioObra } from "../../../features/empreendimentos/resolverFotoEstagioObra";
import {
    formatarCompetenciaCurta,
    type DreEmpreendimento,
    type EvolucaoMensalItem,
} from "../../../features/financeiro/financeiro.service";
import type { VitrineEmpreendimentoConfig } from "../../../features/vitrine/vitrine.service";
import { formatarDataEmpreendimento } from "./empreendimentoFormatters";
import type { ResumoEstrutura } from "./visaoGeral.types";

type PainelExecutivoObraProps = {
    empreendimento: Empreendimento;
    fotoEstagio: FotoEstagioObra;
    vitrine: VitrineEmpreendimentoConfig | null;
    progresso: ProgressoEmpreendimento | null;
    resumoEstrutura: ResumoEstrutura | null;
    taxonomia: Taxonomia | null;
    dre: DreEmpreendimento | null;
    evolucao: EvolucaoMensalItem[];
};

type FatiaDonut = {
    rotulo: string;
    valorNumerico: number;
    valorFormatado: string;
    percentual: number;
    cor: string;
};

const PALETA_DONUT = [
    "#F97316",
    "#94A3B8",
    "#2DD4BF",
    "#475569",
    "#38BDF8",
] as const;

function clampPct(valor: string | number | null | undefined): number {
    const num = Number(valor ?? 0);
    if (!Number.isFinite(num)) return 0;
    return Math.max(0, Math.min(100, Math.round(num)));
}

function formatarCompactoBRL(valorStr: string | number): string {
    const num = Number(valorStr);
    if (!Number.isFinite(num)) return "R$ 0";
    const abs = Math.abs(num);
    const sinal = num < 0 ? "-" : "";
    if (abs >= 1_000_000) {
        return `${sinal}R$ ${(abs / 1_000_000).toFixed(2).replace(".", ",")}M`;
    }
    if (abs >= 1_000) {
        return `${sinal}R$ ${(abs / 1_000).toFixed(1).replace(".", ",")}k`;
    }
    return formatarMoedaDecimal(num);
}

function formatarEixoLinha(valor: number, isMoeda: boolean): string {
    if (!isMoeda) return `${valor}%`;
    const abs = Math.abs(valor);
    const sinal = valor < 0 ? "-" : "";
    if (abs >= 1_000_000) {
        return `${sinal}R$ ${(abs / 1_000_000).toFixed(1)}M`;
    }
    if (abs >= 1_000) {
        return `${sinal}R$ ${(abs / 1_000).toFixed(0)}k`;
    }
    return `${sinal}R$ ${abs}`;
}

type TooltipLinhaProps = {
    active?: boolean;
    label?: string;
    payload?: Array<{ name?: string; value?: number; color?: string }>;
    isMoeda: boolean;
};

function TooltipFluxo({ active, label, payload, isMoeda }: TooltipLinhaProps) {
    if (!active || !payload || payload.length === 0) return null;

    return (
        <div className="rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] px-3 py-2 text-xs shadow-[var(--lp-dropdown-shadow)]">
            <p className="mb-1 font-semibold text-[var(--lp-text-primary)]">{label}</p>
            <div className="space-y-0.5">
                {payload.map((entry) => (
                    <div key={entry.name} className="flex items-center justify-between gap-4">
                        <span className="text-[var(--lp-text-muted)]">{entry.name}</span>
                        <span className="font-semibold tabular-nums text-[var(--lp-text-primary)]">
                            {isMoeda
                                ? formatarMoedaDecimal(entry.value ?? 0)
                                : `${entry.value ?? 0}%`}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}

/**
 * Composição inspirada no modelo executivo: coluna esquerda com título,
 * indicador principal, donut com porcentagens nas fatias e resumo numérico;
 * coluna direita com medidor semicircular aberto no topo e gráfico de linhas
 * translúcido na base, deixando o empreendimento em destaque no centro/direita.
 */
export default function PainelExecutivoObra({
    empreendimento,
    fotoEstagio,
    vitrine,
    progresso,
    resumoEstrutura,
    taxonomia,
    dre,
    evolucao,
}: PainelExecutivoObraProps) {
    const pctFisico = progresso ? clampPct(progresso.percentual_fisico) : null;
    const pctFinanceiro = progresso ? clampPct(progresso.percentual_financeiro) : null;

    const totalEtapas = taxonomia?.etapas?.length ?? 0;
    const totalMarcos = (taxonomia?.etapas ?? []).reduce(
        (acc, etapa) => acc + (etapa.marcos?.length ?? 0),
        0,
    );

    const linhasCustoDre = (dre?.linhas ?? []).filter(
        (linha) =>
            (linha.tipo_linha === "CUSTO" || linha.tipo_linha === "DESPESA") &&
            Math.abs(Number(linha.valor) || 0) > 0,
    );

    let fatiasDonut: FatiaDonut[] = [];
    let centroDonutValor = "0%";
    let centroDonutSub = "TOTAL";

    if (linhasCustoDre.length > 0) {
        const totalCustos = linhasCustoDre.reduce(
            (acc, linha) => acc + Math.abs(Number(linha.valor) || 0),
            0,
        );
        centroDonutValor = formatarCompactoBRL(totalCustos);
        centroDonutSub = "TOTAL";
        fatiasDonut = linhasCustoDre.slice(0, 5).map((linha, idx) => {
            const val = Math.abs(Number(linha.valor) || 0);
            return {
                rotulo: linha.nome
                    .replace(/^\([+-=]\)\s*/, "")
                    .replace(/^Custos Diretos — /, ""),
                valorNumerico: val,
                valorFormatado: formatarMoedaDecimal(val),
                percentual: totalCustos > 0 ? Math.round((val / totalCustos) * 100) : 0,
                cor: PALETA_DONUT[idx % PALETA_DONUT.length],
            };
        });
    } else if ((progresso?.macroetapas?.length ?? 0) > 0) {
        const etapasComContratado = progresso!.macroetapas.filter(
            (m) => (Number(m.valor_contratado) || 0) > 0,
        );
        if (etapasComContratado.length > 0) {
            const totalContratadoEtapas = etapasComContratado.reduce(
                (acc, m) => acc + (Number(m.valor_contratado) || 0),
                0,
            );
            if (totalContratadoEtapas > 0) {
                centroDonutValor = formatarCompactoBRL(totalContratadoEtapas);
                centroDonutSub = "TOTAL";
                fatiasDonut = etapasComContratado.slice(0, 5).map((m, idx) => {
                    const val = Number(m.valor_contratado) || 0;
                    return {
                        rotulo: m.nome,
                        valorNumerico: val,
                        valorFormatado: formatarMoedaDecimal(val),
                        percentual: Math.round((val / totalContratadoEtapas) * 100),
                        cor: PALETA_DONUT[idx % PALETA_DONUT.length],
                    };
                });
            }
        }
    }

    if (fatiasDonut.length === 0) {
        const exec = pctFisico ?? 0;
        const restante = Math.max(0, 100 - exec);
        centroDonutValor = `${exec}%`;
        centroDonutSub = "TOTAL";
        fatiasDonut = [
            {
                rotulo: "Executado (físico)",
                valorNumerico: exec || 1,
                valorFormatado: `${exec}%`,
                percentual: exec,
                cor: PALETA_DONUT[0],
            },
            {
                rotulo: "Saldo a executar",
                valorNumerico: restante || (exec === 0 ? 1 : 0),
                valorFormatado: `${restante}%`,
                percentual: restante,
                cor: PALETA_DONUT[3],
            },
        ];
    }

    const raioDonut = 45;
    const circunfDonut = 2 * Math.PI * raioDonut;
    const somaValoresDonut = fatiasDonut.reduce((acc, f) => acc + Math.max(0, f.valorNumerico), 0);
    const segmentosDonut = fatiasDonut.reduce<
        Array<
            FatiaDonut & {
                dash: number;
                offset: number;
                labelX: number;
                labelY: number;
            }
        >
    >((acc, fatia) => {
        const anterior = acc.at(-1);
        const acumuladoAnterior = anterior ? anterior.offset + anterior.dash : 0;
        const fracao = somaValoresDonut > 0 ? fatia.valorNumerico / somaValoresDonut : 0;
        const dash = fracao * circunfDonut;
        const midFracao = (acumuladoAnterior + dash / 2) / circunfDonut;
        const angulo = midFracao * 2 * Math.PI - Math.PI / 2;
        const labelX = 65 + raioDonut * Math.cos(angulo);
        const labelY = 65 + raioDonut * Math.sin(angulo);
        acc.push({ ...fatia, dash, offset: acumuladoAnterior, labelX, labelY });
        return acc;
    }, []);

    const temDreComMovimento = Boolean(
        dre &&
            (Number(dre.kpis.receita_liquida) !== 0 ||
                Number(dre.kpis.custo_total) !== 0 ||
                Number(dre.kpis.resultado_liquido) !== 0),
    );
    const temReceitaDre = Boolean(dre && Number(dre.kpis.receita_liquida) > 0);
    const margemValor = temReceitaDre
        ? Number(dre!.kpis.margem_liquida_percentual) || 0
        : pctFisico ?? 0;
    const margemClamped = Math.max(0, Math.min(100, margemValor));
    const raioSemi = 74;
    const circunfSemi = Math.PI * raioSemi;
    const preenchimentoSemi = (margemClamped / 100) * circunfSemi;

    const usaSerieMoeda = evolucao.length > 0;
    const dadosLinha = usaSerieMoeda
        ? evolucao.slice(-8).map((item) => ({
              nome: formatarCompetenciaCurta(item.competencia),
              Principal: Math.round(Number(item.entradas) || 0),
              Secundaria: Math.round(Number(item.saidas) || 0),
          }))
        : (progresso?.macroetapas ?? []).slice(0, 8).map((item) => ({
              nome: item.nome.length > 10 ? `${item.nome.slice(0, 9)}…` : item.nome,
              Principal: clampPct(item.percentual_fisico),
              Secundaria: clampPct(item.percentual_financeiro),
          }));

    const temCustoDre = temDreComMovimento && Number(dre?.kpis.custo_total ?? 0) > 0;
    const temMedido = Boolean(progresso && Number(progresso.valor_medido) > 0);
    const temContratado = Boolean(progresso && Number(progresso.valor_contratado) > 0);

    const valorHeroPrincipal = temCustoDre
        ? formatarMoedaDecimal(dre!.kpis.custo_total)
        : temMedido
          ? formatarMoedaDecimal(progresso!.valor_medido)
          : temContratado
            ? formatarMoedaDecimal(progresso!.valor_contratado)
            : `${pctFisico ?? 0}%`;

    const labelHeroPrincipal = temCustoDre
        ? "Custo Total Acumulado"
        : temMedido
          ? "Valor Medido Acumulado"
          : temContratado
            ? "Valor Total Contratado"
            : "Avanço Físico Global";

    return (
        <div
            aria-label="Panorama visual do empreendimento"
            className="grid grid-cols-1 items-stretch gap-6 py-1 lg:grid-cols-12"
        >
            {/* Coluna Esquerda (~42%): Título, valor principal, Donut e Resumo numérico */}
            <div className="flex flex-col justify-between gap-5 lg:col-span-5">
                <div>
                    <div className="flex flex-wrap items-center gap-2">
                        <h2
                            id="visao-geral-titulo"
                            className="m-0 font-[var(--font-luxury-display)] text-2xl font-bold uppercase tracking-[0.04em] text-[var(--lp-text-primary)] sm:text-[26px]"
                        >
                            Visão geral
                        </h2>
                        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--lp-gold-border)] bg-[var(--lp-gold-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--lp-gold-text)]">
                            <i className="bi bi-camera" aria-hidden="true" />
                            {fotoEstagio.origem === "evidencia"
                                ? "Foto do estágio atual"
                                : fotoEstagio.origem === "capa"
                                  ? "Imagem oficial"
                                  : "Panorama"}
                        </span>
                    </div>

                    <p className="mt-1 text-sm font-medium uppercase tracking-[0.06em] text-[var(--lp-text-body)]">
                        {empreendimento.nome}
                        {vitrine?.cidade_uf ? ` · ${vitrine.cidade_uf}` : ""}
                    </p>
                    <div className="mt-2 h-0.5 w-16 bg-[#F97316]" aria-hidden="true" />

                    <div className="mt-5">
                        <p className="text-xs font-medium text-[var(--lp-text-muted)]">
                            {labelHeroPrincipal}
                        </p>
                        <p className="mt-0.5 font-[var(--font-luxury-display)] text-3xl font-bold tabular-nums tracking-[-0.02em] text-[var(--lp-text-primary)] sm:text-[38px]">
                            {valorHeroPrincipal}
                        </p>
                        <p className="mt-1 text-xs text-[var(--lp-text-muted)]">
                            Atualizado em {formatarDataEmpreendimento(empreendimento.atualizado_em)}
                        </p>
                    </div>
                </div>

                {/* Donut Breakdown */}
                <div>
                    <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--lp-text-primary)]">
                        Distribuição da execução
                    </h3>
                    <div className="mt-3 flex flex-wrap items-center gap-5 sm:flex-nowrap">
                        <div className="relative h-44 w-44 shrink-0">
                            <svg
                                viewBox="0 0 130 130"
                                className="h-full w-full"
                                aria-hidden="true"
                            >
                                <g transform="rotate(-90 65 65)">
                                    <circle
                                        cx="65"
                                        cy="65"
                                        r={raioDonut}
                                        fill="none"
                                        stroke="var(--lp-border)"
                                        strokeWidth="22"
                                    />
                                    {segmentosDonut.map((seg) => (
                                        <circle
                                            key={seg.rotulo}
                                            cx="65"
                                            cy="65"
                                            r={raioDonut}
                                            fill="none"
                                            stroke={seg.cor}
                                            strokeWidth="22"
                                            strokeDasharray={`${seg.dash} ${circunfDonut}`}
                                            strokeDashoffset={-seg.offset}
                                        />
                                    ))}
                                </g>
                                {segmentosDonut.map((seg) =>
                                    seg.percentual >= 8 ? (
                                        <text
                                            key={`${seg.rotulo}-pct`}
                                            x={seg.labelX}
                                            y={seg.labelY}
                                            textAnchor="middle"
                                            dominantBaseline="central"
                                            fill="#FFFFFF"
                                            fontSize="8.5"
                                            fontWeight="700"
                                        >
                                            {seg.percentual}%
                                        </text>
                                    ) : null,
                                )}
                            </svg>
                            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
                                <span className="font-[var(--font-luxury-display)] text-sm font-bold tabular-nums text-[var(--lp-text-primary)]">
                                    {centroDonutValor}
                                </span>
                                <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--lp-text-muted)]">
                                    {centroDonutSub}
                                </span>
                            </div>
                        </div>

                        <ul className="m-0 grid min-w-0 flex-1 list-none gap-2.5 p-0 text-xs">
                            {fatiasDonut.map((fatia) => (
                                <li key={fatia.rotulo} className="flex items-start gap-2.5">
                                    <span
                                        className="mt-0.5 h-3 w-3 shrink-0 rounded-[2px]"
                                        style={{ backgroundColor: fatia.cor }}
                                        aria-hidden="true"
                                    />
                                    <div className="min-w-0 flex-1 leading-tight">
                                        <p className="truncate font-medium text-[var(--lp-text-primary)]">
                                            {fatia.rotulo}
                                        </p>
                                        <p className="mt-0.5 tabular-nums text-[var(--lp-text-muted)]">
                                            {fatia.valorFormatado}
                                        </p>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                {/* Resumo Numérico (compacto na base esquerda como JOB SUMMARY) */}
                <div className="obra-overview-glass max-w-[380px] rounded-lg border p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--lp-text-primary)]">
                        Resumo numérico da obra
                    </h3>
                    <dl className="mt-3 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-4">
                            <dt className="text-[var(--lp-text-muted)]">Valor contratado</dt>
                            <dd className="font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                {progresso
                                    ? formatarMoedaDecimal(progresso.valor_contratado)
                                    : "R$ 0,00"}
                            </dd>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                            <dt className="text-[var(--lp-text-muted)]">Valor medido</dt>
                            <dd className="font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                {progresso
                                    ? formatarMoedaDecimal(progresso.valor_medido)
                                    : "R$ 0,00"}
                            </dd>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                            <dt className="text-[var(--lp-text-muted)]">Receita líquida (DRE)</dt>
                            <dd className="font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                {dre ? formatarMoedaDecimal(dre.kpis.receita_liquida) : "—"}
                            </dd>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                            <dt className="text-[var(--lp-text-muted)]">Estrutura e etapas</dt>
                            <dd className="font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                {resumoEstrutura
                                    ? `${resumoEstrutura.torres}T · ${resumoEstrutura.pavimentos}P · ${resumoEstrutura.unidades} un.`
                                    : `${totalEtapas} etapas · ${totalMarcos} marcos`}
                            </dd>
                        </div>
                        <div className="flex items-center justify-between gap-4 border-t border-[var(--lp-border-soft)] pt-2">
                            <dt className="font-semibold text-[#F97316]">
                                {temDreComMovimento
                                    ? "Resultado líquido"
                                    : "Avanço físico / financeiro"}
                            </dt>
                            <dd className="font-bold tabular-nums text-[#F97316]">
                                {temDreComMovimento
                                    ? formatarMoedaDecimal(dre!.kpis.resultado_liquido)
                                    : `${pctFisico ?? 0}% / ${pctFinanceiro ?? 0}%`}
                            </dd>
                        </div>
                    </dl>
                </div>
            </div>

            {/* Coluna Direita (~58%): Espaço livre deixando a obra brilhar + Gauge superior direito + Gráfico inferior direito */}
            <div className="flex flex-col justify-between gap-6 lg:col-span-7 lg:pl-10">
                {/* Medidor semicircular aberto posicionado no quadrante superior direito sobre o prédio */}
                <div className="obra-overview-gauge flex flex-col items-center rounded-2xl px-6 py-4 lg:ml-auto lg:mt-6 lg:w-full lg:max-w-[340px]">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--lp-text-primary)]">
                        {temReceitaDre ? "Margem de lucro" : "Avanço físico global"}
                    </h3>

                    <div className="relative mt-3 flex w-full max-w-[230px] flex-col items-center">
                        <svg
                            viewBox="0 0 180 102"
                            className="w-full overflow-visible"
                            aria-hidden="true"
                        >
                            <path
                                d="M 16 90 A 74 74 0 0 1 164 90"
                                fill="none"
                                stroke="var(--lp-border)"
                                strokeWidth="15"
                                strokeLinecap="butt"
                            />
                            <path
                                d="M 16 90 A 74 74 0 0 1 164 90"
                                fill="none"
                                stroke="#2DD4BF"
                                strokeWidth="15"
                                strokeLinecap="butt"
                                strokeDasharray={`${preenchimentoSemi} ${circunfSemi}`}
                            />
                            {/* Detalhe laranja no início do arco como no modelo */}
                            <path
                                d="M 16 90 A 74 74 0 0 1 164 90"
                                fill="none"
                                stroke="#F97316"
                                strokeWidth="15"
                                strokeLinecap="butt"
                                strokeDasharray={`22 ${circunfSemi}`}
                            />
                        </svg>

                        <div className="-mt-11 text-center">
                            <p className="font-[var(--font-luxury-display)] text-3xl font-bold tabular-nums text-[var(--lp-text-primary)]">
                                {temReceitaDre
                                    ? `${dre!.kpis.margem_liquida_percentual}%`
                                    : `${pctFisico ?? 0}%`}
                            </p>
                            <p className="text-[11px] font-medium text-[var(--lp-text-muted)]">
                                {temReceitaDre
                                    ? "Margem líquida apurada"
                                    : "Progresso físico consolidado"}
                            </p>
                        </div>
                    </div>

                    <div className="mt-5 w-full max-w-[270px] space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-4">
                            <span className="inline-flex items-center gap-2 text-[var(--lp-text-primary)]">
                                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#2DD4BF]" />
                                {temDreComMovimento ? "Resultado líquido" : "Avanço físico"}
                            </span>
                            <span className="font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                {temDreComMovimento
                                    ? formatarMoedaDecimal(dre!.kpis.resultado_liquido)
                                    : `${pctFisico ?? 0}%`}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                            <span className="inline-flex items-center gap-2 text-[var(--lp-text-primary)]">
                                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#F97316]" />
                                Avanço financeiro
                            </span>
                            <span className="font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                {pctFinanceiro !== null ? `${pctFinanceiro}%` : "0%"}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Gráfico de linhas na base direita com transparência sutil deixando a foto visível atrás */}
                <section
                    aria-label="Projeção e evolução da obra"
                    className="obra-overview-chart-surface rounded-xl border p-4 sm:p-5 lg:ml-auto lg:w-full lg:max-w-[540px]"
                >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--lp-text-primary)]">
                            {usaSerieMoeda
                                ? "Evolução de fluxo financeiro"
                                : "Evolução por macroetapa"}
                        </h3>
                        <span className="text-[11px] text-[var(--lp-text-muted)]">
                            {usaSerieMoeda ? "Entradas vs. saídas" : "Físico vs. financeiro"}
                        </span>
                    </div>

                    {dadosLinha.length > 0 ? (
                        <div className="h-[175px] w-full min-w-0">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart
                                    data={dadosLinha}
                                    margin={{ top: 8, right: 10, left: -10, bottom: 0 }}
                                >
                                    <CartesianGrid
                                        strokeDasharray="3 3"
                                        stroke="var(--lp-border-soft)"
                                        vertical={false}
                                    />
                                    <XAxis
                                        dataKey="nome"
                                        tick={{ fill: "var(--lp-text-muted)", fontSize: 10 }}
                                        axisLine={{ stroke: "var(--lp-border)" }}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        domain={usaSerieMoeda ? ["auto", "auto"] : [0, 100]}
                                        tickFormatter={(v) => formatarEixoLinha(Number(v), usaSerieMoeda)}
                                        tick={{ fill: "var(--lp-text-muted)", fontSize: 10 }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <Tooltip content={<TooltipFluxo isMoeda={usaSerieMoeda} />} />
                                    <Line
                                        type="monotone"
                                        dataKey="Principal"
                                        name={usaSerieMoeda ? "Entradas" : "Físico"}
                                        stroke="#2DD4BF"
                                        strokeWidth={2.2}
                                        dot={{ r: 3, fill: "#2DD4BF" }}
                                        activeDot={{ r: 4.5 }}
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="Secundaria"
                                        name={usaSerieMoeda ? "Saídas" : "Financeiro"}
                                        stroke="#F97316"
                                        strokeWidth={2}
                                        strokeDasharray="5 5"
                                        dot={{ r: 2.5, fill: "#F97316" }}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    ) : (
                        <div className="grid gap-3 rounded-lg border border-[var(--lp-border-soft)] bg-[var(--lp-surface-muted)]/55 p-3.5 sm:grid-cols-2">
                            <div>
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-[var(--lp-text-muted)]">
                                        Execução física
                                    </span>
                                    <span className="font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                        {pctFisico ?? 0}%
                                    </span>
                                </div>
                                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--lp-border)]">
                                    <div
                                        className="h-full rounded-full bg-[#2DD4BF]"
                                        style={{ width: `${pctFisico ?? 0}%` }}
                                    />
                                </div>
                            </div>
                            <div>
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-[var(--lp-text-muted)]">
                                        Execução financeira
                                    </span>
                                    <span className="font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                        {pctFinanceiro ?? 0}%
                                    </span>
                                </div>
                                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--lp-border)]">
                                    <div
                                        className="h-full rounded-full bg-[#F97316]"
                                        style={{ width: `${pctFinanceiro ?? 0}%` }}
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center justify-center gap-6 text-[11px] text-[var(--lp-text-muted)]">
                        <span className="inline-flex items-center gap-2">
                            <span className="h-0.5 w-5 bg-[#2DD4BF]" aria-hidden="true" />
                            {usaSerieMoeda ? "Entradas" : "Avanço físico"}
                        </span>
                        <span className="inline-flex items-center gap-2">
                            <span
                                className="h-0.5 w-5 border-t-2 border-dashed border-[#F97316]"
                                aria-hidden="true"
                            />
                            {usaSerieMoeda ? "Saídas / Custos" : "Avanço financeiro"}
                        </span>
                    </div>
                </section>
            </div>
        </div>
    );
}
