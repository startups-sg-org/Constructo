import {
    Bar,
    CartesianGrid,
    Cell,
    ComposedChart,
    Legend,
    Line,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

import { formatarMoedaDecimal } from "../../../features/contratos/contratos.service";
import {
    formatarCompetenciaCurta,
    formatarCompetenciaMMYYYY,
    type EvolucaoMensalItem,
} from "../../../features/financeiro/financeiro.service";
import { cn } from "../../../utils/classes";

type EvolucaoFinanceiraChartProps = {
    dados: EvolucaoMensalItem[];
    mesSelecionado: string | null;
    onSelecionarMes: (competencia: string) => void;
};

type PontoGrafico = {
    competencia: string;
    rotulo: string;
    entradas: number;
    saidas: number;
    resultadoMes: number;
    saldoAcumulado: number;
    entradasStr: string;
    saidasStr: string;
    resultadoMesStr: string;
    saldoAcumuladoStr: string;
};

function converterDecimalParaNumero(valor: string): number {
    const numero = Number(valor);
    return Number.isFinite(numero) ? numero : 0;
}

function formatarEixoBRL(valor: number): string {
    const abs = Math.abs(valor);
    const sinal = valor < 0 ? "-" : "";
    if (abs >= 1_000_000) {
        return `${sinal}R$ ${(abs / 1_000_000).toFixed(1).replace(".", ",")}M`;
    }
    if (abs >= 1_000) {
        return `${sinal}R$ ${(abs / 1_000).toFixed(0)}k`;
    }
    return `${sinal}R$ ${abs.toFixed(0)}`;
}

type TooltipCustomizadoProps = {
    active?: boolean;
    payload?: Array<{ payload: PontoGrafico }>;
};

function TooltipEvolucao({ active, payload }: TooltipCustomizadoProps) {
    if (!active || !payload || payload.length === 0) return null;
    const ponto = payload[0]?.payload;
    if (!ponto) return null;

    return (
        <div className="rounded-md border border-border-card bg-card px-3.5 py-2.5 text-[12px] shadow-md">
            <p className="mb-1.5 font-semibold text-foreground-strong">
                Competência {formatarCompetenciaMMYYYY(ponto.competencia)}
            </p>
            <dl className="grid gap-1">
                <div className="flex items-center justify-between gap-4">
                    <dt className="text-success">Entradas</dt>
                    <dd className="font-mono font-medium text-foreground-strong">
                        {formatarMoedaDecimal(ponto.entradasStr)}
                    </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                    <dt className="text-danger">Saídas / Custos</dt>
                    <dd className="font-mono font-medium text-foreground-strong">
                        {formatarMoedaDecimal(ponto.saidasStr)}
                    </dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-border-muted pt-1">
                    <dt className="text-foreground-muted">Resultado do mês</dt>
                    <dd
                        className={cn(
                            "font-mono font-semibold",
                            ponto.resultadoMes < 0 ? "text-danger" : "text-success",
                        )}
                    >
                        {formatarMoedaDecimal(ponto.resultadoMesStr)}
                    </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                    <dt className="text-brand">Saldo acumulado</dt>
                    <dd className="font-mono font-semibold text-brand">
                        {formatarMoedaDecimal(ponto.saldoAcumuladoStr)}
                    </dd>
                </div>
            </dl>
            <p className="mt-1.5 text-[11px] text-foreground-muted">
                Clique na barra para filtrar o DRE abaixo
            </p>
        </div>
    );
}

export default function EvolucaoFinanceiraChart({
    dados,
    mesSelecionado,
    onSelecionarMes,
}: EvolucaoFinanceiraChartProps) {
    const serie: PontoGrafico[] = dados.map((item) => ({
        competencia: item.competencia,
        rotulo: formatarCompetenciaCurta(item.competencia),
        entradas: converterDecimalParaNumero(item.entradas),
        saidas: converterDecimalParaNumero(item.saidas),
        resultadoMes: converterDecimalParaNumero(item.resultado_mes),
        saldoAcumulado: converterDecimalParaNumero(item.saldo_acumulado),
        entradasStr: item.entradas,
        saidasStr: item.saidas,
        resultadoMesStr: item.resultado_mes,
        saldoAcumuladoStr: item.saldo_acumulado,
    }));

    return (
        <section
            className="ds-panel grid gap-4 p-4"
            aria-labelledby="evolucao-financeira-titulo"
        >
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-muted pb-3">
                <div>
                    <h3
                        className="text-[16px] font-semibold leading-6 text-foreground-strong"
                        id="evolucao-financeira-titulo"
                    >
                        Evolução Financeira Mensal
                    </h3>
                    <p className="text-[12px] leading-5 text-foreground-muted">
                        Entradas, saídas (incluindo boletins medidos) e saldo acumulado. Clique em
                        um mês para filtrar o DRE.
                    </p>
                </div>

                {serie.length > 0 && (
                    <div
                        className="flex flex-wrap items-center gap-1.5"
                        role="group"
                        aria-label="Filtrar mês pelo gráfico"
                    >
                        {serie.map((item) => {
                            const ativo = mesSelecionado === item.competencia;
                            return (
                                <button
                                    key={item.competencia}
                                    type="button"
                                    aria-pressed={ativo}
                                    onClick={() => onSelecionarMes(item.competencia)}
                                    className={cn(
                                        "ds-focus-ring rounded-md border px-2.5 py-1 text-[12px] font-medium transition-colors",
                                        ativo
                                            ? "border-brand bg-surface-selected font-semibold text-brand"
                                            : "border-border-control bg-card text-foreground-muted hover:bg-surface-hover hover:text-foreground-strong",
                                    )}
                                >
                                    {formatarCompetenciaMMYYYY(item.competencia)}
                                </button>
                            );
                        })}
                    </div>
                )}
            </header>

            <div className="h-[300px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                        data={serie}
                        margin={{ top: 8, right: 16, left: 8, bottom: 4 }}
                        onClick={(estado) => {
                            const comp = (
                                estado as { activePayload?: Array<{ payload?: PontoGrafico }> }
                            )?.activePayload?.[0]?.payload?.competencia;
                            if (comp) {
                                onSelecionarMes(comp);
                            }
                        }}
                    >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8e6" vertical={false} />
                        <XAxis
                            dataKey="rotulo"
                            tick={{ fill: "#62706d", fontSize: 12 }}
                            axisLine={{ stroke: "#c8d6d2" }}
                            tickLine={false}
                        />
                        <YAxis
                            tickFormatter={formatarEixoBRL}
                            tick={{ fill: "#62706d", fontSize: 12 }}
                            axisLine={false}
                            tickLine={false}
                            width={74}
                        />
                        <Tooltip content={<TooltipEvolucao />} />
                        <Legend
                            wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
                        />
                        <Bar
                            dataKey="entradas"
                            name="Entradas"
                            radius={[4, 4, 0, 0]}
                            cursor="pointer"
                            onClick={(barData) => {
                                const comp = (barData as unknown as PontoGrafico)?.competencia;
                                if (comp) onSelecionarMes(comp);
                            }}
                        >
                            {serie.map((item) => {
                                const selecionado =
                                    mesSelecionado === null || mesSelecionado === item.competencia;
                                return (
                                    <Cell
                                        key={`ent-${item.competencia}`}
                                        fill="#147a55"
                                        fillOpacity={selecionado ? 0.95 : 0.3}
                                        stroke={
                                            mesSelecionado === item.competencia
                                                ? "#153b36"
                                                : "transparent"
                                        }
                                        strokeWidth={mesSelecionado === item.competencia ? 2 : 0}
                                    />
                                );
                            })}
                        </Bar>
                        <Bar
                            dataKey="saidas"
                            name="Saídas / Custos"
                            radius={[4, 4, 0, 0]}
                            cursor="pointer"
                            onClick={(barData) => {
                                const comp = (barData as unknown as PontoGrafico)?.competencia;
                                if (comp) onSelecionarMes(comp);
                            }}
                        >
                            {serie.map((item) => {
                                const selecionado =
                                    mesSelecionado === null || mesSelecionado === item.competencia;
                                return (
                                    <Cell
                                        key={`sai-${item.competencia}`}
                                        fill="#a0443b"
                                        fillOpacity={selecionado ? 0.9 : 0.3}
                                        stroke={
                                            mesSelecionado === item.competencia
                                                ? "#153b36"
                                                : "transparent"
                                        }
                                        strokeWidth={mesSelecionado === item.competencia ? 2 : 0}
                                    />
                                );
                            })}
                        </Bar>
                        <Line
                            type="monotone"
                            dataKey="saldoAcumulado"
                            name="Saldo Acumulado"
                            stroke="#236557"
                            strokeWidth={2.5}
                            dot={{ r: 4, fill: "#236557", strokeWidth: 2, stroke: "#ffffff" }}
                            activeDot={{ r: 6 }}
                        />
                    </ComposedChart>
                </ResponsiveContainer>
            </div>
        </section>
    );
}
