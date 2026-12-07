import type { SVGProps } from "react";

export interface LogoConstructoProps extends SVGProps<SVGSVGElement> {
    /** Classe opcional para estilizar a face superior isométrica (ex.: cor secundária do tema). */
    topoClassName?: string;
    /** Classe opcional para estilizar o corpo principal em "C". */
    corpoClassName?: string;
    /** Cor explícita da face superior (padrão: `currentColor` ou `topoClassName`). */
    topoColor?: string;
    /** Cor explícita do corpo principal (padrão: `currentColor` ou `corpoClassName`). */
    corpoColor?: string;
    /** Quando definido, ativa `role="img"` e `aria-label` acessível; caso contrário, atua como ícone decorativo. */
    tituloAcessivel?: string;
}

/**
 * Traçados do ícone geométrico em forma de "C" isométrico (grade 40×40).
 * Ajuste `TOPO_PATH` ou `CORPO_PATH` abaixo caso queira refinar os vértices exatos.
 */
const TOPO_PATH = "M20 2L35.56 10.95L26.51 16.11L11.05 7.16Z";
const CORPO_PATH =
    "M7.25 9.33L16.29 14.57L13.49 16.2V31.31L26.51 23.8L35.56 29.05L20 38L4.44 29.05V10.95Z";

export function LogoConstructo({
    className = "h-8 w-8",
    topoClassName,
    corpoClassName,
    topoColor = "currentColor",
    corpoColor = "currentColor",
    tituloAcessivel,
    ...props
}: LogoConstructoProps) {
    const atributosAcessibilidade = tituloAcessivel
        ? ({ role: "img", "aria-label": tituloAcessivel } as const)
        : ({ "aria-hidden": true } as const);

    return (
        <svg
            viewBox="0 0 40 40"
            fill="none"
            className={className}
            {...atributosAcessibilidade}
            {...props}
        >
            {tituloAcessivel ? <title>{tituloAcessivel}</title> : null}
            <path d={TOPO_PATH} fill={topoColor} className={topoClassName} />
            <path d={CORPO_PATH} fill={corpoColor} className={corpoClassName} />
        </svg>
    );
}

export default LogoConstructo;
