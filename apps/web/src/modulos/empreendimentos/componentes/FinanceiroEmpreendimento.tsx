import { useState } from "react";
import { useLoaderData, useRevalidator, useSearchParams } from "react-router-dom";

import {
    Button,
    ConfirmDialog,
    DataState,
    DataTable,
    FeedbackBanner,
    type DataTableColumn,
} from "../../../componentes/ui";
import { formatarMoedaDecimal } from "../../../features/contratos/contratos.service";
import { PROGRESS_UPDATED_EVENT } from "../../../componentes/ProgressOverview/ProgressOverview";
import type { carregarFinanceiroEmpreendimento } from "../../../features/financeiro/financeiro.loader";
import {
    atualizarLancamentoFinanceiro,
    excluirLancamentoFinanceiro,
    formatarCompetenciaMMYYYY,
    ROTULOS_CATEGORIA_DRE,
    ROTULOS_STATUS_LANCAMENTO,
    type LancamentoFinanceiro,
    type RegimeFinanceiro,
    type StatusLancamento,
} from "../../../features/financeiro/financeiro.service";
import { ApiError } from "../../../services/api";
import { cn } from "../../../utils/classes";
import DreEmpreendimentoTable from "./DreEmpreendimentoTable";
import EvolucaoFinanceiraChart from "./EvolucaoFinanceiraChart";
import ModalLancamentoFinanceiro from "./ModalLancamentoFinanceiro";

const classesStatusLancamento: Record<StatusLancamento, string> = {
    PREVISTO: "ds-status ds-status--alerta",
    PAGO: "ds-status ds-status--sucesso",
    CANCELADO: "ds-status ds-status--neutro",
};

function formatarDataBr(dataIso: string | null): string {
    if (!dataIso) return "—";
    const [ano, mes, dia] = dataIso.split("-");
    if (!ano || !mes || !dia) return dataIso;
    return `${dia}/${mes}/${ano}`;
}

export default function FinanceiroEmpreendimento() {
    const {
        empreendimentoId,
        regime,
        mesSelecionado,
        evolucaoMensal,
        dre,
        lancamentos,
        contratos,
    } = useLoaderData<typeof carregarFinanceiroEmpreendimento>();
    const [searchParams, setSearchParams] = useSearchParams();
    const revalidator = useRevalidator();

    const [modalAberto, setModalAberto] = useState(false);
    const [lancamentoEmEdicao, setLancamentoEmEdicao] = useState<LancamentoFinanceiro | null>(
        null,
    );
    const [lancamentoParaExcluir, setLancamentoParaExcluir] =
        useState<LancamentoFinanceiro | null>(null);
    const [ocupadoId, setOcupadoId] = useState<string | null>(null);
    const [erroAcao, setErroAcao] = useState<string | null>(null);

    function alterarRegime(novoRegime: RegimeFinanceiro) {
        const proximo = new URLSearchParams(searchParams);
        proximo.set("regime", novoRegime);
        setSearchParams(proximo);
    }

    function alternarMesSelecionado(competencia: string) {
        const proximo = new URLSearchParams(searchParams);
        if (mesSelecionado === competencia) {
            proximo.delete("mes");
        } else {
            proximo.set("mes", competencia);
        }
        setSearchParams(proximo);
    }

    function limparFiltroMes() {
        const proximo = new URLSearchParams(searchParams);
        proximo.delete("mes");
        setSearchParams(proximo);
    }

    async function recarregar() {
        await revalidator.revalidate();
        window.dispatchEvent(new Event(PROGRESS_UPDATED_EVENT));
    }

    async function handleMarcarComoPago(lancamento: LancamentoFinanceiro) {
        setErroAcao(null);
        setOcupadoId(lancamento.id);
        try {
            const hoje = new Date().toISOString().slice(0, 10);
            await atualizarLancamentoFinanceiro(empreendimentoId, lancamento.id, {
                status: "PAGO",
                data_pagamento: lancamento.data_pagamento ?? hoje,
            });
            await recarregar();
        } catch (err) {
            setErroAcao(
                err instanceof ApiError && err.message
                    ? err.message
                    : "Não foi possível marcar o lançamento como pago.",
            );
        } finally {
            setOcupadoId(null);
        }
    }

    async function handleConfirmarExclusao() {
        if (!lancamentoParaExcluir) return;
        setErroAcao(null);
        setOcupadoId(lancamentoParaExcluir.id);
        try {
            await excluirLancamentoFinanceiro(empreendimentoId, lancamentoParaExcluir.id);
            setLancamentoParaExcluir(null);
            await recarregar();
        } catch (err) {
            setErroAcao(
                err instanceof ApiError && err.message
                    ? err.message
                    : "Não foi possível excluir o lançamento.",
            );
        } finally {
            setOcupadoId(null);
        }
    }

    const semDadosNoRegime = evolucaoMensal.length === 0 && lancamentos.length === 0;

    const colunasLancamentos: DataTableColumn<LancamentoFinanceiro>[] = [
        {
            key: "competencia",
            header: "Competência",
            cell: (item) => (
                <span className="font-mono text-[12px] text-foreground-strong">
                    {formatarCompetenciaMMYYYY(item.competencia)}
                </span>
            ),
        },
        {
            key: "descricao",
            header: "Descrição",
            cell: (item) => (
                <div className="min-w-[180px]">
                    <p className="font-medium text-foreground-strong">{item.descricao}</p>
                    <p className="text-[11px] text-foreground-muted">
                        {ROTULOS_CATEGORIA_DRE[item.categoria_dre]}
                    </p>
                </div>
            ),
        },
        {
            key: "status",
            header: "Status",
            cell: (item) => (
                <span className={classesStatusLancamento[item.status]}>
                    {ROTULOS_STATUS_LANCAMENTO[item.status]}
                </span>
            ),
        },
        {
            key: "data_pagamento",
            header: "Pagamento",
            cell: (item) => (
                <span className="whitespace-nowrap text-[12px] text-foreground-muted">
                    {formatarDataBr(item.data_pagamento)}
                </span>
            ),
        },
        {
            key: "valor",
            header: "Valor (R$)",
            headerClassName: "text-right",
            cellClassName: "text-right",
            cell: (item) => (
                <span
                    className={cn(
                        "whitespace-nowrap font-mono font-semibold",
                        item.tipo === "RECEITA" ? "text-success" : "text-danger",
                    )}
                >
                    {item.tipo === "RECEITA" ? "+ " : "- "}
                    {formatarMoedaDecimal(item.valor)}
                </span>
            ),
        },
        {
            key: "acoes",
            header: "Ações",
            headerClassName: "text-right",
            cellClassName: "text-right",
            cell: (item) => {
                const ocupado = ocupadoId === item.id;
                return (
                    <div className="inline-flex items-center justify-end gap-1.5">
                        {item.status === "PREVISTO" && (
                            <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                disabled={ocupado}
                                onClick={() => handleMarcarComoPago(item)}
                            >
                                Marcar pago
                            </Button>
                        )}
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={ocupado}
                            onClick={() => {
                                setLancamentoEmEdicao(item);
                                setModalAberto(true);
                            }}
                        >
                            Editar
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="danger"
                            disabled={ocupado}
                            onClick={() => setLancamentoParaExcluir(item)}
                        >
                            Excluir
                        </Button>
                    </div>
                );
            },
        },
    ];

    return (
        <section className="grid gap-4" aria-labelledby="financeiro-empreendimento-titulo">
            <header className="ds-panel flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="grid gap-1">
                    <h2
                        className="text-[20px] font-semibold leading-7 text-foreground-strong"
                        id="financeiro-empreendimento-titulo"
                    >
                        Financeiro e DRE da Obra
                    </h2>
                    <div className="flex flex-wrap items-center gap-2">
                        <span
                            className={cn(
                                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium",
                                mesSelecionado
                                    ? "border-brand bg-surface-selected text-brand"
                                    : "border-border-muted bg-subtle text-foreground-muted",
                            )}
                        >
                            <i className="bi bi-calendar3" aria-hidden="true" />
                            {mesSelecionado
                                ? `Mês selecionado: ${formatarCompetenciaMMYYYY(mesSelecionado)}`
                                : "Consolidado da Obra"}
                        </span>
                        {mesSelecionado && (
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={limparFiltroMes}
                            >
                                Limpar filtro (Ver Consolidado)
                            </Button>
                        )}
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <div
                        className="inline-flex rounded-md border border-border-control bg-subtle p-1"
                        role="group"
                        aria-label="Regime contábil financeiro"
                    >
                        <button
                            type="button"
                            aria-pressed={regime === "competencia"}
                            onClick={() => alterarRegime("competencia")}
                            className={cn(
                                "ds-focus-ring rounded px-3 py-1.5 text-[12px] font-medium transition-colors",
                                regime === "competencia"
                                    ? "bg-card font-semibold text-brand shadow-xs"
                                    : "text-foreground-muted hover:text-foreground-strong",
                            )}
                        >
                            Regime de Competência
                        </button>
                        <button
                            type="button"
                            aria-pressed={regime === "caixa"}
                            onClick={() => alterarRegime("caixa")}
                            className={cn(
                                "ds-focus-ring rounded px-3 py-1.5 text-[12px] font-medium transition-colors",
                                regime === "caixa"
                                    ? "bg-card font-semibold text-brand shadow-xs"
                                    : "text-foreground-muted hover:text-foreground-strong",
                            )}
                        >
                            Regime de Caixa
                        </button>
                    </div>

                    <Button
                        type="button"
                        onClick={() => {
                            setLancamentoEmEdicao(null);
                            setModalAberto(true);
                        }}
                    >
                        + Novo Lançamento
                    </Button>
                </div>
            </header>

            {erroAcao && <FeedbackBanner variant="error" message={erroAcao} />}

            <DataState
                isEmpty={semDadosNoRegime}
                emptyTitle="Nenhuma movimentação financeira registrada"
                emptyDescription={
                    regime === "caixa"
                        ? "Não há lançamentos pagos nem boletins faturados neste empreendimento. Cadastre um lançamento pago ou alterne para Regime de Competência."
                        : "Cadastre receitas, custos ou aprove boletins de medição para acompanhar a evolução mensal e o DRE desta obra."
                }
                emptyIcon={<i className="bi bi-cash-coin" />}
            >
                <div className="grid gap-4">
                    <EvolucaoFinanceiraChart
                        dados={evolucaoMensal}
                        mesSelecionado={mesSelecionado}
                        onSelecionarMes={alternarMesSelecionado}
                    />

                    <DreEmpreendimentoTable dre={dre} />

                    <section
                        className="grid gap-3"
                        aria-labelledby="lancamentos-manuais-titulo"
                    >
                        <header className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h3
                                    className="text-[16px] font-semibold leading-6 text-foreground-strong"
                                    id="lancamentos-manuais-titulo"
                                >
                                    Lançamentos Manuais
                                </h3>
                                <p className="text-[12px] text-foreground-muted">
                                    {mesSelecionado
                                        ? `Exibindo lançamentos de ${formatarCompetenciaMMYYYY(mesSelecionado)} (${regime === "caixa" ? "data de pagamento" : "competência"}).`
                                        : "Receitas, impostos, materiais avulsos, mão de obra própria e despesas administrativas."}
                                </p>
                            </div>
                        </header>

                        <DataTable
                            data={lancamentos}
                            columns={colunasLancamentos}
                            getRowKey={(item) => item.id}
                            caption="Lançamentos financeiros do empreendimento"
                            emptyState={
                                <DataState
                                    isEmpty
                                    emptyTitle="Nenhum lançamento manual no filtro atual"
                                    emptyDescription="Os valores exibidos no DRE acima podem ser provenientes exclusivamente de Boletins de Medição do período."
                                >
                                    {null}
                                </DataState>
                            }
                        />
                    </section>
                </div>
            </DataState>

            <ModalLancamentoFinanceiro
                aberto={modalAberto}
                empreendimentoId={empreendimentoId}
                contratos={contratos}
                lancamentoEmEdicao={lancamentoEmEdicao}
                competenciaPadrao={mesSelecionado}
                onFechar={() => {
                    setModalAberto(false);
                    setLancamentoEmEdicao(null);
                }}
                onSalvo={recarregar}
            />

            <ConfirmDialog
                isOpen={lancamentoParaExcluir !== null}
                title="Excluir lançamento financeiro"
                description={
                    lancamentoParaExcluir
                        ? `Deseja excluir "${lancamentoParaExcluir.descricao}" (${formatarMoedaDecimal(lancamentoParaExcluir.valor)})? Esta ação não pode ser desfeita.`
                        : ""
                }
                confirmLabel="Excluir"
                variant="danger"
                isLoading={ocupadoId !== null}
                onClose={() => setLancamentoParaExcluir(null)}
                onConfirm={handleConfirmarExclusao}
            />
        </section>
    );
}
