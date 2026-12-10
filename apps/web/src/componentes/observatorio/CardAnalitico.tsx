import type { ReactNode } from "react";
import { cn } from "../../utils/classes";

type CardAnaliticoProps = {
    titulo: string;
    subtitulo?: string;
    fonte?: string;
    notaRodape?: string;
    acaoCabecalho?: ReactNode;
    className?: string;
    children: ReactNode;
};

/**
 * Container padrão dos gráficos, KPIs e tabelas do painel analítico,
 * seguindo a anatomia título -> conteúdo -> nota -> fonte.
 */
export default function CardAnalitico({
    titulo,
    subtitulo,
    fonte,
    notaRodape,
    acaoCabecalho,
    className,
    children,
}: CardAnaliticoProps) {
    return (
        <article
            className={cn(
                "flex min-w-0 flex-col justify-between rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-5 shadow-[var(--lp-card-shadow)] break-inside-avoid",
                className,
            )}
        >
            <div>
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-[var(--lp-text-primary)]">
                            {titulo}
                        </h3>
                        {subtitulo && (
                            <p className="mt-1 text-xs leading-relaxed text-[var(--lp-text-muted)]">
                                {subtitulo}
                            </p>
                        )}
                    </div>
                    {acaoCabecalho}
                </div>

                <div className="mt-4 min-w-0">{children}</div>
            </div>

            {(notaRodape || fonte) && (
                <footer className="mt-4 grid gap-1.5 border-t border-[var(--lp-border-soft)] pt-3 text-[11px] leading-relaxed text-[var(--lp-text-muted)]">
                    {notaRodape && <p>{notaRodape}</p>}
                    {fonte && (
                        <p>
                            Fonte:{" "}
                            <span className="underline decoration-[var(--lp-border)] underline-offset-2">
                                {fonte}
                            </span>
                        </p>
                    )}
                </footer>
            )}
        </article>
    );
}
