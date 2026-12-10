import type { ReactNode } from "react";
import { cn } from "../../utils/classes";
import type { FiltroChipAtivo } from "./BarraFiltrosRetratil";

type CabecalhoPainelObservatorioProps = {
    eyebrow?: string;
    titulo: string;
    subtitulo?: string;
    chipsAtivos?: FiltroChipAtivo[];
    acoes?: ReactNode;
    className?: string;
};

export default function CabecalhoPainelObservatorio({
    eyebrow,
    titulo,
    subtitulo,
    chipsAtivos = [],
    acoes,
    className,
}: CabecalhoPainelObservatorioProps) {
    return (
        <header className={cn("grid gap-3 pt-1", className)}>
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                    {eyebrow && (
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--lp-gold-text)]">
                            {eyebrow}
                        </p>
                    )}
                    <h2 className="mt-0.5 font-[var(--font-luxury-display)] text-2xl font-semibold tracking-[-0.02em] text-[var(--lp-text-primary)] sm:text-[28px]">
                        {titulo}
                    </h2>
                    {subtitulo && (
                        <p className="mt-1 text-xs leading-relaxed text-[var(--lp-text-muted)] sm:text-[13px]">
                            {subtitulo}
                        </p>
                    )}
                </div>

                {acoes && (
                    <div className="print:hidden flex flex-wrap items-center gap-2">
                        {acoes}
                    </div>
                )}
            </div>

            {chipsAtivos.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-[var(--lp-text-muted)]">Filtros ativos:</span>
                    {chipsAtivos.map((chip) => (
                        <span
                            key={chip.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--lp-gold-border)] bg-[var(--lp-gold-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--lp-gold-text)]"
                        >
                            <span>{chip.rotulo}</span>
                            {chip.aoRemover && (
                                <button
                                    type="button"
                                    onClick={chip.aoRemover}
                                    aria-label={`Remover filtro ${chip.rotulo}`}
                                    className="cursor-pointer rounded-full p-0.5 text-[var(--lp-gold-text)] hover:bg-black/10"
                                >
                                    <i className="bi bi-x text-xs" aria-hidden="true" />
                                </button>
                            )}
                        </span>
                    ))}
                </div>
            )}
        </header>
    );
}
