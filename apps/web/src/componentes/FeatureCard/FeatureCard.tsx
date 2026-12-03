import type { ReactNode } from "react";

export type FeatureCardProps = {
    icone: ReactNode;
    titulo: string;
    descricao: string;
};

export default function FeatureCard({
    icone,
    titulo,
    descricao
}: FeatureCardProps) {
    return (
        <article className="grid gap-3 rounded-2xl border border-border-card bg-card p-6 shadow-[0_6px_20px_rgb(15_42_39_/_4%)] transition-transform duration-200 hover:-translate-y-0.5">
            <div
                className="grid h-11 w-11 place-items-center rounded-xl border border-brand/15 bg-surface-selected text-brand [&>svg]:h-5 [&>svg]:w-5 [&>svg]:fill-none [&>svg]:stroke-current [&>svg]:stroke-[1.8]"
                aria-hidden="true"
            >
                {icone}
            </div>
            <h3 className="m-0 font-display text-headline-sm font-semibold text-foreground-strong">
                {titulo}
            </h3>
            <p className="m-0 text-body-md leading-6 text-foreground-muted">
                {descricao}
            </p>
        </article>
    );
}
