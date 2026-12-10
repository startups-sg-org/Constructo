import { useId } from "react";
import { cn } from "../../utils/classes";

export type ItemDonutCallout = {
    rotulo: string;
    valor: number;
    percentual: number;
    cor: string;
    valorFormatado?: string;
};

export type ItemRankingBarra = {
    id: string | number;
    rotulo: string;
    valor: number;
    valorFormatado: string;
    percentualProporcional: number;
    cor?: string;
    statusRotulo?: string;
};

/**
 * Mini gráfico de área embutido nos KPIs principais (estilo Print 1).
 */
export function SparklineArea({
    pontos,
    cor = "#D8B673",
}: {
    pontos: number[];
    cor?: string;
}) {
    const gradId = useId().replace(/:/g, "");
    const dados = pontos.length >= 2 ? pontos : [0, ...(pontos.length === 1 ? pontos : [0])];
    const min = Math.min(...dados);
    const max = Math.max(...dados);
    const amplitude = max - min || 1;
    const largura = 360;
    const altura = 64;

    const coords = dados.map((valor, indice) => {
        const x = (indice / (dados.length - 1)) * largura;
        const y = altura - 8 - ((valor - min) / amplitude) * (altura - 16);
        return { x, y };
    });

    const linhaPath = coords
        .map((ponto, idx) => `${idx === 0 ? "M" : "L"} ${ponto.x.toFixed(1)} ${ponto.y.toFixed(1)}`)
        .join(" ");
    const areaPath = `${linhaPath} L ${largura} ${altura} L 0 ${altura} Z`;

    return (
        <svg
            viewBox={`0 0 ${largura} ${altura}`}
            className="mt-3 h-14 w-full overflow-visible"
            aria-hidden="true"
        >
            <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={cor} stopOpacity="0.28" />
                    <stop offset="100%" stopColor={cor} stopOpacity="0.02" />
                </linearGradient>
            </defs>
            <path d={areaPath} fill={`url(#${gradId})`} />
            <path
                d={linhaPath}
                fill="none"
                stroke={cor}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

/**
 * Gráfico de rosca com linhas de chamada e porcentagens externas (estilo Prints 1 e 3).
 */
export function DonutCalloutSvg({
    itens,
    vazioMensagem = "Sem distribuição registrada para os filtros atuais.",
}: {
    itens: ItemDonutCallout[];
    vazioMensagem?: string;
}) {
    const validos = itens.filter((item) => item.valor > 0);
    if (validos.length === 0) {
        return (
            <p className="py-10 text-center text-xs text-[var(--lp-text-muted)]">
                {vazioMensagem}
            </p>
        );
    }

    const total = validos.reduce((acc, item) => acc + item.valor, 0) || 1;
    const cx = 190;
    const cy = 105;
    const r = 64;
    const circunferencia = 2 * Math.PI * r;

    const arcos = validos.reduce<
        Array<
            ItemDonutCallout & {
                tamanho: number;
                offset: number;
                meioAnguloRad: number;
                proximoAcumulado: number;
            }
        >
    >((lista, item) => {
        const inicioFracao = lista.length > 0 ? lista[lista.length - 1].proximoAcumulado : 0;
        const fracao = item.valor / total;
        const meioAnguloRad = (inicioFracao + fracao / 2) * 2 * Math.PI - Math.PI / 2;
        return [
            ...lista,
            {
                ...item,
                tamanho: fracao * circunferencia,
                offset: -inicioFracao * circunferencia,
                meioAnguloRad,
                proximoAcumulado: inicioFracao + fracao,
            },
        ];
    }, []);

    return (
        <div className="grid gap-3">
            <svg
                viewBox="0 0 380 210"
                className="mx-auto h-52 w-full max-w-[380px] overflow-visible"
                role="img"
                aria-label="Gráfico de distribuição proporcional"
            >
                <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill="none"
                    stroke="var(--lp-border)"
                    strokeWidth="22"
                />
                {arcos.map((arco, idx) => (
                    <circle
                        key={`${arco.rotulo}-${idx}`}
                        cx={cx}
                        cy={cy}
                        r={r}
                        fill="none"
                        stroke={arco.cor}
                        strokeWidth="22"
                        strokeDasharray={`${arco.tamanho} ${circunferencia}`}
                        strokeDashoffset={arco.offset}
                        transform={`rotate(-90 ${cx} ${cy})`}
                    />
                ))}

                {arcos.map((arco, idx) => {
                    const cos = Math.cos(arco.meioAnguloRad);
                    const sin = Math.sin(arco.meioAnguloRad);
                    const x1 = cx + cos * (r + 12);
                    const y1 = cy + sin * (r + 12);
                    const x2 = cx + cos * (r + 24);
                    const y2 = cy + sin * (r + 24);
                    const direita = cos >= 0;
                    const x3 = x2 + (direita ? 14 : -14);

                    return (
                        <g key={`callout-${arco.rotulo}-${idx}`} className="hidden sm:inline">
                            <polyline
                                points={`${x1},${y1} ${x2},${y2} ${x3},${y2}`}
                                fill="none"
                                stroke={arco.cor}
                                strokeWidth="1.2"
                                opacity="0.85"
                            />
                            <text
                                x={x3 + (direita ? 4 : -4)}
                                y={y2 + 3}
                                textAnchor={direita ? "start" : "end"}
                                fill="var(--lp-text-primary)"
                                fontSize="10"
                                fontWeight="600"
                            >
                                {`${arco.rotulo}: ${arco.percentual}%`}
                            </text>
                        </g>
                    );
                })}
            </svg>

            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] text-[var(--lp-text-muted)] sm:hidden">
                {validos.map((item, idx) => (
                    <span key={`${item.rotulo}-${idx}`} className="inline-flex items-center gap-1.5">
                        <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: item.cor }}
                            aria-hidden="true"
                        />
                        <span>
                            {item.rotulo}: <strong className="text-[var(--lp-text-primary)]">{item.percentual}%</strong>
                        </span>
                    </span>
                ))}
            </div>
        </div>
    );
}

/**
 * Ranking horizontal com linha e marcador circular (Lollipop chart, estilo Print 4).
 */
export function RankingLollipop({
    itens,
    vazioMensagem = "Sem itens ranqueados.",
}: {
    itens: ItemRankingBarra[];
    vazioMensagem?: string;
}) {
    if (itens.length === 0) {
        return (
            <p className="py-8 text-center text-xs text-[var(--lp-text-muted)]">
                {vazioMensagem}
            </p>
        );
    }

    return (
        <ul className="m-0 grid list-none gap-3 p-0">
            {itens.map((item) => {
                const largura = Math.max(4, Math.min(100, item.percentualProporcional));
                const cor = item.cor ?? "#F97316";
                return (
                    <li
                        key={item.id}
                        className="grid grid-cols-[minmax(95px,150px)_minmax(0,1fr)] items-center gap-3 text-xs"
                    >
                        <span
                            className="truncate text-right text-[var(--lp-text-muted)]"
                            title={item.rotulo}
                        >
                            {item.rotulo}
                        </span>
                        <div className="flex items-center gap-2">
                            <div className="relative flex flex-1 items-center">
                                <div
                                    className="h-[2px] rounded-full transition-all duration-300"
                                    style={{ width: `${largura}%`, backgroundColor: cor }}
                                />
                                <span
                                    className="-ml-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                                    style={{ backgroundColor: cor }}
                                    aria-hidden="true"
                                />
                            </div>
                            <span className="shrink-0 font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                {item.valorFormatado}
                            </span>
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}

/**
 * Barras horizontais ranqueadas com cor opcional por status (estilo Print 5).
 */
export function BarrasHorizontaisRanking({
    itens,
    legendaStatus,
    vazioMensagem = "Sem registros para comparação.",
}: {
    itens: ItemRankingBarra[];
    legendaStatus?: Array<{ rotulo: string; cor: string }>;
    vazioMensagem?: string;
}) {
    if (itens.length === 0) {
        return (
            <p className="py-8 text-center text-xs text-[var(--lp-text-muted)]">
                {vazioMensagem}
            </p>
        );
    }

    return (
        <div className="grid gap-3.5">
            <ul className="m-0 grid list-none gap-2.5 p-0">
                {itens.map((item) => {
                    const largura = Math.max(3, Math.min(100, item.percentualProporcional));
                    const cor = item.cor ?? "#D8B673";
                    return (
                        <li
                            key={item.id}
                            className="grid grid-cols-[minmax(100px,160px)_minmax(0,1fr)_auto] items-center gap-2.5 text-xs"
                        >
                            <span
                                className="truncate text-right text-[var(--lp-text-muted)]"
                                title={item.rotulo}
                            >
                                {item.rotulo}
                            </span>
                            <div className="h-3 w-full overflow-hidden rounded-sm bg-[var(--lp-surface-muted)]">
                                <div
                                    className="h-full rounded-r-md transition-all duration-500"
                                    style={{ width: `${largura}%`, backgroundColor: cor }}
                                />
                            </div>
                            <span
                                className={cn(
                                    "min-w-[60px] text-right text-[11px] font-semibold tabular-nums text-[var(--lp-text-primary)]",
                                )}
                            >
                                {item.valorFormatado}
                            </span>
                        </li>
                    );
                })}
            </ul>

            {legendaStatus && legendaStatus.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-4 pt-1 text-[11px] text-[var(--lp-text-muted)]">
                    {legendaStatus.map((item) => (
                        <span key={item.rotulo} className="inline-flex items-center gap-1.5">
                            <span
                                className="h-2.5 w-2.5 rounded-full"
                                style={{ backgroundColor: item.cor }}
                                aria-hidden="true"
                            />
                            <span>{item.rotulo}</span>
                        </span>
                    ))}
                </div>
            )}
        </div>
    );
}
