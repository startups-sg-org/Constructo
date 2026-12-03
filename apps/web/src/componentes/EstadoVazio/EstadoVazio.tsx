import type { ReactNode } from "react";
import { cn } from "../../utils/classes";

type EstadoVazioProps = {
    titulo: string;
    descricao?: string;
    icone?: ReactNode;
    className?: string;
};

export default function EstadoVazio({
    titulo,
    descricao,
    icone = <IconeEstrutura />,
    className,
}: EstadoVazioProps) {
    return (
        <div
            className={cn(
                "estado-vazio grid place-items-center gap-3 rounded-xl border border-dashed border-border-control bg-subtle p-8 text-center",
                className,
            )}
        >
            <span
                className="estado-vazio__icone grid h-11 w-11 place-items-center rounded-full bg-surface-selected text-brand [&>svg]:h-5 [&>svg]:w-5 [&>svg]:fill-none [&>svg]:stroke-current [&>svg]:stroke-[1.8]"
                aria-hidden="true"
            >
                {icone}
            </span>
            <div className="grid max-w-md gap-1">
                <h3 className="m-0 font-display text-[16px] font-semibold text-foreground-strong">
                    {titulo}
                </h3>
                {descricao && (
                    <p className="m-0 text-[13px] leading-5 text-foreground-muted">
                        {descricao}
                    </p>
                )}
            </div>
        </div>
    );
}

function IconeEstrutura() {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 21h16M6 21V9l6-4v16M12 10h6v11" />
            <path d="M9 12h1M9 16h1M15 13h1M15 17h1" />
        </svg>
    );
}
