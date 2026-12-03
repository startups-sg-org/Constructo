import { useCallback, useEffect, useState } from "react";

import {
    obterProgressoLocal,
    type ProgressoLocal,
} from "../../features/empreendimentos/empreendimentos.service";
import { Button, FeedbackBanner } from "../ui";

export const PROGRESS_UPDATED_EVENT = "constructo:progress-updated";

type ProgressOverviewProps = {
    localId: number;
};

export default function ProgressOverview({ localId }: ProgressOverviewProps) {
    const [dados, setDados] = useState<ProgressoLocal | null>(null);
    const [erro, setErro] = useState<string | null>(null);
    const [carregando, setCarregando] = useState(true);

    const carregar = useCallback(async (signal?: AbortSignal) => {
        setCarregando(true);
        setErro(null);
        try {
            setDados(await obterProgressoLocal(localId, { signal }));
        } catch (error) {
            if (error instanceof DOMException && error.name === "AbortError") return;
            setDados(null);
            setErro(error instanceof Error ? error.message : "Não foi possível carregar o progresso.");
        } finally {
            if (!signal?.aborted) setCarregando(false);
        }
    }, [localId]);

    useEffect(() => {
        const controller = new AbortController();
        const inicio = window.setTimeout(() => void carregar(controller.signal), 0);
        const atualizar = () => void carregar();
        window.addEventListener(PROGRESS_UPDATED_EVENT, atualizar);
        return () => {
            controller.abort();
            window.clearTimeout(inicio);
            window.removeEventListener(PROGRESS_UPDATED_EVENT, atualizar);
        };
    }, [carregar]);

    if (carregando && !dados) {
        return (
            <section className="grid gap-3 rounded-lg border border-border-card bg-card p-4" aria-busy="true">
                <p className="m-0 text-body-sm text-foreground-muted" role="status">
                    Carregando progresso...
                </p>
            </section>
        );
    }

    if (erro) {
        return (
            <FeedbackBanner
                variant="error"
                message={erro}
                action={
                    <Button variant="secondary" size="sm" onClick={() => void carregar()}>
                        Tentar novamente
                    </Button>
                }
            />
        );
    }

    if (!dados) return null;

    return (
        <section
            className="grid gap-4 rounded-lg border border-border-card bg-card p-4"
            aria-labelledby={`progresso-local-${localId}`}
        >
            <header className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <span className="subtitulo">Progresso geral</span>
                    <h4 className="m-0 truncate font-display text-headline-sm font-semibold text-foreground-strong" id={`progresso-local-${localId}`}>
                        {dados.local.nome}
                    </h4>
                </div>
                <strong className="font-display text-[22px] font-bold text-brand">
                    {dados.progresso}%
                </strong>
            </header>
            <progress
                className="h-2.5 w-full overflow-hidden rounded-full accent-brand"
                aria-label={`Progresso geral de ${dados.local.nome}`}
                max={100}
                value={dados.progresso}
            />
            <dl className="m-0 grid grid-cols-2 gap-2">
                <div className="rounded-md bg-subtle px-3 py-2">
                    <dt className="text-[11px] font-medium text-foreground-muted">Total</dt>
                    <dd className="m-0 text-[16px] font-semibold text-foreground-strong">{dados.total_marcos}</dd>
                </div>
                <div className="rounded-md bg-subtle px-3 py-2">
                    <dt className="text-[11px] font-medium text-foreground-muted">Concluídos</dt>
                    <dd className="m-0 text-[16px] font-semibold text-success">{dados.concluidos}</dd>
                </div>
                <div className="rounded-md bg-subtle px-3 py-2">
                    <dt className="text-[11px] font-medium text-foreground-muted">Em andamento</dt>
                    <dd className="m-0 text-[16px] font-semibold text-info">{dados.em_andamento}</dd>
                </div>
                <div className="rounded-md bg-subtle px-3 py-2">
                    <dt className="text-[11px] font-medium text-foreground-muted">Não iniciados</dt>
                    <dd className="m-0 text-[16px] font-semibold text-foreground-muted">{dados.nao_iniciados}</dd>
                </div>
            </dl>
            {dados.total_marcos === 0 ? (
                <p className="m-0 rounded-md border border-dashed border-border-muted px-3 py-2 text-[12px] text-foreground-muted">
                    Ainda não há marcos aplicáveis a este local.
                </p>
            ) : dados.progresso_por_etapa.length > 0 && (
                <div className="grid gap-2 border-t border-border-muted pt-3">
                    <h5 className="m-0 text-[12px] font-semibold uppercase tracking-wide text-foreground-muted">
                        Etapas
                    </h5>
                    <ul className="m-0 grid list-none gap-2 p-0">
                        {dados.progresso_por_etapa.map((etapa) => (
                            <li key={etapa.etapa_id} className="grid gap-1">
                                <div className="flex items-center justify-between gap-2 text-[12px]">
                                    <span className="truncate text-foreground">{etapa.nome}</span>
                                    <strong className="font-semibold text-foreground-strong">{etapa.percentual}%</strong>
                                </div>
                                <progress
                                    className="h-2 w-full overflow-hidden rounded-full accent-brand"
                                    aria-label={`Progresso da etapa ${etapa.nome}`}
                                    max={100}
                                    value={etapa.percentual}
                                />
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            <Button
                variant="secondary"
                size="sm"
                fullWidth
                isLoading={carregando}
                loadingText="Atualizando..."
                onClick={() => void carregar()}
            >
                Atualizar progresso
            </Button>
        </section>
    );
}
