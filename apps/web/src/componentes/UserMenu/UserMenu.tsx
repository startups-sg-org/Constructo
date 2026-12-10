import { useEffect, useRef, useState, type SVGProps } from "react";
import { useFetcher, useRouteLoaderData } from "react-router-dom";
import { exigirAcessoAoPainel } from "../../features/auth/auth.loader";
import type { AdminActionData } from "../../features/auth/logout.action";
import { cn } from "../../utils/classes";

type IconeProps = SVGProps<SVGSVGElement>;

const estilos = {
    raiz: "user-menu relative flex-none",
    botao: "user-menu__botao ds-focus-ring-offset flex items-center gap-2.5 rounded-md border-0 bg-transparent p-1 text-left text-foreground transition-colors hover:text-foreground-strong",
    avatar: "user-menu__avatar grid h-9 w-9 flex-none place-items-center rounded-full bg-[var(--lp-gold)] text-label-md font-semibold leading-none text-[var(--lp-btn-gold-text)]",
    identificacao: "user-menu__identificacao grid min-w-0 text-left max-[640px]:hidden",
    nome: "user-menu__nome max-w-52 truncate text-body-md font-medium text-foreground-strong",
    funcao: "user-menu__funcao text-body-sm font-normal text-foreground-muted",
    chevron: "user-menu__chevron h-4 w-4 text-foreground-muted transition-transform",
    opcoes: "user-menu__opcoes absolute right-0 top-[calc(100%+0.5rem)] z-30 w-[min(300px,calc(100vw-2rem))] rounded-lg border border-border-muted bg-card p-2 shadow-lg",
    cabecalho: "user-menu__cabecalho mb-1.5 grid gap-0.5 border-b border-border-muted px-2 pb-2.5 pt-1",
    nomeCabecalho: "truncate text-body-md font-semibold text-foreground-strong",
    email: "truncate text-body-sm text-foreground-muted",
    item: "user-menu__item ds-focus-ring flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-body-md font-medium text-foreground no-underline transition-colors hover:bg-surface-hover hover:text-foreground-strong",
    sair: "user-menu__item user-menu__item--sair ds-focus-ring flex w-full items-center gap-2.5 rounded-md border-0 bg-transparent px-2.5 py-2 text-left text-body-md font-medium text-danger transition-colors hover:bg-danger-bg disabled:cursor-wait disabled:opacity-60",
    iconeItem: "h-4 w-4",
    erro: "user-menu__erro px-2 py-1 text-body-sm text-danger",
} as const;

export default function UserMenu() {
    const usuario = useRouteLoaderData<typeof exigirAcessoAoPainel>("admin-autenticado");
    const [menuAberto, setMenuAberto] = useState(false);
    const fetcher = useFetcher<AdminActionData>();
    const saindo = fetcher.state !== "idle";
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!menuAberto) return;

        function fecharAoClicarFora(evento: MouseEvent) {
            if (!menuRef.current?.contains(evento.target as Node)) setMenuAberto(false);
        }

        function fecharComEscape(evento: KeyboardEvent) {
            if (evento.key === "Escape") setMenuAberto(false);
        }

        document.addEventListener("mousedown", fecharAoClicarFora);
        document.addEventListener("keydown", fecharComEscape);

        return () => {
            document.removeEventListener("mousedown", fecharAoClicarFora);
            document.removeEventListener("keydown", fecharComEscape);
        };
    }, [menuAberto]);

    const nomeCompleto = usuario ? `${usuario.nome} ${usuario.sobrenome}`.trim() : "Usuário";
    const iniciais = usuario
        ? [usuario.nome, usuario.sobrenome]
            .filter(Boolean)
            .map((nome) => nome.charAt(0))
            .join("")
            .slice(0, 2)
            .toUpperCase()
        : "";

    return (
        <div className={estilos.raiz} ref={menuRef}>
            <button
                className={estilos.botao}
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuAberto}
                aria-controls={menuAberto ? "user-menu-opcoes" : undefined}
                onClick={() => setMenuAberto((aberto) => !aberto)}
            >
                <span className={estilos.avatar} aria-hidden="true">
                    {iniciais || <IconeUsuario />}
                </span>
                <span className={estilos.identificacao}>
                    <span className={estilos.nome}>{nomeCompleto}</span>
                    <span className={estilos.funcao}>{usuario ? "Minha conta" : "Conta"}</span>
                </span>
                <IconeChevron className={cn(estilos.chevron, menuAberto && "rotate-180")} aria-hidden="true" />
            </button>

            {menuAberto && (
                <div className={estilos.opcoes} id="user-menu-opcoes" role="menu">
                    {usuario && (
                        <div className={estilos.cabecalho}>
                            <strong className={estilos.nomeCabecalho}>{nomeCompleto}</strong>
                            <span className={estilos.email}>{usuario.email}</span>
                        </div>
                    )}
                    <fetcher.Form method="post" action="/admin">
                        <input name="intent" type="hidden" value="logout" />
                        <button
                            className={estilos.sair}
                            type="submit"
                            role="menuitem"
                            disabled={saindo}
                        >
                            <IconeSair className={estilos.iconeItem} aria-hidden="true" />
                            {saindo ? "Saindo..." : "Sair"}
                        </button>
                    </fetcher.Form>
                    {fetcher.data?.erro && (
                        <p className={estilos.erro} role="alert">{fetcher.data.erro}</p>
                    )}
                </div>
            )}
        </div>
    );
}

function IconeUsuario(props: IconeProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21a8 8 0 0 1 16 0" />
        </svg>
    );
}

function IconeChevron(props: IconeProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
            <path d="m6 9 6 6 6-6" />
        </svg>
    );
}

function IconeSair(props: IconeProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
            <path d="M10 17l5-5-5-5M15 12H3" />
            <path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5" />
        </svg>
    );
}
