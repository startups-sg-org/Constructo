import { useMemo } from "react";
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Legend,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

import CardAnalitico from "../../../../componentes/observatorio/CardAnalitico";
import {
    DonutCalloutSvg,
    type ItemDonutCallout,
} from "../../../../componentes/observatorio/GraficosObservatorio";
import {
    formatarMoedaDecimal,
    type BoletimMedicaoDossie,
} from "../../../../features/contratos/contratos.service";

type DossieGraficosProps = {
    dossie: BoletimMedicaoDossie;
};

const PALETA_ITENS = [
    "#F97316",
    "#38BDF8",
    "#2DD4BF",
    "#D8B673",
    "#22C55E",
    "#94A3B8",
] as const;

function formatarEixoBRL(valor: number): string {
    const abs = Math.abs(valor);
    const sinal = valor < 0 ? "-" : "";
    if (abs >= 1_000_000) return `${sinal}R$ ${(abs / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${sinal}R$ ${(abs / 1_000).toFixed(0)}k`;
    return `${sinal}R$ ${abs.toFixed(0)}`;
}

export default function DossieGraficos({ dossie }: DossieGraficosProps) {
    const { boletim, itens, serie_boletins, macroetapas_lastro } = dossie;

    // 1. Cascata de formação do valor líquido
    const dadosCascata = useMemo(
        () => [
            { etapa: "Bruto", valor: Number(boletim.valor_bruto), cor: "#38BDF8" },
            { etapa: "Glosas (-)", valor: -Number(boletim.valor_glosa), cor: "#EF4444" },
            { etapa: "Reajuste (+)", valor: Number(boletim.valor_reajuste), cor: "#22C55E" },
            { etapa: "Retenção (-)", valor: -Number(boletim.valor_retencao), cor: "#F59E0B" },
            { etapa: "Líquido (=)", valor: Number(boletim.valor_liquido), cor: "#D8B673" },
        ],
        [boletim],
    );

    // 2. Evolução histórica dos boletins
    const dadosHistoricoBms = useMemo(
        () =>
            serie_boletins.map((item) => ({
                nome: `BM #${String(item.numero_sequencial).padStart(2, "0")}`,
                bruto: Number(item.valor_bruto),
                liquido: Number(item.valor_liquido),
            })),
        [serie_boletins],
    );

    // 3. Medição por macroetapa
    const dadosMacroetapas = useMemo(
        () =>
            macroetapas_lastro.map((m) => ({
                nome: m.etapa_nome,
                contratado: Number(m.valor_contratado_etapa),
                anterior: Number(m.valor_medido_anterior_etapa),
                atual: Number(m.valor_medido_atual_etapa),
            })),
        [macroetapas_lastro],
    );

    // 4. Participação dos itens no valor bruto deste BM
    const donutItens = useMemo<ItemDonutCallout[]>(() => {
        const positivos = [...itens]
            .filter((i) => Number(i.valor_bruto_item) > 0)
            .sort((a, b) => Number(b.valor_bruto_item) - Number(a.valor_bruto_item));
        const total = positivos.reduce((acc, i) => acc + Number(i.valor_bruto_item), 0);
        if (total <= 0) return [];

        const principais = positivos.length > 6 ? positivos.slice(0, 5) : positivos;
        const resultado: ItemDonutCallout[] = principais.map((item, idx) => {
            const val = Number(item.valor_bruto_item);
            const rotuloCurto =
                item.descricao_item.length > 20
                    ? `${item.descricao_item.slice(0, 18)}…`
                    : item.descricao_item;
            return {
                rotulo: rotuloCurto,
                valor: val,
                percentual: Math.round((val / total) * 100),
                cor: PALETA_ITENS[idx % PALETA_ITENS.length],
                valorFormatado: formatarMoedaDecimal(item.valor_bruto_item),
            };
        });

        if (positivos.length > 6) {
            const restantes = positivos.slice(5);
            const somaRestante = restantes.reduce((acc, i) => acc + Number(i.valor_bruto_item), 0);
            resultado.push({
                rotulo: `Demais itens (${restantes.length})`,
                valor: somaRestante,
                percentual: Math.round((somaRestante / total) * 100),
                cor: PALETA_ITENS[5 % PALETA_ITENS.length],
                valorFormatado: formatarMoedaDecimal(somaRestante.toFixed(2)),
            });
        }

        return resultado;
    }, [itens]);

    return (
        <section aria-label="Análise gráfica do boletim" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <CardAnalitico
                titulo="Formação do Valor Líquido (Memória Gráfica)"
                subtitulo="Decomposição entre valor bruto, glosas, reajuste e retenção contratual."
                fonte={`BM #${String(boletim.numero_sequencial).padStart(2, "0")} (${boletim.competencia})`}
            >
                <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={dadosCascata} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                            <CartesianGrid stroke="var(--lp-border-soft)" strokeDasharray="3 3" vertical={false} />
                            <XAxis
                                dataKey="etapa"
                                tick={{ fill: "var(--lp-text-muted)", fontSize: 11 }}
                                axisLine={false}
                                tickLine={false}
                            />
                            <YAxis
                                tick={{ fill: "var(--lp-text-muted)", fontSize: 10 }}
                                tickFormatter={formatarEixoBRL}
                                axisLine={false}
                                tickLine={false}
                                width={66}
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
                            <Bar dataKey="valor" name="Valor" radius={[6, 6, 0, 0]}>
                                {dadosCascata.map((entry) => (
                                    <Cell key={entry.etapa} fill={entry.cor} />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </CardAnalitico>

            <CardAnalitico
                titulo="Distribuição dos Itens no Boletim (%)"
                subtitulo="Participação relativa de cada frente de serviço no valor bruto apurado."
                fonte="Planilha EAP do Boletim"
            >
                <DonutCalloutSvg
                    itens={donutItens}
                    vazioMensagem="Nenhum item medido com valor neste boletim."
                />
            </CardAnalitico>

            <CardAnalitico
                titulo="Evolução Sequencial dos Boletins do Contrato"
                subtitulo="Comparativo histórico do valor bruto e líquido entre todas as medições."
                fonte="Série Histórica de Medições"
            >
                {dadosHistoricoBms.length === 0 ? (
                    <p className="py-12 text-center text-xs text-[var(--lp-text-muted)]">
                        Sem série histórica registrada.
                    </p>
                ) : (
                    <div className="h-60 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={dadosHistoricoBms} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                                <CartesianGrid stroke="var(--lp-border-soft)" strokeDasharray="3 3" vertical={false} />
                                <XAxis
                                    dataKey="nome"
                                    tick={{ fill: "var(--lp-text-muted)", fontSize: 11 }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <YAxis
                                    tick={{ fill: "var(--lp-text-muted)", fontSize: 10 }}
                                    tickFormatter={formatarEixoBRL}
                                    axisLine={false}
                                    tickLine={false}
                                    width={66}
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
                                <Bar dataKey="bruto" name="Bruto" fill="#38BDF8" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="liquido" name="Líquido" fill="#D8B673" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                )}
            </CardAnalitico>

            <CardAnalitico
                titulo="Contratado vs. Medido por Macroetapa"
                subtitulo="Comparação entre orçamento contratado, acumulado anterior e execução atual."
                fonte="Taxonomia e Contratos"
            >
                {dadosMacroetapas.length === 0 ? (
                    <p className="py-12 text-center text-xs text-[var(--lp-text-muted)]">
                        Itens sem vinculação a macroetapas da taxonomia.
                    </p>
                ) : (
                    <div className="h-60 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={dadosMacroetapas} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                                <CartesianGrid stroke="var(--lp-border-soft)" strokeDasharray="3 3" vertical={false} />
                                <XAxis
                                    dataKey="nome"
                                    tick={{ fill: "var(--lp-text-muted)", fontSize: 11 }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <YAxis
                                    tick={{ fill: "var(--lp-text-muted)", fontSize: 10 }}
                                    tickFormatter={formatarEixoBRL}
                                    axisLine={false}
                                    tickLine={false}
                                    width={66}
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
                                <Bar dataKey="contratado" name="Contratado" fill="#64748B" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="anterior" name="Acum. Anterior" fill="#2DD4BF" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="atual" name="Medido Atual" fill="#F97316" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                )}
            </CardAnalitico>
        </section>
    );
}
