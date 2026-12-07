import { Link } from "react-router-dom";
import type { TemaPublico } from "../../features/tema/useTemaPublico";
import BotaoTemaPublico from "../BotaoTemaPublico/BotaoTemaPublico";
import LogoConstructo from "../LogoConstructo/LogoConstructo";

type NavbarPublicaProps = {
    onAbrirDemo?: () => void;
    tema?: TemaPublico;
    onAlternarTema?: () => void;
};

const CTA_SECUNDARIO_CLASS =
    "rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] px-3.5 py-2 text-xs font-medium text-[var(--lp-text-body)] transition-colors hover:border-[var(--lp-gold-border)] hover:text-[var(--lp-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)] sm:px-4 sm:py-2.5 sm:text-sm";

export default function NavbarPublica({
    onAbrirDemo,
    tema = "light",
    onAlternarTema,
}: NavbarPublicaProps) {
    return (
        <header className="fixed inset-x-0 top-0 z-40 border-b border-[var(--lp-border-soft)] bg-[var(--lp-bg-nav)] backdrop-blur-md transition-colors duration-200">
            <div className="mx-auto flex h-[72px] w-full max-w-[1600px] items-center justify-between gap-3 px-4 sm:gap-4 sm:px-6 lg:px-10 xl:px-12">
                {/* Marca à esquerda */}
                <a
                    href="#inicio"
                    className="group flex shrink-0 items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)]"
                >
                    <LogoConstructo
                        className="h-7 w-7 shrink-0 text-[var(--lp-gold)]"
                        topoClassName="text-[var(--lp-gold-hover)]"
                    />
                    <span className="font-[var(--font-luxury-display)] text-sm font-semibold tracking-[0.18em] text-[var(--lp-text-primary)] transition-colors group-hover:text-[var(--lp-gold-text)]">
                        CONSTRUCTO
                    </span>
                </a>

                {/* Ações à direita: seletor de tema + CTA secundário + acesso à plataforma */}
                <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                    {onAlternarTema ? (
                        <BotaoTemaPublico tema={tema} onAlternarTema={onAlternarTema} />
                    ) : null}

                    {onAbrirDemo ? (
                        <button
                            type="button"
                            onClick={onAbrirDemo}
                            className={`cursor-pointer ${CTA_SECUNDARIO_CLASS}`}
                        >
                            Conheça o Constructo
                        </button>
                    ) : (
                        <a href="#fechamento" className={CTA_SECUNDARIO_CLASS}>
                            Conheça o Constructo
                        </a>
                    )}

                    <Link
                        to="/login"
                        className="inline-flex items-center justify-center rounded-lg border border-[var(--lp-gold-border)] bg-[var(--lp-surface-muted)] px-3.5 py-2 text-xs font-semibold text-[var(--lp-gold-text)] transition-colors hover:border-[var(--lp-gold)] hover:bg-[var(--lp-gold)] hover:text-[var(--lp-btn-gold-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)] sm:px-5 sm:py-2.5 sm:text-sm"
                    >
                        Acessar plataforma
                    </Link>
                </div>
            </div>
        </header>
    );
}
