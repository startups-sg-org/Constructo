import { useEffect, useRef, useState } from "react";
import { useFetcher, useLoaderData } from "react-router-dom";

import EvidenceChecklist from "../../../componentes/EvidenceChecklist/EvidenceChecklist";
import { PROGRESS_UPDATED_EVENT } from "../../../componentes/ProgressOverview/ProgressOverview";
import ProtocolStatusIndicator from "../../../componentes/ProtocolStatusIndicator/ProtocolStatusIndicator";
import {
    Button,
    FeedbackBanner,
    Input,
    Textarea,
} from "../../../componentes/ui";
import type { carregarChecklistEvidencias } from "../../../features/protocolos/evidencias.loader";

type ResultadoAcao = { ok?: boolean; erro?: string };

export default function EvidenceCapturePage() {
    const { status } = useLoaderData() as Awaited<ReturnType<typeof carregarChecklistEvidencias>>;
    const [itemSelecionado, setItemSelecionado] = useState<number | null>(null);
    const fetcher = useFetcher();
    const resultado = fetcher.data as ResultadoAcao | undefined;
    const ultimoResultadoNotificado = useRef<ResultadoAcao | undefined>(undefined);

    useEffect(() => {
        if (
            fetcher.state === "idle" &&
            resultado?.ok &&
            ultimoResultadoNotificado.current !== resultado
        ) {
            ultimoResultadoNotificado.current = resultado;
            window.dispatchEvent(new Event(PROGRESS_UPDATED_EVENT));
        }
    }, [fetcher.state, resultado]);

    return (
        <div className="grid gap-5">
            <ProtocolStatusIndicator
                estado={status.estado}
                quantidadeRegistrada={status.quantidade_registrada}
                quantidadeMinima={status.quantidade_minima}
                pendencias={status.pendencias}
            />
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.85fr)]">
                <EvidenceChecklist
                    status={status}
                    selecionadoId={itemSelecionado}
                    onSelectItem={setItemSelecionado}
                />
                <section className="ds-panel grid gap-4 p-5" aria-labelledby="nova-evidencia">
                    <div className="grid gap-1 border-b border-border-muted pb-3">
                        <h3 id="nova-evidencia" className="m-0 font-display text-headline-sm font-semibold text-foreground-strong">
                            Adicionar evidência
                        </h3>
                        <p className="m-0 text-[13px] leading-5 text-foreground-muted">
                            {itemSelecionado
                                ? `A evidência será relacionada a “${status.itens.find((item) => item.id === itemSelecionado)?.nome}”.`
                                : "Selecione um item do checklist ou registre uma evidência geral."}
                        </p>
                    </div>
                    <fetcher.Form method="post" className="grid gap-3">
                        <input
                            type="hidden"
                            name="item_protocolo_id"
                            value={itemSelecionado ?? ""}
                        />
                        <Input
                            label="URL do arquivo"
                            name="arquivo_url"
                            type="url"
                            placeholder="https://..."
                            required
                        />
                        <Textarea
                            label="Descrição"
                            name="descricao"
                            rows={3}
                        />
                        <div className="flex justify-end pt-1">
                            <Button
                                type="submit"
                                variant="primary"
                                isLoading={fetcher.state !== "idle"}
                                loadingText="Registrando..."
                            >
                                Registrar evidência
                            </Button>
                        </div>
                    </fetcher.Form>
                    {resultado?.erro && <FeedbackBanner variant="error" message={resultado.erro} />}
                    {resultado?.ok && (
                        <FeedbackBanner
                            variant="success"
                            message="Evidência registrada e checklist atualizado."
                        />
                    )}
                </section>
            </div>
        </div>
    );
}

