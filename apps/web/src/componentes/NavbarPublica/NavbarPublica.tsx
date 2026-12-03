import { useEffect, useState, type SVGProps } from "react";
import { Link } from "react-router-dom";
import { cn } from "../../utils/classes";
import LogoConstructo from "../LogoConstructo/LogoConstructo";

type IconeProps = SVGProps<SVGSVGElement>;

const linksNavegacao = [
    { rotulo: "Início", destino: "/#inicio" },
    { rotulo: "Recursos", destino: "/#recursos" },
    { rotulo: "Como funciona", destino: "/#como-funciona" },
    { rotulo: "Sobre", destino: "/#sobre" }
];

export default function NavbarPublica() {
    const [menuAberto, setMenuAberto] = useState(false);

    useEffect(() => {
        if (!menuAberto) return;

        function fecharComEscape(evento: KeyboardEvent) {
            if (evento.key === "Escape") setMenuAberto(false);
        }

        document.addEventListener("keydown", fecharComEscape);
        return () => document.removeEventListener("keydown", fecharComEscape);
    }, [menuAberto]);

    return (
        <header className="sticky top-0 z-30 border-b border-border-muted bg-card/90 backdrop-blur-md">
            <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-4 px-6 py-3.5">
                <a
                    className="flex items-center gap-2.5 font-display text-[19px] font-bold tracking-tight text-foreground-strong no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    href="/#inicio"
                    aria-label="Constructo — ir para o início"
                >
                    <LogoConstructo className="h-9 w-9 text-brand" />
                    <span>Constructo</span>
                </a>

                <button
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border-control bg-subtle text-foreground-strong transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand md:hidden [&>svg]:h-5 [&>svg]:w-5"
                    type="button"
                    aria-label={menuAberto ? "Fechar menu de navegação" : "Abrir menu de navegação"}
                    aria-controls="navegacao-publica"
                    aria-expanded={menuAberto}
                    onClick={() => setMenuAberto((aberto) => !aberto)}
                >
                    {menuAberto ? <IconeFechar aria-hidden="true" /> : <IconeMenu aria-hidden="true" />}
                </button>

                <div
                    className={cn(
                        "w-full items-center justify-between gap-6 md:flex md:w-auto md:flex-1 md:justify-end",
                        menuAberto ? "grid border-t border-border-muted pt-3 md:border-t-0 md:pt-0" : "hidden md:flex",
                    )}
                    id="navegacao-publica"
                >
                    <nav aria-label="Navegação da página inicial">
                        <ul className="m-0 flex list-none flex-col gap-2 p-0 md:flex-row md:items-center md:gap-6">
                            {linksNavegacao.map(({ rotulo, destino }) => (
                                <li key={destino}>
                                    <a
                                        href={destino}
                                        onClick={() => setMenuAberto(false)}
                                        className="block rounded px-1 py-1 text-[14px] font-medium text-foreground no-underline transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                                    >
                                        {rotulo}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                        <Link
                            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-border-control bg-card px-4 py-2 text-[14px] font-semibold text-foreground-strong no-underline transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                            to="/login"
                        >
                            Entrar
                        </Link>
                        <Link
                            className="inline-flex min-h-10 items-center justify-center rounded-lg bg-brand px-4 py-2 text-[14px] font-semibold text-white no-underline shadow-xs transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                            to="/cadastro"
                        >
                            Começar agora
                        </Link>
                    </div>
                </div>
            </div>
        </header>
    );
}

function IconeMenu(props: IconeProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
            <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
    );
}

function IconeFechar(props: IconeProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
            <path d="m6 6 12 12M18 6 6 18" />
        </svg>
    );
}
