import { useEffect, useState } from "react";
import {
    Link,
    NavLink,
    Outlet,
    useLocation,
    useMatch,
    useRouteLoaderData,
    useSearchParams,
} from "react-router-dom";

import { PROGRESS_UPDATED_EVENT } from "../../../componentes/ProgressOverview/ProgressOverview";

import { carregarEmpreendimento } from "../../../features/empreendimentos/empreendimentos.loader";
import {
    resolverFotoEstagioAtualObra,
    type FotoEstagioObra,
} from "../../../features/empreendimentos/resolverFotoEstagioObra";
import { listarEvidencias } from "../../../features/evidencias/evidencias.service";
import {
    obterConfigVitrine,
    type VitrineEmpreendimentoConfig,
} from "../../../features/vitrine/vitrine.service";
import type { Evidencia } from "../../evidencias/types";
import { cn } from "../../../utils/classes";
import {
    formatarDataEmpreendimento,
    obterClassesStatus,
    obterRotuloStatus,
} from "./empreendimentoFormatters";

export type LayoutEmpreendimentoContext = {
    vitrine: VitrineEmpreendimentoConfig | null;
    evidencias: Evidencia[];
    fotoEstagio: FotoEstagioObra;
};

type AbaEmpreendimento = {
    rotulo: string;
    destino: string;
    icone: string;
    fimExato?: boolean;
};

const abas: readonly AbaEmpreendimento[] = [
    { rotulo: "Visualizar", destino: "", icone: "bi-eye", fimExato: true },
    { rotulo: "Editar", destino: "editar", icone: "bi-pencil" },
    { rotulo: "Estrutura", destino: "estrutura", icone: "bi-diagram-3" },
    { rotulo: "Taxonomia", destino: "taxonomia", icone: "bi-tags" },
    { rotulo: "Contratos", destino: "contratos", icone: "bi-file-earmark-text" },
    { rotulo: "Financeiro", destino: "financeiro", icone: "bi-cash-coin" },
    { rotulo: "Medições", destino: "medicoes", icone: "bi-bar-chart" },
    { rotulo: "Documentos", destino: "documentos", icone: "bi-folder" },
];

const estilos = {
    raizPadrao:
        "mx-auto grid w-full max-w-[1280px] min-w-0 gap-4 text-foreground [&_.pagina-painel]:mx-auto [&_.pagina-painel]:max-w-none",
    raizFundo:
        "obra-overview-canvas relative -mx-4 -mt-2 -mb-6 min-h-[calc(100dvh-58px)] overflow-x-clip text-[var(--lp-text-primary)] [&_.pagina-painel]:mx-auto [&_.pagina-painel]:max-w-none",
    raizObservatorio:
        "relative -mx-4 -mt-2 -mb-6 min-h-[calc(100dvh-58px)] bg-[var(--lp-bg-secondary)] text-[var(--lp-text-primary)] [&_.pagina-painel]:mx-auto [&_.pagina-painel]:max-w-none",
    breadcrumb: "flex min-w-0 items-center gap-2 text-[12px] leading-4 text-[var(--lp-text-muted)]",
    breadcrumbLink:
        "ds-focus-ring-offset rounded-sm text-[var(--lp-text-muted)] no-underline transition-colors hover:text-[var(--lp-gold-text)]",
    cabecalho:
        "ds-panel flex w-full min-w-0 items-center justify-between gap-4 rounded-2xl border-[var(--lp-border)] bg-[var(--lp-surface)] px-5 py-4 max-md:items-start max-sm:px-4",
    identidade: "flex min-w-0 items-center gap-4 max-sm:items-start max-sm:gap-3",
    icone:
        "grid h-12 w-12 flex-none place-items-center rounded-xl border border-[var(--lp-gold-border)] bg-[var(--lp-gold-soft)] text-[22px] text-[var(--lp-gold-text)]",
    dados: "grid min-w-0 gap-1.5",
    linhaTitulo: "flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1",
    titulo:
        "min-w-0 font-[var(--font-luxury-display)] text-2xl font-semibold tracking-[-0.02em] text-[var(--lp-text-primary)] max-md:text-xl",
    metadados:
        "flex min-w-0 flex-wrap items-center gap-2 text-[13px] leading-5 text-[var(--lp-text-muted)]",
    abas:
        "ds-panel flex w-full min-w-0 flex-nowrap items-center gap-1 overflow-x-auto scroll-smooth rounded-xl border-[var(--lp-border)] bg-[var(--lp-surface)] p-1.5 [scrollbar-width:thin] snap-x",
    aba: "ds-focus-ring-offset flex h-10 flex-none snap-start items-center gap-2 whitespace-nowrap rounded-lg px-3.5 text-[13px] font-medium leading-5 no-underline transition-colors",
    abaAtiva: "bg-[var(--lp-gold-soft)] font-semibold text-[var(--lp-gold-text)]",
    abaInativa:
        "text-[var(--lp-text-muted)] hover:bg-[var(--lp-surface-hover)] hover:text-[var(--lp-text-primary)]",
    conteudo: "min-w-0",
} as const;

export default function LayoutEmpreendimentos() {
    const empreendimento = useRouteLoaderData<typeof carregarEmpreendimento>("empreendimento");
    const matchVisaoGeral = useMatch({
        path: "/admin/empreendimentos/:empreendimentoId",
        end: true,
    });
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const isVisaoGeral = Boolean(matchVisaoGeral);
    const visaoParam = (searchParams.get("visao") ?? "obra").toLowerCase();
    const mostrarFotoFundo = isVisaoGeral && visaoParam === "obra";

    const [vitrine, setVitrine] = useState<VitrineEmpreendimentoConfig | null>(null);
    const [evidencias, setEvidencias] = useState<Evidencia[]>([]);
    const [versaoLayout, setVersaoLayout] = useState(0);

    const empreendimentoId = empreendimento?.id;

    useEffect(() => {
        const aoAtualizar = () => setVersaoLayout((v) => v + 1);
        window.addEventListener(PROGRESS_UPDATED_EVENT, aoAtualizar);
        return () => window.removeEventListener(PROGRESS_UPDATED_EVENT, aoAtualizar);
    }, []);

    useEffect(() => {
        if (!empreendimentoId) return;

        const controller = new AbortController();

        obterConfigVitrine(empreendimentoId, { signal: controller.signal })
            .then((dados) => {
                if (!controller.signal.aborted) setVitrine(dados);
            })
            .catch(() => undefined);

        listarEvidencias(empreendimentoId, {}, { signal: controller.signal })
            .then((lista) => {
                if (!controller.signal.aborted) setEvidencias(lista);
            })
            .catch(() => undefined);

        return () => controller.abort();
    }, [empreendimentoId, location.pathname, versaoLayout]);

    if (!empreendimento) return null;

    const rotaBase = `/admin/empreendimentos/${empreendimento.id}`;
    const fotoEstagio = resolverFotoEstagioAtualObra({
        empreendimentoId: empreendimento.id,
        capaUrl: vitrine?.capa_url,
        evidencias,
    });

    if (isVisaoGeral) {
        return (
            <section
                className={mostrarFotoFundo ? estilos.raizFundo : estilos.raizObservatorio}
                aria-labelledby="empreendimento-titulo"
            >
                {mostrarFotoFundo && (
                    <div className="pointer-events-none absolute inset-0 overflow-hidden print:hidden">
                        <img
                            src={fotoEstagio.url}
                            alt={`Estágio atual da construção de ${empreendimento.nome}`}
                            className="h-full w-full object-cover object-[70%_center] brightness-[1.1] contrast-[1.05]"
                        />
                        <div aria-hidden="true" className="obra-overview-scrim absolute inset-0" />
                        <div
                            aria-hidden="true"
                            className="obra-overview-top-scrim absolute inset-x-0 top-0 h-32"
                        />
                        <div
                            aria-hidden="true"
                            className="obra-overview-bottom-scrim absolute inset-x-0 bottom-0 h-36"
                        />
                    </div>
                )}

                <div className="relative z-10 mx-auto flex w-full max-w-[1440px] min-w-0 flex-col gap-3 px-5 pb-4 pt-3.5 sm:px-8 lg:px-10">
                    {/* Barra compacta superior: título/status + áreas operacionais do empreendimento */}
                    <div className="print:hidden flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                        <div className="min-w-0">
                            <nav aria-label="Breadcrumb">
                                <ol className={estilos.breadcrumb}>
                                    <li className="flex-none" aria-hidden="true">
                                        <i className="bi bi-building" />
                                    </li>
                                    <li className="flex-none">
                                        <Link className={estilos.breadcrumbLink} to="/admin/obras">
                                            Empreendimentos
                                        </Link>
                                    </li>
                                    <li className="flex-none" aria-hidden="true">
                                        /
                                    </li>
                                    <li
                                        className="truncate font-medium text-[var(--lp-text-primary)]"
                                        aria-current="page"
                                    >
                                        {empreendimento.nome}
                                    </li>
                                </ol>
                            </nav>

                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                                <h1
                                    className="font-[var(--font-luxury-display)] text-lg font-semibold tracking-[-0.015em] text-[var(--lp-text-primary)] sm:text-xl"
                                    id="empreendimento-titulo"
                                >
                                    {empreendimento.nome}
                                </h1>
                                <span className={obterClassesStatus(empreendimento.status)}>
                                    <span
                                        className="h-1.5 w-1.5 rounded-full bg-current"
                                        aria-hidden="true"
                                    />
                                    {obterRotuloStatus(empreendimento.status)}
                                </span>
                                <span className="hidden items-center gap-1.5 text-xs text-[var(--lp-text-muted)] sm:inline-flex">
                                    <i className="bi bi-geo-alt" aria-hidden="true" />
                                    <span>
                                        {empreendimento.endereco || "Localização não informada"}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span>
                                        Atualizado em{" "}
                                        {formatarDataEmpreendimento(empreendimento.atualizado_em)}
                                    </span>
                                </span>
                            </div>
                        </div>

                        <nav
                            className="flex min-w-0 flex-nowrap items-center gap-1 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                            aria-label="Áreas do empreendimento"
                        >
                            {abas.map((aba) => (
                                <NavLink
                                    className={({ isActive }) =>
                                        cn(
                                            "ds-focus-ring-offset flex h-8 flex-none items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium no-underline transition-colors",
                                            isActive
                                                ? "border border-[var(--lp-gold-border)] bg-[var(--lp-gold-soft)] font-semibold text-[var(--lp-gold-text)]"
                                                : "text-[var(--lp-text-muted)] hover:bg-[var(--lp-surface)]/45 hover:text-[var(--lp-text-primary)]",
                                        )
                                    }
                                    end={aba.fimExato ?? false}
                                    key={aba.rotulo}
                                    to={aba.destino ? `${rotaBase}/${aba.destino}` : rotaBase}
                                >
                                    <i className={cn("bi", aba.icone)} aria-hidden="true" />
                                    {aba.rotulo}
                                </NavLink>
                            ))}
                        </nav>
                    </div>

                    <div className={estilos.conteudo}>
                        <Outlet
                            context={
                                {
                                    vitrine,
                                    evidencias,
                                    fotoEstagio,
                                } satisfies LayoutEmpreendimentoContext
                            }
                        />
                    </div>
                </div>
            </section>
        );
    }

    return (
        <section className={estilos.raizPadrao} aria-labelledby="empreendimento-titulo">
            <nav aria-label="Breadcrumb" className="print:hidden">
                <ol className={estilos.breadcrumb}>
                    <li className="flex-none" aria-hidden="true">
                        <i className="bi bi-building" />
                    </li>
                    <li className="flex-none">
                        <Link className={estilos.breadcrumbLink} to="/admin/obras">
                            Empreendimentos
                        </Link>
                    </li>
                    <li className="flex-none" aria-hidden="true">
                        /
                    </li>
                    <li className="truncate font-medium text-foreground-strong" aria-current="page">
                        {empreendimento.nome}
                    </li>
                </ol>
            </nav>

            <header className={cn(estilos.cabecalho, "print:hidden")}>
                <div className={estilos.identidade}>
                    <span className={estilos.icone} aria-hidden="true">
                        <i className="bi bi-building" />
                    </span>
                    <div className={estilos.dados}>
                        <div className={estilos.linhaTitulo}>
                            <h1 className={estilos.titulo} id="empreendimento-titulo">
                                {empreendimento.nome}
                            </h1>
                            <span className={obterClassesStatus(empreendimento.status)}>
                                <span
                                    className="h-1.5 w-1.5 rounded-full bg-current"
                                    aria-hidden="true"
                                />
                                {obterRotuloStatus(empreendimento.status)}
                            </span>
                        </div>
                        <p className={estilos.metadados}>
                            <i className="bi bi-geo-alt" aria-hidden="true" />
                            <span className="min-w-0 truncate text-foreground">
                                {empreendimento.endereco || "Localização não informada"}
                            </span>
                            <span
                                className="h-1 w-1 rounded-full bg-foreground-muted"
                                aria-hidden="true"
                            />
                            <span>
                                Atualizado em {formatarDataEmpreendimento(empreendimento.atualizado_em)}
                            </span>
                        </p>
                    </div>
                </div>
            </header>

            <nav className={cn(estilos.abas, "print:hidden")} aria-label="Áreas do empreendimento">
                {abas.map((aba) => (
                    <NavLink
                        className={({ isActive }) =>
                            cn(estilos.aba, isActive ? estilos.abaAtiva : estilos.abaInativa)
                        }
                        end={aba.fimExato ?? false}
                        key={aba.rotulo}
                        to={aba.destino ? `${rotaBase}/${aba.destino}` : rotaBase}
                    >
                        <i className={cn("bi", aba.icone)} aria-hidden="true" />
                        {aba.rotulo}
                    </NavLink>
                ))}
            </nav>

            <div className={estilos.conteudo}>
                <Outlet
                    context={
                        {
                            vitrine,
                            evidencias,
                            fotoEstagio,
                        } satisfies LayoutEmpreendimentoContext
                    }
                />
            </div>
        </section>
    );
}
