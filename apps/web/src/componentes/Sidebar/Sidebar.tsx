import { useState, type SVGProps } from "react";
import {
    matchPath,
    NavLink,
    useLocation,
    useRouteLoaderData,
} from "react-router-dom";
import SidebarItem from "./SidebarItem";
import { obterItensNavegacaoVisiveis } from "./navigationItems";
import { exigirAcessoAoPainel } from "../../features/auth/auth.loader";
import { cn } from "../../utils/classes";
import LogoConstructo from "../LogoConstructo/LogoConstructo";

type IconeProps = SVGProps<SVGSVGElement>;

type SidebarProps = {
    className?: string;
};

const estilos = {
    raiz: "sidebar sticky top-0 z-20 hidden h-dvh flex-none flex-col items-start self-stretch border-r border-border-muted bg-card text-foreground transition-[width] duration-300 md:flex",
    aberta: "w-60",
    fechada: "w-20",
    cabecalho: "sidebar__cabecalho flex w-full items-center gap-3 border-b border-border-muted px-4 py-3.5",
    cabecalhoFechado: "justify-center px-2",
    marca: "sidebar__marca flex min-w-0 items-center gap-3 overflow-hidden text-foreground-strong no-underline",
    nome: "sidebar__nome overflow-hidden whitespace-nowrap font-display text-[19px] font-semibold leading-6 text-foreground-strong transition-[max-width,opacity] duration-300",
    nomeVisivel: "max-w-36 opacity-100",
    nomeOculto: "max-w-0 opacity-0",
    alternar: "sidebar__alternar ds-icon-button ml-auto h-9 w-9 flex-none border border-border-control bg-subtle text-foreground-muted hover:bg-surface-hover hover:text-foreground-strong",
    alternarFechado: "absolute left-[64px] top-3.5 z-10",
    seta: "h-5 w-5 transition-transform duration-300",
    navegacao: "sidebar__navegacao flex w-full grow flex-col items-start gap-1 px-2 py-4",
    secao: "sidebar__secao w-full overflow-hidden whitespace-nowrap px-3 pb-2 font-overline text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-muted transition-opacity duration-200",
    secaoOculta: "h-0 pb-0 opacity-0",
    lista: "sidebar__lista m-0 grid w-full list-none gap-1 p-0",
    rodape: "sidebar__rodape flex w-full items-center border-t border-border-muted px-4 py-3 text-foreground-muted",
    rodapeAberto: "justify-between",
    rodapeFechado: "justify-center px-2",
    ambiente: "items-center gap-2 overflow-hidden whitespace-nowrap",
    indicador: "h-2.5 w-2.5 flex-none rounded-full bg-success",
    versao: "font-mono text-code-sm text-foreground-muted",
} as const;

export default function Sidebar({ className = "" }: SidebarProps) {
    const [aberta, setAberta] = useState(true);
    const { pathname } = useLocation();

    const usuario = useRouteLoaderData<typeof exigirAcessoAoPainel>("admin-autenticado");
    const itensVisiveis = obterItensNavegacaoVisiveis(usuario?.papel);

    return (
        <aside
            className={cn(estilos.raiz, aberta ? estilos.aberta : estilos.fechada, className)}
            aria-label="Navegação principal"
        >
            <div className={cn(estilos.cabecalho, !aberta && estilos.cabecalhoFechado)}>
                <NavLink className={estilos.marca} to="/admin" aria-label="Constructo — início">
                    <LogoConstructo
                        className="h-8 w-8 flex-none text-[var(--color-constructo-primaria)]"
                        topoClassName="text-[var(--color-constructo-destaque)]"
                    />
                    <span className={cn(estilos.nome, aberta ? estilos.nomeVisivel : estilos.nomeOculto)}>Constructo</span>
                </NavLink>

                <button
                    className={cn(estilos.alternar, !aberta && estilos.alternarFechado)}
                    type="button"
                    aria-controls="sidebar-navegacao"
                    aria-expanded={aberta}
                    aria-label={aberta ? "Fechar menu lateral" : "Abrir menu lateral"}
                    title={aberta ? "Fechar menu" : "Abrir menu"}
                    onClick={() => setAberta((valorAtual) => !valorAtual)}
                >
                    <IconeSeta className={cn(estilos.seta, !aberta && "rotate-180")} aria-hidden="true" />
                </button>
            </div>

            <nav className={estilos.navegacao} id="sidebar-navegacao">
                <span className={cn(estilos.secao, aberta ? "opacity-100" : estilos.secaoOculta)}>Menu principal</span>

                <ul className={estilos.lista}>
                    {itensVisiveis.map(({ rotulo, rota, iconeKey, exato }) => (
                        <SidebarItem
                            key={rota}
                            texto={rotulo}
                            iconeKey={iconeKey}
                            rota={rota}
                            ativo={Boolean(matchPath({ path: rota, end: exato }, pathname))}
                            recolhido={!aberta}
                        />
                    ))}
                </ul>
            </nav>

            <div className={cn(estilos.rodape, aberta ? estilos.rodapeAberto : estilos.rodapeFechado)} aria-hidden="true">
                <span className={cn(estilos.ambiente, aberta ? "flex" : "hidden")}>
                    <span className={estilos.indicador} />
                    <span className={estilos.versao}>Constructo Web</span>
                </span>
            </div>
        </aside>
    );
}

function IconeSeta(props: IconeProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
            <path d="m15 18-6-6 6-6" />
        </svg>
    );
}
