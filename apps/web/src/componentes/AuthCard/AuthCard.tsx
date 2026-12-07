import { useId, type ReactNode } from "react";
import { cn } from "../../utils/classes";

type AuthCardProps = {
    titulo: ReactNode;
    descricao?: ReactNode;
    children: ReactNode;
    acoes?: ReactNode;
    chamada?: ReactNode;
    compacto?: boolean;
    semMoldura?: boolean;
};

export default function AuthCard({
    titulo,
    descricao,
    children,
    acoes,
    chamada,
    compacto = false,
    semMoldura = false,
}: AuthCardProps) {
    const tituloId = useId();

    return (
        <section
            className={cn(
                "mx-auto grid w-full gap-6",
                semMoldura
                    ? "max-w-[390px]"
                    : cn(
                          "rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-6 shadow-[var(--lp-card-shadow)] sm:p-8",
                          compacto ? "max-w-md" : "max-w-2xl",
                      ),
            )}
            aria-labelledby={tituloId}
        >
            <header
                className={cn(
                    "grid gap-1.5",
                    semMoldura
                        ? "text-center"
                        : "border-b border-[var(--lp-border-soft)] pb-4",
                )}
            >
                {chamada && (
                    <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--lp-gold-text)]">
                        {chamada}
                    </p>
                )}
                <h1
                    id={tituloId}
                    className={cn(
                        "m-0 font-[var(--font-luxury-display)] font-bold tracking-[-0.02em] text-[var(--lp-text-primary)]",
                        semMoldura ? "text-[28px] leading-9" : "text-[26px] leading-8",
                    )}
                >
                    {titulo}
                </h1>
                {descricao && (
                    <p className="m-0 text-[14px] leading-5 text-[var(--lp-text-muted)]">
                        {descricao}
                    </p>
                )}
            </header>

            <div className="min-w-0">{children}</div>

            {acoes && (
                <footer
                    className={cn(
                        "text-center text-[14px] text-[var(--lp-text-muted)] [&_a]:font-semibold [&_a]:text-[var(--lp-gold-text)] [&_a]:no-underline hover:[&_a]:underline",
                        !semMoldura && "border-t border-[var(--lp-border-soft)] pt-4",
                    )}
                >
                    {acoes}
                </footer>
            )}
        </section>
    );
}
