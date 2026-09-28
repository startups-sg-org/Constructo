import { useEffect, useMemo, useState } from "react";
import { Link, useFetcher, useLoaderData } from "react-router-dom";

import CabecalhoSecao from "../../../componentes/CabecalhoSecao/CabecalhoSecao";
import EstadoVazio from "../../../componentes/EstadoVazio/EstadoVazio";
import type { Etapa, Marco } from "../../../features/empreendimentos/empreendimentos.service";
import type { carregarTaxonomia } from "../../../features/empreendimentos/taxonomia.loader";
import "./TaxonomyEditor.css";

type TipoItem = "etapa" | "marco";
type Selecao = { tipo: TipoItem; id: number };
type ModoFormulario =
    | { tipo: "criar-etapa"; parentId?: number }
    | { tipo: "criar-marco"; etapaId: number }
    | { tipo: "editar"; item: Etapa | Marco; itemTipo: TipoItem };
type RespostaAction = { ok: boolean; erro?: string; item?: Etapa | Marco };

function ordenar<T extends { id: number; ordem: number }>(itens: T[] | undefined): T[] {
    return [...(itens ?? [])].sort((a, b) => a.ordem - b.ordem || a.id - b.id);
}

function encontrarItem(etapas: Etapa[], selecao?: Selecao): Etapa | Marco | undefined {
    if (!selecao) return undefined;
    for (const etapa of etapas) {
        if (selecao.tipo === "etapa" && etapa.id === selecao.id) return etapa;
        const marco = etapa.marcos?.find((item) => selecao.tipo === "marco" && item.id === selecao.id);
        if (marco) return marco;
        const descendente = encontrarItem(etapa.subetapas ?? [], selecao);
        if (descendente) return descendente;
    }
    return undefined;
}

function ItemForm({ modo, onCancel, onSaved }: {
    modo: ModoFormulario;
    onCancel: () => void;
    onSaved: (item?: Etapa | Marco) => void;
}) {
    const fetcher = useFetcher<RespostaAction>();
    const salvando = fetcher.state !== "idle";
    const editando = modo.tipo === "editar";
    const item = editando ? modo.item : undefined;
    const marco = modo.tipo === "criar-marco" || (editando && modo.itemTipo === "marco");
    const resposta = fetcher.data;

    useEffect(() => {
        if (resposta?.ok) onSaved(resposta.item);
    }, [onSaved, resposta]);

    const intencao = editando
        ? (marco ? "editar-marco" : "editar-etapa")
        : (marco ? "criar-marco" : "criar-etapa");
    const titulo = editando
        ? `Editar ${marco ? "marco" : "etapa"}`
        : `Adicionar ${marco ? "marco" : modo.parentId ? "subetapa" : "etapa"}`;

    return (
        <fetcher.Form method="post" className="taxonomy-form" aria-label={titulo} aria-busy={salvando} noValidate>
            <input type="hidden" name="intencao" value={intencao} />
            {item && <input type="hidden" name="id" value={item.id} />}
            {modo.tipo === "criar-etapa" && modo.parentId !== undefined && <input type="hidden" name="parent_id" value={modo.parentId} />}
            {modo.tipo === "criar-marco" && <input type="hidden" name="etapa_id" value={modo.etapaId} />}

            <CabecalhoSecao
                etiqueta={editando ? "Item selecionado" : "Novo item"}
                titulo={titulo}
                nivel={3}
                descricao={marco ? "O marco representa um ponto verificável da execução." : "Organize a jornada construtiva em etapas e subetapas."}
            />

            <div className="taxonomy-form__grade">
                <div className="campo taxonomy-form__nome">
                    <label htmlFor="taxonomy-nome">Nome <span aria-hidden="true">*</span></label>
                    <input id="taxonomy-nome" name="nome" type="text" maxLength={200} defaultValue={item?.nome ?? ""} disabled={salvando} required />
                </div>
                <div className="campo">
                    <label htmlFor="taxonomy-ordem">Ordem <span aria-hidden="true">*</span></label>
                    <input id="taxonomy-ordem" name="ordem" type="number" min="0" step="1" defaultValue={item?.ordem ?? 0} disabled={salvando} required />
                </div>
                <div className="campo taxonomy-form__largo">
                    <label htmlFor="taxonomy-descricao-tecnica">Descrição técnica</label>
                    <textarea id="taxonomy-descricao-tecnica" name="descricao_tecnica" defaultValue={item?.descricao_tecnica ?? ""} disabled={salvando} rows={3} />
                </div>
                <div className="campo taxonomy-form__largo">
                    <label htmlFor="taxonomy-descricao-cliente">Descrição para o comprador</label>
                    <textarea id="taxonomy-descricao-cliente" name="descricao_cliente" defaultValue={item?.descricao_cliente ?? ""} disabled={salvando} rows={3} />
                </div>
            </div>

            {resposta?.ok === false && resposta.erro && <p className="feedback-painel feedback-painel--erro" role="alert">{resposta.erro}</p>}

            <div className="taxonomy-form__acoes barra-acoes">
                <button className="botao secundario" type="button" onClick={onCancel} disabled={salvando}>Cancelar</button>
                <button className="botao primario" type="submit" disabled={salvando}>
                    {salvando ? "Salvando..." : editando ? "Salvar alterações" : `Adicionar ${marco ? "marco" : "etapa"}`}
                </button>
            </div>
        </fetcher.Form>
    );
}

function TaxonomyTreeItem({ item, tipo, nivel, selecao, onSelect }: {
    item: Etapa | Marco;
    tipo: TipoItem;
    nivel: number;
    selecao?: Selecao;
    onSelect: (item: Etapa | Marco, tipo: TipoItem) => void;
}) {
    const [aberto, setAberto] = useState(true);
    const etapa = tipo === "etapa" ? item as Etapa : undefined;
    const subetapas = ordenar(etapa?.subetapas);
    const marcos = ordenar(etapa?.marcos);
    const possuiFilhos = subetapas.length + marcos.length > 0;
    const selecionado = selecao?.tipo === tipo && selecao.id === item.id;

    return (
        <li className={`taxonomy-tree__item taxonomy-tree__item--${tipo}`} role="treeitem" aria-level={nivel} aria-selected={selecionado} aria-expanded={tipo === "etapa" && possuiFilhos ? aberto : undefined}>
            <div className="taxonomy-tree__row">
                {tipo === "etapa" && possuiFilhos ? (
                    <button className="taxonomy-tree__toggle" type="button" onClick={() => setAberto((valor) => !valor)} aria-label={`${aberto ? "Recolher" : "Expandir"} ${item.nome}`}>
                        {aberto ? "−" : "+"}
                    </button>
                ) : <span className="taxonomy-tree__leaf" aria-hidden="true" />}
                <button className="taxonomy-tree__select" type="button" aria-label={`Editar ${item.nome}`} onClick={() => onSelect(item, tipo)}>
                    <span className="taxonomy-tree__icon" aria-hidden="true">{tipo === "marco" ? "M" : nivel === 1 ? "E" : "S"}</span>
                    <span className="taxonomy-tree__textos">
                        <strong>{item.nome}</strong>
                        <small>{item.descricao_cliente || item.descricao_tecnica || "Sem descrição"}</small>
                    </span>
                    <span className="taxonomy-tree__ordem">#{item.ordem}</span>
                </button>
            </div>
            {etapa && aberto && possuiFilhos && (
                <ul className="taxonomy-tree__group" role="group">
                    {subetapas.map((filho) => <TaxonomyTreeItem key={`etapa-${filho.id}`} item={filho} tipo="etapa" nivel={nivel + 1} selecao={selecao} onSelect={onSelect} />)}
                    {marcos.map((filho) => <TaxonomyTreeItem key={`marco-${filho.id}`} item={filho} tipo="marco" nivel={nivel + 1} selecao={selecao} onSelect={onSelect} />)}
                </ul>
            )}
        </li>
    );
}

export default function TaxonomyEditor() {
    const { empreendimento, taxonomia } = useLoaderData<typeof carregarTaxonomia>();
    const etapas = useMemo(() => ordenar(taxonomia.etapas), [taxonomia.etapas]);
    const [selecao, setSelecao] = useState<Selecao>();
    const [modo, setModo] = useState<ModoFormulario>();
    const [mensagem, setMensagem] = useState<string>();
    const itemSelecionado = useMemo(() => encontrarItem(etapas, selecao), [etapas, selecao]);

    function selecionar(item: Etapa | Marco, tipo: TipoItem) {
        setMensagem(undefined);
        setSelecao({ tipo, id: item.id });
        setModo({ tipo: "editar", item, itemTipo: tipo });
    }

    function concluir(item?: Etapa | Marco) {
        if (item) {
            const tipo: TipoItem = "etapa_id" in item ? "marco" : "etapa";
            setSelecao({ tipo, id: item.id });
        }
        setMensagem("Taxonomia atualizada com sucesso.");
        setModo(undefined);
    }

    function abrir(modoFormulario: ModoFormulario) {
        setMensagem(undefined);
        setModo(modoFormulario);
    }

    return (
        <section className="taxonomy-editor superficie-painel" aria-labelledby="taxonomy-title">
            <CabecalhoSecao
                etiqueta="Empreendimento"
                titulo={empreendimento.nome}
                tituloId="taxonomy-title"
                descricao={taxonomia.descricao || "Estrutura personalizada do empreendimento."}
                comDivisor
                complemento={<Link className="botao secundario" to={`/admin/empreendimentos/${empreendimento.id}`}>Voltar aos detalhes</Link>}
            />

            <div className="taxonomy-editor__toolbar">
                <div>
                    <span className="subtitulo">Jornada construtiva</span>
                    <h3>Etapas, subetapas e marcos</h3>
                    <p>{etapas.length} {etapas.length === 1 ? "etapa principal" : "etapas principais"}</p>
                </div>
                <button className="botao primario" type="button" onClick={() => abrir({ tipo: "criar-etapa" })}>Adicionar etapa</button>
            </div>

            {mensagem && <p className="taxonomy-editor__feedback feedback-painel feedback-painel--sucesso" role="status">{mensagem}</p>}

            {etapas.length === 0 ? (
                <>
                    <EstadoVazio className="taxonomy-editor__vazia" titulo="Nenhuma etapa cadastrada" descricao="Adicione a primeira etapa para organizar a jornada construtiva." />
                    {modo && <div className="taxonomy-editor__form-vazio superficie-painel superficie-painel--interna"><ItemForm modo={modo} onCancel={() => setModo(undefined)} onSaved={concluir} /></div>}
                </>
            ) : (
                <div className="taxonomy-editor__conteudo">
                    <div className="taxonomy-editor__arvore superficie-painel superficie-painel--interna">
                        <ul className="taxonomy-tree" role="tree" aria-label="Taxonomia do empreendimento">
                            {etapas.map((etapa) => <TaxonomyTreeItem key={`etapa-${etapa.id}`} item={etapa} tipo="etapa" nivel={1} selecao={selecao} onSelect={selecionar} />)}
                        </ul>
                    </div>
                    <aside className="taxonomy-editor__detalhes superficie-painel superficie-painel--interna">
                        {modo ? (
                            <ItemForm modo={modo} onCancel={() => setModo(undefined)} onSaved={concluir} />
                        ) : itemSelecionado ? (
                            <div className="taxonomy-editor__resumo">
                                <span className="subtitulo">Item selecionado</span>
                                <h3>{itemSelecionado.nome}</h3>
                                <p>Selecione novamente o item para editar suas informações.</p>
                            </div>
                        ) : (
                            <div className="taxonomy-editor__instrucao"><h3>Selecione um item</h3><p>Escolha uma etapa, subetapa ou marco na árvore para editar seus dados.</p></div>
                        )}
                        {selecao?.tipo === "etapa" && itemSelecionado && !modo && (
                            <div className="taxonomy-editor__acoes-contextuais barra-acoes">
                                <button className="botao secundario" type="button" onClick={() => abrir({ tipo: "criar-etapa", parentId: itemSelecionado.id })}>Adicionar subetapa</button>
                                <button className="botao primario" type="button" onClick={() => abrir({ tipo: "criar-marco", etapaId: itemSelecionado.id })}>Adicionar marco</button>
                            </div>
                        )}
                    </aside>
                </div>
            )}
        </section>
    );
}
