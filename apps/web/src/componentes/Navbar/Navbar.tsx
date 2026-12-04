import type { ReactNode } from "react";
import { useRouteLoaderData } from "react-router-dom";
import { exigirAcessoAoPainel } from "../../features/auth/auth.loader";
import UserMenu from "../UserMenu/UserMenu";

type NavbarProps = {
    acoes?: ReactNode;
    mobileMenuOpen?: boolean;
    onOpenMobileMenu?: () => void;
};

const rotulosPapel: Record<string, string> = {
    ADMIN: "Administrador",
    GESTOR: "Gestor de Obras",
    COMPRADOR: "Comprador",
};

export default function Navbar({
    acoes,
    mobileMenuOpen = false,
    onOpenMobileMenu,
}: NavbarProps) {
    const usuario = useRouteLoaderData<typeof exigirAcessoAoPainel>("admin-autenticado");
    const papelRotulo = usuario?.papel ? (rotulosPapel[usuario.papel] ?? usuario.papel) : null;

    return (
        <header className="navbar sticky top-0 z-10 flex w-full items-center justify-between gap-3 border-b border-border-muted bg-card px-4 py-2.5 text-foreground">
            <div className="navbar__acoes flex min-w-0 flex-1 items-center gap-3" aria-label="Contexto e ações da aplicação">
                {onOpenMobileMenu && (
                    <button
                        type="button"
                        onClick={onOpenMobileMenu}
                        aria-label="Abrir menu de navegação"
                        aria-expanded={mobileMenuOpen}
                        aria-controls="mobile-drawer-navegacao"
                        className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-md border border-border-control bg-subtle text-foreground transition-colors hover:bg-surface-hover hover:text-foreground-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand md:hidden"
                    >
                        <i className="bi bi-list text-[18px]" aria-hidden="true" />
                    </button>
                )}
                <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-display text-body-md font-semibold text-foreground-strong">
                        Constructo Gestão
                    </span>
                    {papelRotulo && (
                        <span className="hidden rounded border border-border-control bg-subtle px-2 py-0.5 font-label-sm text-label-sm font-medium text-foreground-muted sm:inline-flex">
                            {papelRotulo}
                        </span>
                    )}
                </div>
                {acoes}
            </div>
            <div className="flex items-center gap-3">
                <UserMenu />
            </div>
        </header>
    );
}
