import {
    Form,
    Link,
    NavLink,
    useActionData,
    useFetcher,
    useLoaderData,
} from "react-router-dom";

import EvidenceChecklist from "../../../componentes/EvidenceChecklist/EvidenceChecklist";
import {
    Button,
    FeedbackBanner,
    Input,
    Textarea,
} from "../../../componentes/ui";
import type { ProtocolEditorData } from "../../../features/protocolos/protocolos.loader";
import type {
    ItemProtocolo,
    ProtocoloEvidencia,
    StatusProtocolo,
} from "../../../features/protocolos/protocolos.service";
import { cn } from "../../../utils/classes";

type ResultadoAcao = { ok?: boolean; erro?: string };

export default function ProtocolEditor() {
    const { protocolos, protocolo } = useLoaderData() as ProtocolEditorData;
    const actionData = useActionData() as ResultadoAcao | undefined;

    return (
        <div className="grid min-w-0 gap-5 text-foreground">
            <ProtocolHeader protocolos={protocolos} selecionadoId={protocolo?.id ?? null} />
            <main className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.9fr)]">
                <section className="grid min-w-0 gap-5">
                    <ProtocolForm protocolo={protocolo} erroInicial={actionData?.erro} />
                    {protocolo && <ProtocolItemList protocolo={protocolo} />}
                </section>
                <ProtocolPreview protocolo={protocolo} />
            </main>
        </div>
    );
}

export function ProtocolHeader({
    protocolos,
    selecionadoId,
}: {
    protocolos: ProtocoloEvidencia[];
    selecionadoId: number | null;
}) {
    return (
        <header className="ds-panel grid gap-4 p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="grid gap-1">
                    <span className="subtitulo">Padronização</span>
                    <h2 className="m-0 font-display text-headline-md font-semibold text-foreground-strong">
                        Protocolos de evidências
                    </h2>
                    <p className="m-0 text-body-md text-foreground-muted">
                        Defina os registros necessários antes da conclusão de cada marco.
                    </p>
                </div>
                <Link
                    className="ds-focus-ring-offset inline-flex min-h-10 items-center justify-center rounded-md bg-brand px-4 py-2 text-[14px] font-semibold text-white no-underline transition-colors hover:bg-brand-hover"
                    to="/admin/protocolos"
                >
                    Novo protocolo
                </Link>
            </div>

            {protocolos.length > 0 && (
                <nav
                    className="flex flex-wrap gap-2 border-t border-border-muted pt-3"
                    aria-label="Protocolos cadastrados"
                >
                    {protocolos.map((protocolo) => {
                        const ativo = selecionadoId === protocolo.id;
                        return (
                            <NavLink
                                key={protocolo.id}
                                to={`/admin/protocolos/${protocolo.id}`}
                                aria-current={ativo ? "page" : undefined}
                                className={cn(
                                    "ds-focus-ring inline-flex items-center rounded-md border px-3 py-1.5 text-[13px] font-medium no-underline transition-colors",
                                    ativo
                                        ? "border-brand bg-surface-selected font-semibold text-brand"
                                        : "border-border-control bg-subtle text-foreground hover:bg-surface-hover hover:text-foreground-strong",
                                )}
                            >
                                {protocolo.nome}
                            </NavLink>
                        );
                    })}
                </nav>
            )}
        </header>
    );
}

export function ProtocolForm({
    protocolo,
    erroInicial,
}: {
    protocolo: ProtocoloEvidencia | null;
    erroInicial?: string;
}) {
    const fetcher = useFetcher();
    const resultado = fetcher.data as ResultadoAcao | undefined;
    const salvando = Boolean(protocolo && fetcher.state !== "idle");

    const conteudo = (
        <div className="grid gap-4">
            <input
                type="hidden"
                name="intencao"
                value={protocolo ? "editar-protocolo" : "criar-protocolo"}
            />
            <Input
                label="Nome"
                name="nome"
                required
                maxLength={200}
                defaultValue={protocolo?.nome ?? ""}
            />
            <Textarea
                label="Descrição"
                name="descricao"
                rows={3}
                defaultValue={protocolo?.descricao ?? ""}
            />
            <Input
                label="Quantidade mínima"
                name="quantidade_minima"
                type="number"
                required
                min={0}
                defaultValue={protocolo?.quantidade_minima ?? 0}
            />
            <div className="flex justify-end border-t border-border-muted pt-3">
                <Button
                    type="submit"
                    variant="primary"
                    isLoading={salvando}
                    loadingText="Salvando..."
                >
                    {protocolo ? "Salvar protocolo" : "Criar protocolo"}
                </Button>
            </div>
        </div>
    );

    return (
        <section className="ds-panel grid gap-4 p-5" aria-labelledby="protocol-form-title">
            <h3
                id="protocol-form-title"
                className="m-0 border-b border-border-muted pb-3 font-display text-headline-sm font-semibold text-foreground-strong"
            >
                {protocolo ? "Configuração do protocolo" : "Criar protocolo"}
            </h3>
            {protocolo ? (
                <fetcher.Form method="post">{conteudo}</fetcher.Form>
            ) : (
                <Form method="post">{conteudo}</Form>
            )}
            {(resultado?.erro || erroInicial) && (
                <FeedbackBanner
                    variant="error"
                    message={resultado?.erro || erroInicial}
                />
            )}
            {resultado?.ok && (
                <FeedbackBanner variant="success" message="Alterações salvas." />
            )}
        </section>
    );
}

export function ProtocolItemList({ protocolo }: { protocolo: ProtocoloEvidencia }) {
    const itens = [...protocolo.itens].sort((a, b) => a.ordem - b.ordem || a.id - b.id);
    const fetcher = useFetcher();
    const resultado = fetcher.data as ResultadoAcao | undefined;

    return (
        <section className="ds-panel grid gap-4 p-5" aria-labelledby="protocol-items-title">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-muted pb-3">
                <div>
                    <h3 id="protocol-items-title" className="m-0 font-display text-headline-sm font-semibold text-foreground-strong">
                        Itens esperados
                    </h3>
                    <p className="m-0 mt-0.5 text-[12px] text-foreground-muted">
                        Use a ordem numérica para organizar o checklist.
                    </p>
                </div>
                <span className="rounded border border-border-control bg-subtle px-2.5 py-1 font-mono text-[12px] text-foreground-muted">
                    {itens.length} item(ns)
                </span>
            </div>

            <div className="grid gap-3">
                {itens.map((item) => <ProtocolItem key={item.id} item={item} />)}
                {itens.length === 0 && (
                    <p className="m-0 rounded-md border border-dashed border-border-control bg-subtle px-4 py-4 text-center text-[13px] text-foreground-muted">
                        Nenhum item cadastrado.
                    </p>
                )}
            </div>

            <fetcher.Form
                method="post"
                className="grid gap-3 rounded-lg border border-border-control bg-subtle p-4"
            >
                <input type="hidden" name="intencao" value="criar-item" />
                <h4 className="m-0 text-[14px] font-semibold text-foreground-strong">
                    Adicionar item
                </h4>
                <div className="grid gap-3 sm:grid-cols-3">
                    <Input label="Nome" name="nome" required maxLength={200} />
                    <Input label="Descrição" name="descricao" />
                    <Input label="Ordem" name="ordem" type="number" min={0} defaultValue={itens.length} />
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-foreground">
                    <input
                        className="h-4 w-4 min-h-0 w-auto accent-brand"
                        name="obrigatorio"
                        type="checkbox"
                        value="true"
                        defaultChecked
                    />
                    Obrigatório
                </label>
                <div className="flex justify-end">
                    <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        isLoading={fetcher.state !== "idle"}
                        loadingText="Adicionando..."
                    >
                        Adicionar item
                    </Button>
                </div>
            </fetcher.Form>
            {resultado?.erro && <FeedbackBanner variant="error" message={resultado.erro} />}
        </section>
    );
}

export function ProtocolItem({ item }: { item: ItemProtocolo }) {
    const editar = useFetcher();
    const remover = useFetcher();
    const resultado = (editar.data ?? remover.data) as ResultadoAcao | undefined;

    return (
        <article className="grid gap-3 rounded-lg border border-border-control bg-subtle p-4">
            <editar.Form method="post" className="grid gap-3">
                <input type="hidden" name="intencao" value="editar-item" />
                <input type="hidden" name="item_id" value={item.id} />
                <div className="grid gap-3 sm:grid-cols-3">
                    <Input label="Nome" name="nome" required defaultValue={item.nome} />
                    <Input label="Descrição" name="descricao" defaultValue={item.descricao ?? ""} />
                    <Input label="Ordem" name="ordem" type="number" min={0} defaultValue={item.ordem} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-foreground">
                        <input
                            className="h-4 w-4 min-h-0 w-auto accent-brand"
                            name="obrigatorio"
                            type="checkbox"
                            value="true"
                            defaultChecked={item.obrigatorio}
                        />
                        Obrigatório
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="submit"
                            variant="secondary"
                            size="sm"
                            isLoading={editar.state !== "idle"}
                        >
                            Salvar item
                        </Button>
                    </div>
                </div>
            </editar.Form>
            <div className="flex justify-end border-t border-border-muted pt-2">
                <remover.Form method="post">
                    <input type="hidden" name="intencao" value="remover-item" />
                    <input type="hidden" name="item_id" value={item.id} />
                    <Button
                        type="submit"
                        variant="danger"
                        size="sm"
                        isLoading={remover.state !== "idle"}
                        aria-label={`Remover ${item.nome}`}
                    >
                        Remover
                    </Button>
                </remover.Form>
            </div>
            {resultado?.erro && <FeedbackBanner variant="error" message={resultado.erro} />}
        </article>
    );
}

export function ProtocolPreview({ protocolo }: { protocolo: ProtocoloEvidencia | null }) {
    if (!protocolo) {
        return (
            <aside className="ds-panel grid gap-2 p-5 lg:sticky lg:top-4">
                <h3 className="m-0 font-display text-headline-sm font-semibold text-foreground-strong">
                    Prévia do checklist
                </h3>
                <p className="m-0 text-[13px] leading-5 text-foreground-muted">
                    Crie um protocolo para visualizar como o checklist será apresentado.
                </p>
            </aside>
        );
    }

    const itens = [...protocolo.itens]
        .sort((a, b) => a.ordem - b.ordem || a.id - b.id)
        .map((item) => ({ ...item, concluido: false, evidencias_registradas: 0 }));
    const pendentes = itens.filter((item) => item.obrigatorio);
    const status: StatusProtocolo = {
        estado: protocolo.quantidade_minima === 0 && pendentes.length === 0 ? "COMPLETO" : "INCOMPLETO",
        protocolo,
        quantidade_registrada: 0,
        quantidade_minima: protocolo.quantidade_minima,
        quantidade_atendida: protocolo.quantidade_minima === 0,
        itens,
        itens_obrigatorios_pendentes: pendentes,
        pendencias: [
            ...(protocolo.quantidade_minima > 0
                ? [`quantidade mínima: 0 de ${protocolo.quantidade_minima} evidências`]
                : []),
            ...pendentes.map((item) => `item obrigatório sem evidência: ${item.nome}`),
        ],
    };

    return (
        <aside className="ds-panel grid gap-3 p-5 lg:sticky lg:top-4">
            <h3 className="m-0 font-display text-headline-sm font-semibold text-foreground-strong">
                Prévia do checklist
            </h3>
            <EvidenceChecklist status={status} />
        </aside>
    );
}

