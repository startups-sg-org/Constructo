import { useId, type ReactNode } from "react";
import { cn } from "../../utils/classes";

type AuthCardProps = {
    titulo: ReactNode;
    descricao?: ReactNode;
    children: ReactNode;
    acoes?: ReactNode;
    chamada?: ReactNode;
    compacto?: boolean;
};

export default function AuthCard({
    titulo,
    descricao,
    children,
    acoes,
    chamada,
    compacto = false
}: AuthCardProps) {
    const tituloId = useId();

    return (
        <section
            className={cn(
                "mx-auto grid w-full gap-6 rounded-2xl border border-border-card bg-card p-6 shadow-md sm:p-8",
                compacto ? "max-w-md" : "max-w-2xl",
            )}
            aria-labelledby={tituloId}
        >
            <header className="grid gap-1.5 border-b border-border-muted pb-4">
                {chamada && (
                    <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.08em] text-brand">
                        {chamada}
                    </p>
                )}
                <h1
                    id={tituloId}
                    className="m-0 font-display text-[26px] font-bold leading-8 text-foreground-strong"
                >
                    {titulo}
                </h1>
                {descricao && (
                    <p className="m-0 text-[14px] leading-5 text-foreground-muted">
                        {descricao}
                    </p>
                )}
            </header>

            <div className="min-w-0">{children}</div>

            {acoes && (
                <footer className="border-t border-border-muted pt-4 text-center text-[14px] text-foreground-muted [&_a]:font-semibold [&_a]:text-brand [&_a]:no-underline hover:[&_a]:underline">
                    {acoes}
                </footer>
            )}
        </section>
    );
}
