import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
    matchPath,
    NavLink,
    useLocation,
    useRouteLoaderData,
} from "react-router-dom";
import { exigirAcessoAoPainel } from "../../features/auth/auth.loader";
import type { TemaPublico } from "../../features/tema/useTemaPublico";
import SidebarItem from "./SidebarItem";
import { obterItensNavegacaoVisiveis } from "./navigationItems";
import LogoConstructo from "../LogoConstructo/LogoConstructo";

type MobileDrawerProps = {
    isOpen: boolean;
    onClose: () => void;
    tema?: TemaPublico;
};

export default function MobileDrawer({ isOpen, onClose, tema = "light" }: MobileDrawerProps) {
    const { pathname } = useLocation();
    const usuario = useRouteLoaderData<typeof exigirAcessoAoPainel>("admin-autenticado");
    const itensVisiveis = obterItensNavegacaoVisiveis(usuario?.papel);
    const onCloseRef = useRef(onClose);
    const closeButtonRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        if (!isOpen) return;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        closeButtonRef.current?.focus();

        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") {
                event.preventDefault();
                onCloseRef.current();
            }
        }

        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = previousOverflow;
        };
    }, [isOpen]);

    if (!isOpen) return null;

    const drawer = (
        <div
            data-public-theme={tema}
            className="tema-publico fixed inset-0 z-50 flex md:hidden"
            role="presentation"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div className="fixed inset-0 bg-black/45 backdrop-blur-[1px]" aria-hidden="true" onClick={onClose} />
            <aside
                id="mobile-drawer-navegacao"
                role="dialog"
                aria-modal="true"
                aria-label="Menu de navegação"
                className="relative z-10 flex h-dvh w-72 max-w-[85vw] flex-col border-r border-border-muted bg-card text-foreground shadow-xl"
            >
                <div className="flex items-center justify-between gap-3 border-b border-border-muted px-4 py-3.5">
                    <NavLink
                        className="flex min-w-0 items-center gap-2.5 text-foreground-strong no-underline"
                        to="/admin"
                        aria-label="Constructo — início"
                        onClick={onClose}
                    >
                        <LogoConstructo
                            className="h-8 w-8 flex-none text-[var(--lp-gold)]"
                            topoClassName="text-[var(--lp-gold-hover)]"
                        />
                        <span className="truncate font-display text-[18px] font-semibold leading-6 text-foreground-strong">
                            Constructo
                        </span>
                    </NavLink>
                    <button
                        ref={closeButtonRef}
                        type="button"
                        onClick={onClose}
                        aria-label="Fechar menu de navegação"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border-control bg-subtle text-foreground-muted transition-colors hover:bg-surface-hover hover:text-foreground-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    >
                        <i className="bi bi-x-lg text-[14px]" aria-hidden="true" />
                    </button>
                </div>

                <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4" aria-label="Navegação mobile">
                    <span className="px-3 pb-2 font-overline text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-muted">
                        Menu principal
                    </span>
                    <ul className="m-0 grid list-none gap-1 p-0">
                        {itensVisiveis.map(({ rotulo, rota, iconeKey, exato }) => (
                            <SidebarItem
                                key={rota}
                                texto={rotulo}
                                iconeKey={iconeKey}
                                rota={rota}
                                ativo={Boolean(matchPath({ path: rota, end: exato }, pathname))}
                                onSelect={onClose}
                            />
                        ))}
                    </ul>
                </nav>
            </aside>
        </div>
    );

    if (typeof document === "undefined") return drawer;
    return createPortal(drawer, document.body);
}
