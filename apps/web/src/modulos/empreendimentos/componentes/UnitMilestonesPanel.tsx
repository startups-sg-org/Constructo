import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { PROGRESS_UPDATED_EVENT } from "../../../componentes/ProgressOverview/ProgressOverview";
import { Button, FeedbackBanner } from "../../../componentes/ui";
import {
    concluirProgressoMarco,
    criarProgressoMarco,
    iniciarProgressoMarco,
    listarMarcosProgressoUnidade,
    reabrirProgressoMarco,
    type MarcoProgressoUnidade,
} from "../../../features/empreendimentos/empreendimentos.service";
import { ApiError } from "../../../services/api";

type UnitMilestonesPanelProps = {
    empreendimentoId: number;
    unidadeId: number;
};

const ROTULOS_STATUS: Record<MarcoProgressoUnidade["status"], string> = {
    NAO_INICIADO: "Não iniciado",
    EM_ANDAMENTO: "Em andamento",
    CONCLUIDO: "Concluído",
};

const CLASSES_STATUS: Record<MarcoProgressoUnidade["status"], string> = {
    NAO_INICIADO: "ds-status ds-status--neutro",
    EM_ANDAMENTO: "ds-status ds-status--alerta",
    CONCLUIDO: "ds-status ds-status--sucesso",
};

function extrairPendencias(erro: unknown): string[] {
    if (!(erro instanceof ApiError) || !erro.data || typeof erro.data !== "object") {
        return [];
    }
    const detail = (erro.data as { detail?: unknown }).detail;
    if (!detail || typeof detail !== "object") return [];
    const pendencias = (detail as { pendencias?: unknown }).pendencias;
    return Array.isArray(pendencias)
        ? pendencias.filter((item): item is string => typeof item === "string")
        : [];
}

export default function UnitMilestonesPanel({
    empreendimentoId,
    unidadeId,
}: UnitMilestonesPanelProps) {
    const [marcos, setMarcos] = useState<MarcoProgressoUnidade[]>([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState<string | null>(null);
    const [pendenciasBloqueio, setPendenciasBloqueio] = useState<{
        progressoId: number;
        itens: string[];
    } | null>(null);
    const [ocupadoMarcoId, setOcupadoMarcoId] = useState<number | null>(null);

    const carregar = useCallback(
        (signal?: AbortSignal) => {
            if (typeof listarMarcosProgressoUnidade !== "function") {
                return Promise.resolve().then(() => {
                    if (!signal?.aborted) setCarregando(false);
                });
            }
            return listarMarcosProgressoUnidade(empreendimentoId, unidadeId, { signal })
                .then((dados) => {
                    if (signal?.aborted) return;
                    setMarcos(dados);
                    setErro(null);
                })
                .catch((err) => {
                    if (signal?.aborted) return;
                    setErro(
                        err instanceof ApiError && err.message
                            ? err.message
                            : "Não foi possível carregar os marcos da unidade.",
                    );
                })
                .finally(() => {
                    if (!signal?.aborted) setCarregando(false);
                });
        },
        [empreendimentoId, unidadeId],
    );

    useEffect(() => {
        const controller = new AbortController();
        void carregar(controller.signal);
        return () => controller.abort();
    }, [carregar]);

    async function aoIniciar(item: MarcoProgressoUnidade) {
        setErro(null);
        setPendenciasBloqueio(null);
        setOcupadoMarcoId(item.marco_id);
        try {
            let progressoId = item.progresso_id;
            if (!progressoId) {
                const criado = await criarProgressoMarco(empreendimentoId, {
                    local_obra_id: unidadeId,
                    marco_id: item.marco_id,
                });
                progressoId = criado.id;
            }
            await iniciarProgressoMarco(empreendimentoId, progressoId);
            await carregar();
            window.dispatchEvent(new Event(PROGRESS_UPDATED_EVENT));
        } catch (err) {
            setErro(
                err instanceof ApiError && err.message
                    ? err.message
                    : "Não foi possível iniciar o marco.",
            );
        } finally {
            setOcupadoMarcoId(null);
        }
    }

    async function aoConcluir(item: MarcoProgressoUnidade) {
        if (!item.progresso_id) return;
        setErro(null);
        setPendenciasBloqueio(null);
        setOcupadoMarcoId(item.marco_id);
        try {
            await concluirProgressoMarco(empreendimentoId, item.progresso_id);
            await carregar();
            window.dispatchEvent(new Event(PROGRESS_UPDATED_EVENT));
        } catch (err) {
            const pendencias = extrairPendencias(err);
            if (pendencias.length > 0) {
                setPendenciasBloqueio({ progressoId: item.progresso_id, itens: pendencias });
            } else {
                setErro(
                    err instanceof ApiError && err.message
                        ? err.message
                        : "Não foi possível concluir o marco.",
                );
            }
        } finally {
            setOcupadoMarcoId(null);
        }
    }

    async function aoReabrir(item: MarcoProgressoUnidade) {
        if (!item.progresso_id) return;
        setErro(null);
        setPendenciasBloqueio(null);
        setOcupadoMarcoId(item.marco_id);
        try {
            await reabrirProgressoMarco(empreendimentoId, item.progresso_id);
            await carregar();
            window.dispatchEvent(new Event(PROGRESS_UPDATED_EVENT));
        } catch (err) {
            setErro(
                err instanceof ApiError && err.message
                    ? err.message
                    : "Não foi possível reabrir o marco.",
            );
        } finally {
            setOcupadoMarcoId(null);
        }
    }

    return (
        <section
            className="grid gap-3 border-t border-border-muted pt-4"
            aria-labelledby="marcos-unidade-titulo"
        >
            <header className="flex items-center justify-between gap-2">
                <h4
                    id="marcos-unidade-titulo"
                    className="m-0 font-label-sm text-label-sm uppercase tracking-wide text-foreground-muted"
                >
                    Execução dos marcos
                </h4>
                <span className="text-[11px] text-foreground-muted">{marcos.length} marco(s)</span>
            </header>

            {erro && <FeedbackBanner variant="error" message={erro} />}

            {pendenciasBloqueio && (
                <div
                    role="alert"
                    className="grid gap-2 rounded-md border border-[#f3d19e] bg-constructo-alerta-fundo p-3 text-xs text-constructo-alerta"
                >
                    <p className="m-0 font-semibold">
                        Protocolo de evidências pendente para conclusão:
                    </p>
                    <ul className="m-0 list-disc pl-4">
                        {pendenciasBloqueio.itens.map((pend) => (
                            <li key={pend}>{pend}</li>
                        ))}
                    </ul>
                    <Link
                        to={`/admin/empreendimentos/${empreendimentoId}/progressos/${pendenciasBloqueio.progressoId}/evidencias`}
                        className="font-semibold underline"
                    >
                        Registrar evidências obrigatórias &rarr;
                    </Link>
                </div>
            )}

            {carregando ? (
                <p className="m-0 text-xs text-foreground-muted">Carregando marcos...</p>
            ) : marcos.length === 0 ? (
                <p className="m-0 rounded-md border border-dashed border-border-muted px-3 py-2 text-xs text-foreground-muted">
                    Configure etapas e marcos na taxonomia para acompanhar a execução desta unidade.
                </p>
            ) : (
                <ul className="m-0 grid list-none gap-2 p-0">
                    {marcos.map((item) => {
                        const ocupado = ocupadoMarcoId === item.marco_id;
                        return (
                            <li
                                key={item.marco_id}
                                className="grid gap-2 rounded-md border border-border-control bg-surface-muted p-2.5 text-xs"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="m-0 truncate font-medium text-foreground-strong">
                                            {item.marco_nome}
                                        </p>
                                        <p className="m-0 truncate text-[11px] text-foreground-muted">
                                            {item.etapa_nome}
                                        </p>
                                    </div>
                                    <span className={CLASSES_STATUS[item.status]}>
                                        {ROTULOS_STATUS[item.status]}
                                    </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    {item.status === "NAO_INICIADO" && (
                                        <Button
                                            size="sm"
                                            variant="secondary"
                                            disabled={ocupado}
                                            isLoading={ocupado}
                                            onClick={() => void aoIniciar(item)}
                                        >
                                            Iniciar
                                        </Button>
                                    )}
                                    {item.status === "EM_ANDAMENTO" && (
                                        <>
                                            <Button
                                                size="sm"
                                                variant="primary"
                                                disabled={ocupado}
                                                isLoading={ocupado}
                                                onClick={() => void aoConcluir(item)}
                                            >
                                                Concluir
                                            </Button>
                                            {item.progresso_id && (
                                                <Link
                                                    to={`/admin/empreendimentos/${empreendimentoId}/progressos/${item.progresso_id}/evidencias`}
                                                    className="text-[11px] font-medium text-action-primary hover:underline"
                                                >
                                                    Evidências
                                                </Link>
                                            )}
                                        </>
                                    )}
                                    {item.status === "CONCLUIDO" && (
                                        <Button
                                            size="sm"
                                            variant="secondary"
                                            disabled={ocupado}
                                            isLoading={ocupado}
                                            onClick={() => void aoReabrir(item)}
                                        >
                                            Reabrir
                                        </Button>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
