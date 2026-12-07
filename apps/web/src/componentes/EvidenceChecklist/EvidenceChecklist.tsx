import type {
    ProtocoloEvidencia,
    ProtocoloEvidenciaStatus,
} from "../../features/evidencias/evidencias.service";
import type {
    ProtocoloEvidencia as ProtocoloLegado,
    StatusProtocolo,
} from "../../features/protocolos/protocolos.service";
import { cn } from "../../utils/classes";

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
        <section
            className="ds-panel grid gap-4 p-5"
            aria-labelledby={`protocolo-${protocoloId}`}
        >
            <header className="flex items-start justify-between gap-3">
                <div className="grid gap-1">
                    <p className="subtitulo m-0">Protocolo de evidências</p>
                    <h2
                        id={`protocolo-${protocoloId}`}
                        className="m-0 font-display text-headline-sm font-semibold text-foreground-strong"
                    >
                        {protocoloAtual?.nome ?? "Checklist"}
                    </h2>
                </div>
                <strong className="rounded-md border border-border-control bg-subtle px-2.5 py-1 font-mono text-[13px] font-semibold text-foreground-strong">
                    {evidenciasRegistradas} / {status.quantidade_minima}
                </strong>
            </header>
            <div className="grid gap-1.5" aria-label={`${percentual}% do mínimo registrado`}>
                <div className="h-2 overflow-hidden rounded-full bg-surface-hover">
                    <span
                        className="block h-full rounded-full bg-brand transition-[width] duration-300"
                        style={{ width: `${percentual}%` }}
                    />
                </div>
                <span className="text-[12px] text-foreground-muted">
                    {percentual}% do mínimo registrado
                </span>
            </div>
            <ul className="m-0 grid list-none gap-2 p-0">
                {itens.map((item) => {
                    const pendente = pendentes.has(item.id);
                    const selecionado = itemSelecionado === item.id;
                    const conteudo = (
                        <>
                            <span
                                className={cn(
                                    "grid h-5 w-5 shrink-0 place-items-center rounded border text-[12px] font-bold",
                                    pendente
                                        ? "border-border-control bg-card text-foreground-muted"
                                        : "border-success-border bg-success-bg text-success",
                                )}
                                aria-hidden="true"
                            >
                                {pendente ? "□" : "✓"}
                            </span>
                            <span className="min-w-0 flex-1 text-[13px] font-medium text-foreground-strong">
                                {item.nome}
                            </span>
                            {item.obrigatorio && (
                                <span className="rounded border border-warning-border bg-warning-bg px-2 py-0.5 text-[11px] font-medium text-warning">
                                    Obrigatório
                                </span>
                            )}
                        </>
                    );
                    return (
                        <li key={item.id}>
                            {selecionarItem ? (
                                <button
                                    type="button"
                                    onClick={() => selecionarItem(item.id)}
                                    className={cn(
                                        "ds-focus-ring flex w-full items-center gap-2.5 rounded-md border px-3 py-2 text-left transition-colors",
                                        selecionado
                                            ? "border-brand bg-surface-selected"
                                            : "border-border-muted bg-subtle hover:bg-surface-hover",
                                    )}
                                >
                                    {conteudo}
                                </button>
                            ) : (
                                <div className="flex items-center gap-2.5 rounded-md border border-border-muted bg-subtle px-3 py-2">
                                    {conteudo}
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
