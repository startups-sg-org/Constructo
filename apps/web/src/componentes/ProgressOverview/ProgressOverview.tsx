import { useCallback, useEffect, useState } from "react";

import {
    obterProgressoLocal,
    type ProgressoLocal,
} from "../../features/empreendimentos/empreendimentos.service";
import "./ProgressOverview.css";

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
        return <section className="progress-overview" aria-busy="true"><p role="status">Carregando progresso...</p></section>;
    }

    if (erro) {
        return (
            <section className="progress-overview progress-overview--erro">
                <p role="alert">{erro}</p>
                <button className="botao secundario" type="button" onClick={() => void carregar()}>
                    Tentar novamente
                </button>
            </section>
        );
    }

    if (!dados) return null;

    return (
        <section className="progress-overview" aria-labelledby={`progresso-local-${localId}`}>
            <header className="progress-overview__cabecalho">
                <div>
                    <span className="subtitulo">Progresso geral</span>
                    <h4 id={`progresso-local-${localId}`}>{dados.local.nome}</h4>
                </div>
                <strong>{dados.progresso}%</strong>
            </header>
            <progress
                aria-label={`Progresso geral de ${dados.local.nome}`}
                max={100}
                value={dados.progresso}
            />
            <dl className="progress-overview__contadores">
                <div><dt>Total</dt><dd>{dados.total_marcos}</dd></div>
                <div><dt>Concluídos</dt><dd>{dados.concluidos}</dd></div>
                <div><dt>Em andamento</dt><dd>{dados.em_andamento}</dd></div>
                <div><dt>Não iniciados</dt><dd>{dados.nao_iniciados}</dd></div>
            </dl>
            {dados.total_marcos === 0 ? (
                <p className="progress-overview__vazio">Ainda não há marcos aplicáveis a este local.</p>
            ) : dados.progresso_por_etapa.length > 0 && (
                <div className="progress-overview__etapas">
                    <h5>Etapas</h5>
                    <ul>
                        {dados.progresso_por_etapa.map((etapa) => (
                            <li key={etapa.etapa_id}>
                                <span>{etapa.nome}</span>
                                <strong>{etapa.percentual}%</strong>
                                <progress
                                    aria-label={`Progresso da etapa ${etapa.nome}`}
                                    max={100}
                                    value={etapa.percentual}
                                />
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            <button
                className="progress-overview__atualizar"
                type="button"
                disabled={carregando}
                onClick={() => void carregar()}
            >
                {carregando ? "Atualizando..." : "Atualizar progresso"}
            </button>
        </section>
    );
}
