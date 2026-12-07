import { formatarMoedaDecimal } from "../../../features/contratos/contratos.service";
import {
    formatarCompetenciaMMYYYY,
    type DreEmpreendimento,
} from "../../../features/financeiro/financeiro.service";
import { cn } from "../../../utils/classes";

type DreEmpreendimentoTableProps = {
    dre: DreEmpreendimento;
};

function formatarMoedaDre(valor: string): string {
    const formatado = formatarMoedaDecimal(valor);
    if (formatado.startsWith("-R$ ")) {
        return `- R$ ${formatado.slice(4)}`;
    }
    return formatado;
}

function ehNegativo(valor: string): boolean {
    return valor.trim().startsWith("-") && !/^-0+(?:\.0+)?$/.test(valor.trim());
}

export default function DreEmpreendimentoTable({ dre }: DreEmpreendimentoTableProps) {
    const resultadoNegativo = ehNegativo(dre.kpis.resultado_liquido);
    const periodoLabel = dre.competencia_selecionada
        ? `Competência ${formatarCompetenciaMMYYYY(dre.competencia_selecionada)}`
        : "Consolidado Geral da Obra";

    const kpis = [
        {
            chave: "receita",
            rotulo: "Receita Líquida",
            valor: formatarMoedaDre(dre.kpis.receita_liquida),
            classeValor: "text-foreground-strong",
        },
        {
            chave: "custos",
            rotulo: "Custos & Despesas",
            valor: formatarMoedaDre(dre.kpis.custo_total),
            classeValor: "text-foreground-strong",
        },
        {
            chave: "resultado",
            rotulo: "Resultado Líquido",
            valor: formatarMoedaDre(dre.kpis.resultado_liquido),
            classeValor: resultadoNegativo ? "text-danger" : "text-success",
        },
        {
            chave: "margem",
            rotulo: "Margem Líquida",
            valor: `${dre.kpis.margem_liquida_percentual}%`,
            classeValor: resultadoNegativo ? "text-danger" : "text-brand",
        },
    ];

    return (
        <section className="grid gap-4" aria-labelledby="dre-empreendimento-titulo">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {kpis.map((kpi) => (
                    <div key={kpi.chave} className="ds-panel grid gap-1 px-4 py-3.5">
                        <span className="text-[12px] font-medium text-foreground-muted">
                            {kpi.rotulo}
                        </span>
                        <strong
                            className={cn(
                                "font-mono text-[20px] font-semibold leading-7 tracking-tight",
                                kpi.classeValor,
                            )}
                        >
                            {kpi.valor}
                        </strong>
                    </div>
                ))}
            </div>

            <div className="ds-panel overflow-hidden">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-muted bg-subtle px-4 py-3">
                    <div>
                        <h3
                            className="text-[15px] font-semibold leading-6 text-foreground-strong"
                            id="dre-empreendimento-titulo"
                        >
                            Demonstrativo do Resultado do Exercício (DRE)
                        </h3>
                        <p className="text-[12px] text-foreground-muted">
                            {periodoLabel} ·{" "}
                            {dre.regime === "caixa" ? "Regime de Caixa" : "Regime de Competência"}
                        </p>
                    </div>
                </header>

                <div className="w-full overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[13px]">
                        <thead>
                            <tr className="border-b border-border-muted bg-subtle">
                                <th
                                    scope="col"
                                    className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-foreground-muted"
                                >
                                    Descrição da Conta
                                </th>
                                <th
                                    scope="col"
                                    className="whitespace-nowrap px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-foreground-muted"
                                >
                                    Valor (R$)
                                </th>
                                <th
                                    scope="col"
                                    className="whitespace-nowrap px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-foreground-muted"
                                >
                                    % AV
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border-muted">
                            {dre.linhas.map((linha) => {
                                const ehSubtotalOuResultado =
                                    linha.tipo_linha === "SUBTOTAL" ||
                                    linha.tipo_linha === "RESULTADO";
                                const negativo = ehNegativo(linha.valor);

                                return (
                                    <tr
                                        key={linha.codigo}
                                        className={cn(
                                            linha.tipo_linha === "RESULTADO" &&
                                                "bg-surface-selected font-semibold",
                                            linha.tipo_linha === "SUBTOTAL" &&
                                                "bg-surface-muted font-semibold",
                                        )}
                                    >
                                        <td
                                            className={cn(
                                                "px-4 py-2.5 text-foreground",
                                                linha.nivel > 0 && "pl-8 text-foreground-muted",
                                                ehSubtotalOuResultado && "text-foreground-strong",
                                            )}
                                        >
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span>{linha.nome}</span>
                                                {linha.origem_automatica && (
                                                    <span className="inline-flex items-center gap-1 rounded-full border border-info-border bg-info-bg px-2 py-0.5 text-[11px] font-medium text-info">
                                                        <i
                                                            className="bi bi-lightning-charge"
                                                            aria-hidden="true"
                                                        />
                                                        Automático via Boletins de Medição
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td
                                            className={cn(
                                                "whitespace-nowrap px-4 py-2.5 text-right font-mono",
                                                negativo
                                                    ? "text-danger"
                                                    : linha.tipo_linha === "RESULTADO"
                                                      ? "text-success"
                                                      : "text-foreground-strong",
                                                ehSubtotalOuResultado && "font-semibold",
                                            )}
                                        >
                                            {formatarMoedaDre(linha.valor)}
                                        </td>
                                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-foreground-muted">
                                            {linha.percentual_av}%
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    );
}
