import type {
    ProtocoloEvidencia,
    ProtocoloEvidenciaStatus,
} from "../../features/evidencias/evidencias.service";
import type {
    ProtocoloEvidencia as ProtocoloLegado,
    StatusProtocolo,
} from "../../features/protocolos/protocolos.service";
import "./EvidenceChecklist.css";

type EvidenceChecklistProps = {
    protocolo?: ProtocoloEvidencia;
    status: ProtocoloEvidenciaStatus | StatusProtocolo;
    itemSelecionadoId?: number | null;
    onSelecionarItem?: (itemId: number) => void;
    selecionadoId?: number | null;
    onSelectItem?: (itemId: number) => void;
};

export default function EvidenceChecklist({
    protocolo,
    status,
    itemSelecionadoId = null,
    onSelecionarItem,
    selecionadoId = null,
    onSelectItem,
}: EvidenceChecklistProps) {
    const protocoloAtual: ProtocoloEvidencia | ProtocoloLegado | null =
        protocolo ?? ("protocolo" in status ? status.protocolo : null);
    const itens = protocoloAtual?.itens ?? ("itens" in status ? status.itens : []);
    const itensPendentes = "itens_pendentes" in status
        ? status.itens_pendentes
        : status.itens_obrigatorios_pendentes;
    const evidenciasRegistradas = "evidencias_registradas" in status
        ? status.evidencias_registradas
        : status.quantidade_registrada;
    const protocoloId = protocoloAtual?.id ?? ("protocolo_id" in status ? status.protocolo_id : "evidencias");
    const pendentes = new Set(itensPendentes.map((item) => item.id));
    const itemSelecionado = itemSelecionadoId ?? selecionadoId;
    const selecionarItem = onSelecionarItem ?? onSelectItem;
    const percentual = status.quantidade_minima > 0
        ? Math.min(100, Math.round((evidenciasRegistradas / status.quantidade_minima) * 100))
        : 100;

    return (
        <section className="evidence-checklist" aria-labelledby={`protocolo-${protocoloId}`}>
            <header className="evidence-checklist__cabecalho">
                <div>
                    <p className="evidence-checklist__etiqueta">Protocolo de evidências</p>
                    <h2 id={`protocolo-${protocoloId}`}>{protocoloAtual?.nome ?? "Checklist"}</h2>
                </div>
                <strong className="evidence-checklist__quantidade">
                    {evidenciasRegistradas} / {status.quantidade_minima}
                </strong>
            </header>
            <div className="evidence-checklist__progresso" aria-label={`${percentual}% do mínimo registrado`}>
                <div className="evidence-checklist__barra"><span style={{ width: `${percentual}%` }} /></div>
                <span>{percentual}% do mínimo registrado</span>
            </div>
            <ul className="evidence-checklist__itens">
                {itens.map((item) => {
                    const pendente = pendentes.has(item.id);
                    const selecionado = itemSelecionado === item.id;
                    const conteudo = (
                        <>
                            <span className="evidence-checklist__icone" aria-hidden="true">
                                {pendente ? "□" : "✓"}
                            </span>
                            <span className="evidence-checklist__nome">{item.nome}</span>
                            {item.obrigatorio && <span className="evidence-checklist__obrigatorio">Obrigatório</span>}
                        </>
                    );
                    return (
                        <li
                            className={`evidence-checklist__item${pendente ? " evidence-checklist__item--pendente" : ""}${selecionado ? " evidence-checklist__item--selecionado" : ""}`}
                            key={item.id}
                        >
                            {selecionarItem ? (
                                <button type="button" onClick={() => selecionarItem(item.id)}>{conteudo}</button>
                            ) : <div>{conteudo}</div>}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
