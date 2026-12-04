import type { ReactNode } from "react";
import { cn } from "../../utils/classes";

type CabecalhoSecaoProps = {
    etiqueta?: string;
    titulo: string;
    tituloId?: string;
    descricao?: ReactNode;
    complemento?: ReactNode;
    nivel?: 2 | 3;
    comDivisor?: boolean;
    className?: string;
};

export default function CabecalhoSecao({
    etiqueta,
    titulo,
    tituloId,
    descricao,
    complemento,
    nivel = 2,
    comDivisor = false,
    className,
}: CabecalhoSecaoProps) {
    const Titulo = nivel === 3 ? "h3" : "h2";

    return (
        <header
            className={cn(
                "cabecalho-secao flex flex-wrap items-start justify-between gap-3",
                comDivisor && "cabecalho-secao--com-divisor border-b border-border-muted pb-3",
                className,
            )}
        >
            <div className="cabecalho-secao__textos grid gap-1">
                {etiqueta && <span className="subtitulo">{etiqueta}</span>}
                <Titulo className="cabecalho-secao__titulo m-0 font-display text-[18px] font-semibold leading-6 text-foreground-strong" id={tituloId}>
                    {titulo}
                </Titulo>
            </div>
            {descricao && <p className="cabecalho-secao__apoio m-0 basis-full text-[13px] leading-5 text-foreground-muted">{descricao}</p>}
            {complemento}
        </header>
    );
}
