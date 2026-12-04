import { Link } from "react-router-dom";
import { cn } from "../../utils/classes";
import type { NavIconKey } from "./navigationItems";
import SidebarNavIcon from "./SidebarNavIcon";

export type SidebarItemProps = {
    texto: string;
    iconeKey: NavIconKey;
    rota: string;
    ativo: boolean;
    recolhido?: boolean;
    onSelect?: () => void;
};

const estilos = {
    item: "sidebar__item ds-focus-ring-offset group relative flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-body-md font-medium text-foreground no-underline transition-colors hover:bg-surface-hover hover:text-foreground-strong",
    ativo: "sidebar__item--ativo bg-surface-selected text-foreground-strong before:absolute before:inset-y-1 before:left-0 before:w-[3px] before:rounded-full before:bg-accent",
    recolhido: "sidebar__item--recolhido justify-center px-2",
    icone: "h-5 w-5 flex-none",
    iconeAtivo: "text-brand",
    iconeInativo: "text-foreground-muted group-hover:text-foreground",
    rotulo: "sidebar__item-rotulo overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-300",
    rotuloVisivel: "max-w-40 opacity-100",
    rotuloOculto: "max-w-0 opacity-0",
} as const;

export default function SidebarItem({
    texto,
    iconeKey,
    rota,
    ativo,
    recolhido = false,
    onSelect,
}: SidebarItemProps) {
    return (
        <li>
            <Link
                className={cn(estilos.item, ativo && estilos.ativo, recolhido && estilos.recolhido)}
                to={rota}
                aria-current={ativo ? "page" : undefined}
                title={recolhido ? texto : undefined}
                onClick={onSelect}
            >
                <SidebarNavIcon
                    iconKey={iconeKey}
                    className={cn(estilos.icone, ativo ? estilos.iconeAtivo : estilos.iconeInativo)}
                    aria-hidden="true"
                />
                <span className={cn(estilos.rotulo, recolhido ? estilos.rotuloOculto : estilos.rotuloVisivel)}>
                    {texto}
                </span>
            </Link>
        </li>
    );
}
