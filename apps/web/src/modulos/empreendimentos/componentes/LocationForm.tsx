import type { EstruturaLocal } from "@constructo/shared";
import { useEffect } from "react";
import { useFetcher } from "react-router-dom";

import { Button, FeedbackBanner, Input } from "../../../componentes/ui";
import type { LocalRaizActionData } from "../../../features/empreendimentos/empreendimentos.action";

type LocationFormProps = {
    local: EstruturaLocal;
    onCancel: () => void;
    onSaved: () => void;
};

export default function LocationForm({ local, onCancel, onSaved }: LocationFormProps) {
    const fetcher = useFetcher<LocalRaizActionData>();
    const salvando = fetcher.state !== "idle";
    const resposta = fetcher.data?.intencao === "edicao"
        && fetcher.data.localId === local.id
        ? fetcher.data
        : undefined;

    useEffect(() => {
        if (resposta?.ok) onSaved();
    }, [onSaved, resposta]);

    return (
        <fetcher.Form
            method="post"
            className="grid gap-4 border-t border-border-muted pt-4"
            aria-label={`Editar ${local.nome}`}
            aria-busy={salvando}
            noValidate
        >
            <input type="hidden" name="intencao" value="editar-local" />
            <input type="hidden" name="local_id" value={local.id} />
            <div className="grid gap-3">
                <Input
                    id={`editar-local-nome-${local.id}`}
                    label="Nome"
                    required
                    name="nome"
                    type="text"
                    maxLength={200}
                    defaultValue={local.nome}
                    disabled={salvando}
                    error={!resposta?.ok ? resposta?.campos?.nome : undefined}
                />
                <Input
                    id={`editar-local-ordem-${local.id}`}
                    label="Ordem"
                    required
                    name="ordem"
                    type="number"
                    min="0"
                    step="1"
                    defaultValue={local.ordem}
                    disabled={salvando}
                    error={!resposta?.ok ? resposta?.campos?.ordem : undefined}
                />
            </div>
            {!resposta?.ok && resposta?.erro && !resposta.campos && (
                <FeedbackBanner variant="error" message={resposta.erro} />
            )}
            <div className="grid grid-cols-2 gap-2 border-t border-border-muted pt-3">
                <Button variant="secondary" size="sm" onClick={onCancel} disabled={salvando}>
                    Cancelar
                </Button>
                <Button
                    variant="primary"
                    size="sm"
                    type="submit"
                    isLoading={salvando}
                    loadingText="Salvando..."
                    leftIcon={<i className="bi bi-check-lg" aria-hidden="true" />}
                >
                    Salvar alterações
                </Button>
            </div>
        </fetcher.Form>
    );
}
