import type { EstruturaLocal, LocalObra } from "@constructo/shared";
import { useEffect } from "react";
import { useFetcher } from "react-router-dom";

import {
    Button,
    FeedbackBanner,
    Input,
    Select,
} from "../../../componentes/ui";
import type { LocalRaizActionData } from "../../../features/empreendimentos/empreendimentos.action";

export type TipoCriacaoLocal = "raiz" | "pavimento" | "unidade";

type LocationCreationFormProps = {
    tipo: TipoCriacaoLocal;
    parent?: EstruturaLocal;
    onCancel: () => void;
    onCreated: (local: LocalObra, tipo: TipoCriacaoLocal, parentId?: number) => void;
};

const configuracoes = {
    raiz: {
        titulo: "Adicionar torre ou bloco",
        descricao: "Crie o primeiro nível da estrutura física do empreendimento.",
        intencao: "adicionar-raiz",
        botao: "Adicionar torre/bloco",
    },
    pavimento: {
        titulo: "Adicionar pavimento",
        descricao: "Cadastre um pavimento no local selecionado.",
        intencao: "adicionar-pavimento",
        botao: "Adicionar pavimento",
    },
    unidade: {
        titulo: "Adicionar unidade",
        descricao: "Cadastre uma unidade no pavimento selecionado.",
        intencao: "adicionar-unidade",
        botao: "Adicionar unidade",
    },
} as const;

const estilos = {
    painel: "grid gap-4 rounded-md border border-border-muted bg-surface-muted p-4",
    cabecalho: "grid gap-1",
    titulo: "m-0 font-headline-sm text-headline-sm font-semibold text-foreground-strong",
    descricao: "m-0 font-body-sm text-body-sm text-foreground-muted",
    formulario: "grid gap-4",
    campos: "grid gap-3 sm:grid-cols-2",
    acoes: "flex flex-wrap justify-end gap-2 border-t border-border-muted pt-3",
} as const;

export default function LocationCreationForm({
    tipo,
    parent,
    onCancel,
    onCreated,
}: LocationCreationFormProps) {
    const fetcher = useFetcher<LocalRaizActionData>();
    const configuracao = configuracoes[tipo];
    const enviando = fetcher.state !== "idle";
    const resposta = fetcher.data?.intencao === tipo
        && (tipo === "raiz" || fetcher.data.parentId === parent?.id)
        ? fetcher.data
        : undefined;
    const nomeFormulario = tipo === "raiz"
        ? "Adicionar torre ou bloco"
        : `${configuracao.titulo} em ${parent?.nome ?? "local selecionado"}`;

    useEffect(() => {
        if (resposta?.ok) onCreated(resposta.local, tipo, parent?.id);
    }, [onCreated, parent?.id, resposta, tipo]);

    return (
        <section className={estilos.painel} aria-labelledby={`criar-local-${tipo}-titulo`}>
            <header className={estilos.cabecalho}>
                <h3 className={estilos.titulo} id={`criar-local-${tipo}-titulo`}>{configuracao.titulo}</h3>
                <p className={estilos.descricao}>
                    {configuracao.descricao}{parent ? ` Local superior: ${parent.nome}.` : ""}
                </p>
            </header>

            <fetcher.Form
                className={estilos.formulario}
                method="post"
                aria-label={nomeFormulario}
                aria-busy={enviando}
                noValidate
            >
                <input type="hidden" name="intencao" value={configuracao.intencao} />
                {parent && <input type="hidden" name="parent_id" value={parent.id} />}

                <div className={estilos.campos}>
                    <Input
                        id={`novo-local-${tipo}-nome`}
                        label="Nome"
                        required
                        name="nome"
                        type="text"
                        maxLength={200}
                        disabled={enviando}
                        error={!resposta?.ok ? resposta?.campos?.nome : undefined}
                        wrapperClassName={tipo === "raiz" ? "sm:col-span-2" : undefined}
                    />

                    {tipo === "raiz" && (
                        <Select
                            id="novo-local-raiz-tipo"
                            label="Tipo"
                            required
                            name="tipo"
                            defaultValue="TORRE"
                            disabled={enviando}
                            error={!resposta?.ok ? resposta?.campos?.tipo : undefined}
                        >
                            <option value="TORRE">Torre</option>
                            <option value="BLOCO">Bloco</option>
                        </Select>
                    )}

                    <Input
                        id={`novo-local-${tipo}-ordem`}
                        label="Ordem"
                        required
                        name="ordem"
                        type="number"
                        min="0"
                        step="1"
                        defaultValue="0"
                        disabled={enviando}
                        error={!resposta?.ok ? resposta?.campos?.ordem : undefined}
                    />
                </div>

                {!resposta?.ok && resposta?.erro && (
                    <FeedbackBanner variant="error" message={resposta.erro} />
                )}

                <div className={estilos.acoes}>
                    <Button variant="secondary" size="sm" disabled={enviando} onClick={onCancel}>
                        Cancelar
                    </Button>
                    <Button
                        variant="primary"
                        size="sm"
                        type="submit"
                        isLoading={enviando}
                        loadingText="Adicionando..."
                        leftIcon={<i className="bi bi-plus-lg" aria-hidden="true" />}
                    >
                        {configuracao.botao}
                    </Button>
                </div>
            </fetcher.Form>
        </section>
    );
}
