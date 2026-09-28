import {
    Form,
    Link,
    NavLink,
    useActionData,
    useFetcher,
    useLoaderData,
} from "react-router-dom";

import EvidenceChecklist from "../../../componentes/EvidenceChecklist/EvidenceChecklist";
import type { ProtocolEditorData } from "../../../features/protocolos/protocolos.loader";
import type {
    ItemProtocolo,
    ProtocoloEvidencia,
    StatusProtocolo,
} from "../../../features/protocolos/protocolos.service";
import "./ProtocolEditor.css";

type ResultadoAcao = { ok?: boolean; erro?: string };

export default function ProtocolEditor() {
    const { protocolos, protocolo } = useLoaderData() as ProtocolEditorData;
    const actionData = useActionData() as ResultadoAcao | undefined;

    return (
        <div className="protocol-editor">
            <ProtocolHeader protocolos={protocolos} selecionadoId={protocolo?.id ?? null} />
            <main className="protocol-editor__workspace">
                <section className="protocol-editor__canvas">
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
        <header className="protocol-header">
            <div>
                <span>Padronização</span>
                <h2>Protocolos de evidências</h2>
                <p>Defina os registros necessários antes da conclusão de cada marco.</p>
            </div>
            <Link className="protocol-editor__primary-link" to="/admin/protocolos">
                Novo protocolo
            </Link>
            {protocolos.length > 0 && (
                <nav aria-label="Protocolos cadastrados">
                    {protocolos.map((protocolo) => (
                        <NavLink
                            key={protocolo.id}
                            to={`/admin/protocolos/${protocolo.id}`}
                            aria-current={selecionadoId === protocolo.id ? "page" : undefined}
                        >
                            {protocolo.nome}
                        </NavLink>
                    ))}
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
    const conteudo = (
        <>
            <input
                type="hidden"
                name="intencao"
                value={protocolo ? "editar-protocolo" : "criar-protocolo"}
            />
            <label>
                Nome
                <input name="nome" required maxLength={200} defaultValue={protocolo?.nome ?? ""} />
            </label>
            <label>
                Descrição
                <textarea name="descricao" rows={3} defaultValue={protocolo?.descricao ?? ""} />
            </label>
            <label>
                Quantidade mínima
                <input
                    name="quantidade_minima"
                    type="number"
                    required
                    min={0}
                    defaultValue={protocolo?.quantidade_minima ?? 0}
                />
            </label>
            <button type="submit" disabled={protocolo ? fetcher.state !== "idle" : false}>
                {protocolo && fetcher.state !== "idle"
                    ? "Salvando..."
                    : protocolo ? "Salvar protocolo" : "Criar protocolo"}
            </button>
        </>
    );

    return (
        <section className="protocol-form" aria-labelledby="protocol-form-title">
            <h3 id="protocol-form-title">
                {protocolo ? "Configuração do protocolo" : "Criar protocolo"}
            </h3>
            {protocolo ? (
                <fetcher.Form method="post">{conteudo}</fetcher.Form>
            ) : (
                <Form method="post">{conteudo}</Form>
            )}
            {(resultado?.erro || erroInicial) && (
                <p className="protocol-editor__error" role="alert">
                    {resultado?.erro || erroInicial}
                </p>
            )}
            {resultado?.ok && <p className="protocol-editor__success" role="status">Alterações salvas.</p>}
        </section>
    );
}

export function ProtocolItemList({ protocolo }: { protocolo: ProtocoloEvidencia }) {
    const itens = [...protocolo.itens].sort((a, b) => a.ordem - b.ordem || a.id - b.id);
    const fetcher = useFetcher();
    const resultado = fetcher.data as ResultadoAcao | undefined;

    return (
        <section className="protocol-item-list" aria-labelledby="protocol-items-title">
            <div className="protocol-item-list__heading">
                <div>
                    <h3 id="protocol-items-title">Itens esperados</h3>
                    <p>Use a ordem numérica para organizar o checklist.</p>
                </div>
                <span>{itens.length} item(ns)</span>
            </div>

            <div className="protocol-item-list__items">
                {itens.map((item) => <ProtocolItem key={item.id} item={item} />)}
                {itens.length === 0 && <p className="protocol-item-list__empty">Nenhum item cadastrado.</p>}
            </div>

            <fetcher.Form method="post" className="protocol-item-list__new">
                <input type="hidden" name="intencao" value="criar-item" />
                <h4>Adicionar item</h4>
                <label>
                    Nome
                    <input name="nome" required maxLength={200} />
                </label>
                <label>
                    Descrição
                    <input name="descricao" />
                </label>
                <label>
                    Ordem
                    <input name="ordem" type="number" min={0} defaultValue={itens.length} />
                </label>
                <label className="protocol-editor__checkbox">
                    <input name="obrigatorio" type="checkbox" value="true" defaultChecked />
                    Obrigatório
                </label>
                <button type="submit" disabled={fetcher.state !== "idle"}>
                    {fetcher.state !== "idle" ? "Adicionando..." : "Adicionar item"}
                </button>
            </fetcher.Form>
            {resultado?.erro && <p className="protocol-editor__error" role="alert">{resultado.erro}</p>}
        </section>
    );
}

export function ProtocolItem({ item }: { item: ItemProtocolo }) {
    const editar = useFetcher();
    const remover = useFetcher();
    const resultado = (editar.data ?? remover.data) as ResultadoAcao | undefined;

    return (
        <article className="protocol-item">
            <editar.Form method="post">
                <input type="hidden" name="intencao" value="editar-item" />
                <input type="hidden" name="item_id" value={item.id} />
                <label>
                    Nome
                    <input name="nome" required defaultValue={item.nome} />
                </label>
                <label>
                    Descrição
                    <input name="descricao" defaultValue={item.descricao ?? ""} />
                </label>
                <label>
                    Ordem
                    <input name="ordem" type="number" min={0} defaultValue={item.ordem} />
                </label>
                <label className="protocol-editor__checkbox">
                    <input
                        name="obrigatorio"
                        type="checkbox"
                        value="true"
                        defaultChecked={item.obrigatorio}
                    />
                    Obrigatório
                </label>
                <button type="submit" disabled={editar.state !== "idle"}>Salvar item</button>
            </editar.Form>
            <remover.Form method="post">
                <input type="hidden" name="intencao" value="remover-item" />
                <input type="hidden" name="item_id" value={item.id} />
                <button
                    className="protocol-item__remove"
                    type="submit"
                    disabled={remover.state !== "idle"}
                    aria-label={`Remover ${item.nome}`}
                >
                    Remover
                </button>
            </remover.Form>
            {resultado?.erro && <p className="protocol-editor__error" role="alert">{resultado.erro}</p>}
        </article>
    );
}

export function ProtocolPreview({ protocolo }: { protocolo: ProtocoloEvidencia | null }) {
    if (!protocolo) {
        return (
            <aside className="protocol-preview">
                <h3>Prévia do checklist</h3>
                <p>Crie um protocolo para visualizar como o checklist será apresentado.</p>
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
        <aside className="protocol-preview">
            <h3>Prévia do checklist</h3>
            <EvidenceChecklist status={status} />
        </aside>
    );
}

