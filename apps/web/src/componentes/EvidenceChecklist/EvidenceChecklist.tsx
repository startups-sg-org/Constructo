import ProtocolStatusIndicator from "../ProtocolStatusIndicator/ProtocolStatusIndicator";
import type { StatusProtocolo } from "../../features/protocolos/protocolos.service";
import "./EvidenceChecklist.css";

type EvidenceChecklistProps = {
    status: StatusProtocolo;
    onSelectItem?: (itemId: number) => void;
    selecionadoId?: number | null;
};

export default function EvidenceChecklist({
    status,
    onSelectItem,
    selecionadoId,
}: EvidenceChecklistProps) {
    if (status.estado === "SEM_PROTOCOLO" || !status.protocolo) {
        return (
            <section className="evidence-checklist evidence-checklist--vazio">
                <ProtocolStatusIndicator
                    estado="SEM_PROTOCOLO"
                    quantidadeRegistrada={0}
                    quantidadeMinima={0}
                />
                <p>Este marco não exige um protocolo de evidências.</p>
            </section>
        );
    }

    const progresso = status.quantidade_minima === 0
        ? (status.itens.length === 0
            ? 100
            : Math.round(100 * status.itens.filter((item) => item.concluido).length / status.itens.length))
        : Math.min(100, Math.round(100 * status.quantidade_registrada / status.quantidade_minima));

    return (
        <section className="evidence-checklist" aria-labelledby="evidence-checklist-title">
            <header className="evidence-checklist__header">
                <div>
                    <span className="evidence-checklist__eyebrow">Protocolo de evidências</span>
                    <h3 id="evidence-checklist-title">{status.protocolo.nome}</h3>
                </div>
                <ProtocolStatusIndicator
                    estado={status.estado}
                    quantidadeRegistrada={status.quantidade_registrada}
                    quantidadeMinima={status.quantidade_minima}
                    pendencias={status.pendencias}
                    compacto
                />
            </header>

            <div className="evidence-checklist__progress">
                <div>
                    <span>Evidências</span>
                    <strong>{status.quantidade_registrada} / {status.quantidade_minima}</strong>
                </div>
                <progress value={progresso} max={100} aria-label="Progresso geral do protocolo" />
            </div>

            <ul className="evidence-checklist__items">
                {status.itens.map((item) => (
                    <li
                        key={item.id}
                        className={item.concluido ? "is-complete" : "is-pending"}
                    >
                        <button
                            type="button"
                            aria-pressed={selecionadoId === item.id}
                            onClick={() => onSelectItem?.(item.id)}
                            disabled={!onSelectItem}
                        >
                            <span className="evidence-checklist__check" aria-hidden="true">
                                {item.concluido ? "✓" : ""}
                            </span>
                            <span>
                                <strong>{item.nome}</strong>
                                {item.descricao && <small>{item.descricao}</small>}
                            </span>
                            {item.obrigatorio && (
                                <span className="evidence-checklist__required">Obrigatório</span>
                            )}
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
}

