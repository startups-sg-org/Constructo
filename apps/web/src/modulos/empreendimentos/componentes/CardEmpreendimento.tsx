import type { Empreendimento } from "@constructo/shared";
import { Link } from "react-router-dom";

import BadgeStatus from "../../../componentes/BadgeStatus/BadgeStatus";
import { formatarDataEmpreendimento, obterRotuloStatus, obterTomStatus } from "./empreendimentoFormatters";

type CardEmpreendimentoProps = {
    empreendimento: Empreendimento;
};

export default function CardEmpreendimento({ empreendimento }: CardEmpreendimentoProps) {
    return (
        <article className="ds-panel grid gap-4 p-5">
            <header className="flex flex-wrap items-start justify-between gap-3">
                <div className="grid gap-1">
                    <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.06em] text-foreground-muted">Empreendimento</p>
                    <h3 className="m-0 font-display text-[18px] font-semibold text-foreground-strong">{empreendimento.nome}</h3>
                </div>
                <BadgeStatus tom={obterTomStatus(empreendimento.status)}>
                    {obterRotuloStatus(empreendimento.status)}
                </BadgeStatus>
            </header>

            <dl className="m-0 grid gap-2 border-y border-border-muted py-3 text-[13px]">
                <div className="grid gap-0.5">
                    <dt className="text-[11px] font-medium uppercase tracking-wide text-foreground-muted">Endereço</dt>
                    <dd className="m-0 text-foreground">{empreendimento.endereco || "Endereço não informado"}</dd>
                </div>
                <div className="grid gap-0.5">
                    <dt className="text-[11px] font-medium uppercase tracking-wide text-foreground-muted">Descrição</dt>
                    <dd className="m-0 text-foreground">{empreendimento.descricao || "Descrição não informada"}</dd>
                </div>
                <div className="grid gap-0.5">
                    <dt className="text-[11px] font-medium uppercase tracking-wide text-foreground-muted">Criado em</dt>
                    <dd className="m-0 text-foreground">{formatarDataEmpreendimento(empreendimento.criado_em)}</dd>
                </div>
            </dl>

            <footer className="flex flex-wrap items-center gap-2">
                <Link
                    className="ds-focus-ring inline-flex min-h-9 items-center rounded-md border border-border-control bg-card px-3 text-[13px] font-medium text-foreground-strong no-underline hover:bg-surface-hover"
                    to={`/admin/empreendimentos/${empreendimento.id}`}
                >
                    Visualizar
                </Link>
                <Link
                    className="ds-focus-ring inline-flex min-h-9 items-center rounded-md bg-brand px-3 text-[13px] font-semibold text-white no-underline hover:bg-brand-hover"
                    to={`/admin/empreendimentos/${empreendimento.id}/editar`}
                >
                    Editar
                </Link>
                <Link
                    className="ds-focus-ring inline-flex min-h-9 items-center rounded-md border border-border-control bg-card px-3 text-[13px] font-medium text-foreground-strong no-underline hover:bg-surface-hover"
                    to={`/admin/empreendimentos/${empreendimento.id}/estrutura`}
                >
                    Estrutura
                </Link>
                <Link
                    className="ds-focus-ring inline-flex min-h-9 items-center rounded-md border border-border-control bg-card px-3 text-[13px] font-medium text-foreground-strong no-underline hover:bg-surface-hover"
                    to={`/admin/empreendimentos/${empreendimento.id}`}
                >
                    Taxonomia
                </Link>
            </footer>
        </article>
    );
}
