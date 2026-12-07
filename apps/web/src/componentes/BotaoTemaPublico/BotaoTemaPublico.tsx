import type { TemaPublico } from "../../features/tema/useTemaPublico";
import { cn } from "../../utils/classes";

type BotaoTemaPublicoProps = {
    tema: TemaPublico;
    onAlternarTema: () => void;
    className?: string;
};

/** Botão acessível para alternar entre modo claro e modo escuro nas rotas públicas. */
export default function BotaoTemaPublico({
    tema,
    onAlternarTema,
    className,
}: BotaoTemaPublicoProps) {
    const isLight = tema === "light";

    return (
        <button
            type="button"
            onClick={onAlternarTema}
            aria-label={isLight ? "Ativar modo escuro" : "Ativar modo claro"}
            aria-pressed={isLight}
            title={isLight ? "Ativar modo escuro" : "Ativar modo claro"}
            className={cn(
                "inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] text-[var(--lp-text-muted)] transition-colors hover:border-[var(--lp-gold-border)] hover:text-[var(--lp-gold)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)] sm:h-10 sm:w-10",
                className,
            )}
        >
            {isLight ? (
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className="h-4 w-4"
                    aria-hidden="true"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"
                    />
                </svg>
            ) : (
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className="h-4 w-4"
                    aria-hidden="true"
                >
                    <circle cx="12" cy="12" r="4" />
                    <path
                        strokeLinecap="round"
                        d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"
                    />
                </svg>
            )}
        </button>
    );
}
