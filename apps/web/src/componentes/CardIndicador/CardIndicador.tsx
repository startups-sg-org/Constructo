import type { ReactNode } from "react";

export type CardIndicadorProps = {
    titulo: string;
    valor: ReactNode;
    icone: ReactNode;
    descricao?: string;
};

export default function CardIndicador({
    titulo,
    valor,
    icone,
    descricao
}: CardIndicadorProps) {
    return (
        <article className="flex items-start gap-4 rounded-xl border border-border-card bg-card p-5 shadow-[0_2px_8px_rgb(15_42_39_/_4%)]">
            <div
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface-selected text-brand [&>svg]:h-5 [&>svg]:w-5"
                aria-hidden="true"
            >
                {icone}
            </div>

            <div className="min-w-0 grid gap-1">
                <h2 className="m-0 text-[13px] font-medium text-foreground-muted">
                    {titulo}
                </h2>
                <p className="m-0 font-display text-[24px] font-bold leading-7 text-foreground-strong">
                    {valor}
                </p>
                {descricao && (
                    <p className="m-0 text-[12px] leading-4 text-foreground-muted">
                        {descricao}
                    </p>
                )}
            </div>
        </article>
    );
}
