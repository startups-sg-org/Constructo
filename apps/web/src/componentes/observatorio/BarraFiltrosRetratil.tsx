import type { ReactNode } from "react";
import { cn } from "../../utils/classes";

export type FiltroChipAtivo = {
    id: string;
    rotulo: string;
    aoRemover?: () => void;
};

type BarraFiltrosRetratilProps = {
    quantidadeAplicada: number;
    resumoInline?: string;
    aberto: boolean;
    onAlternar: () => void;
    onLimparTodos?: () => void;
    children: ReactNode;
    className?: string;
};

/**
 * Barra de filtros retrátil compacta inspirada no topo dos painéis e da biblioteca
 * de documentos do modelo de referência.
 */
export default function BarraFiltrosRetratil({
    quantidadeAplicada,
    resumoInline,
    aberto,
    onAlternar,
    onLimparTodos,
    children,
    className,
}: BarraFiltrosRetratilProps) {
    return (
        <section
            aria-label="Filtros do painel"
            className={cn(
                "print:hidden rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] shadow-[var(--lp-card-shadow)] transition-colors",
                className,
            )}
        >
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
                <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--lp-text-primary)]">
                        <i className="bi bi-funnel text-[var(--lp-gold-text)]" aria-hidden="true" />
                        <span>Filtros</span>
                        <span className="rounded-full border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--lp-text-muted)]">
                            {quantidadeAplicada}{" "}
                            {quantidadeAplicada === 1 ? "aplicado" : "aplicados"}
                        </span>
                    </span>

                    {resumoInline && (
                        <span className="truncate text-xs text-[var(--lp-text-muted)]">
                            {resumoInline}
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    {quantidadeAplicada > 0 && onLimparTodos && (
                        <button
                            type="button"
                            onClick={onLimparTodos}
                            className="cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium text-[var(--lp-text-muted)] transition-colors hover:bg-[var(--lp-surface-hover)] hover:text-[var(--lp-text-primary)]"
                        >
                            Limpar
                        </button>
                    )}
                    <button
                        type="button"
                        aria-expanded={aberto}
                        onClick={onAlternar}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-transparent px-2.5 py-1 text-xs font-medium text-[var(--lp-text-muted)] transition-colors hover:border-[var(--lp-border)] hover:bg-[var(--lp-surface-hover)] hover:text-[var(--lp-text-primary)]"
                    >
                        <span>{aberto ? "Recolher" : "Expandir"}</span>
                        <i
                            className={cn(
                                "bi bi-chevron-down text-[11px] transition-transform duration-200",
                                aberto && "rotate-180",
                            )}
                            aria-hidden="true"
                        />
                    </button>
                </div>
            </div>

            {aberto && (
                <div className="border-t border-[var(--lp-border-soft)] bg-[var(--lp-surface-muted)]/60 px-4 py-3">
                    {children}
                </div>
            )}
        </section>
    );
}
