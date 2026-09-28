import { useState } from "react";
import { useFetcher, useLoaderData } from "react-router-dom";

import EvidenceChecklist from "../../../componentes/EvidenceChecklist/EvidenceChecklist";
import ProtocolStatusIndicator from "../../../componentes/ProtocolStatusIndicator/ProtocolStatusIndicator";
import type { carregarChecklistEvidencias } from "../../../features/protocolos/evidencias.loader";
import "./EvidenceCapturePage.css";

type ResultadoAcao = { ok?: boolean; erro?: string };

export default function EvidenceCapturePage() {
    const { status } = useLoaderData() as Awaited<ReturnType<typeof carregarChecklistEvidencias>>;
    const [itemSelecionado, setItemSelecionado] = useState<number | null>(null);
    const fetcher = useFetcher();
    const resultado = fetcher.data as ResultadoAcao | undefined;


    return (
        <div className="evidence-capture-page">
            <ProtocolStatusIndicator
                estado={status.estado}
                quantidadeRegistrada={status.quantidade_registrada}
                quantidadeMinima={status.quantidade_minima}
                pendencias={status.pendencias}
            />
            <div className="evidence-capture-page__grid">
                <EvidenceChecklist
                    status={status}
                    selecionadoId={itemSelecionado}
                    onSelectItem={setItemSelecionado}
                />
                <section className="evidence-capture-page__form" aria-labelledby="nova-evidencia">
                    <h3 id="nova-evidencia">Adicionar evidência</h3>
                    <p>
                        {itemSelecionado
                            ? `A evidência será relacionada a “${status.itens.find((item) => item.id === itemSelecionado)?.nome}”.`
                            : "Selecione um item do checklist ou registre uma evidência geral."}
                    </p>
                    <fetcher.Form method="post">
                        <input
                            type="hidden"
                            name="item_protocolo_id"
                            value={itemSelecionado ?? ""}
                        />
                        <label>
                            URL do arquivo
                            <input
                                name="arquivo_url"
                                type="url"
                                placeholder="https://..."
                                required
                            />
                        </label>
                        <label>
                            Descrição
                            <textarea name="descricao" rows={3} />
                        </label>
                        <button type="submit" disabled={fetcher.state !== "idle"}>
                            {fetcher.state !== "idle" ? "Registrando..." : "Registrar evidência"}
                        </button>
                    </fetcher.Form>
                    {resultado?.erro && <p role="alert">{resultado.erro}</p>}
                    {resultado?.ok && <p role="status">Evidência registrada e checklist atualizado.</p>}
                </section>
            </div>
        </div>
    );
}

