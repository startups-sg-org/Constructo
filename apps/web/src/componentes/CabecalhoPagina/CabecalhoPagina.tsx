import type { ReactNode } from "react";

export type CabecalhoPaginaProps = {
    titulo?: string;
    subtitulo?: string;
    acao?: ReactNode;
};

export default function CabecalhoPagina({
    titulo,
    subtitulo,
    acao
}: CabecalhoPaginaProps) {
    return (
        <header className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-border-muted pb-4">
            <div className="grid gap-1">
                {titulo && (
                    <h1 className="m-0 font-display text-[26px] font-semibold leading-8 tracking-[-0.015em] text-foreground-strong">
                        {titulo}
                    </h1>
                )}
                {subtitulo && (
                    <p className="m-0 text-body-md text-foreground-muted">{subtitulo}</p>
                )}
            </div>
            {acao && <div className="flex flex-wrap items-center gap-2">{acao}</div>}
        </header>
    );
}
