import { Link, Outlet } from "react-router-dom";
import BotaoTemaPublico from "../../componentes/BotaoTemaPublico/BotaoTemaPublico";
import LogoConstructo from "../../componentes/LogoConstructo/LogoConstructo";
import { useTemaPublico } from "../../features/tema/useTemaPublico";
import AuthVideoShowcase from "./AuthVideoShowcase";

export default function AuthLayout() {
    const { tema, alternarTema } = useTemaPublico();

    return (
        <div
            data-public-theme={tema}
            className="tema-publico grid min-h-dvh w-full bg-[var(--lp-bg-primary)] font-[var(--font-luxury-sans)] text-[var(--lp-text-primary)] transition-colors duration-200 lg:grid-cols-2"
        >
            <div className="lg:sticky lg:top-0 lg:h-dvh">
                <AuthVideoShowcase />
            </div>

            <div className="flex flex-1 flex-col bg-[var(--lp-bg-primary)] lg:min-h-dvh">
                <header className="flex items-center justify-between gap-4 px-5 pt-4 sm:px-8 sm:pt-6">
                    <Link
                        to="/"
                        className="group inline-flex items-center gap-2.5 rounded-lg text-[var(--lp-text-primary)] no-underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--lp-gold)]"
                    >
                        <LogoConstructo
                            className="h-7 w-7 shrink-0 text-[var(--lp-gold)]"
                            topoClassName="text-[var(--lp-gold-hover)]"
                        />
                        <span className="font-[var(--font-luxury-display)] text-sm font-semibold tracking-[0.18em] transition-colors group-hover:text-[var(--lp-gold-text)]">
                            CONSTRUCTO
                        </span>
                    </Link>

                    <div className="flex items-center gap-2">
                        <BotaoTemaPublico tema={tema} onAlternarTema={alternarTema} />
                        <Link
                            to="/"
                            aria-label="Voltar para a página inicial"
                            title="Voltar para a página inicial"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] text-[var(--lp-text-muted)] transition-colors hover:border-[var(--lp-gold-border)] hover:text-[var(--lp-gold)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)] sm:h-10 sm:w-10"
                        >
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
                                    d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"
                                />
                            </svg>
                        </Link>
                    </div>
                </header>

                <main className="flex flex-1 items-center justify-center px-5 py-8 sm:px-10 lg:px-14">
                    <div className="w-full max-w-2xl">
                        <Outlet />
                    </div>
                </main>
            </div>
        </div>
    );
}
