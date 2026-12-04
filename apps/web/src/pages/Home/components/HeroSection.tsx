import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { IconeDocumento, IconeMedicao, IconeObra, SetaDireita } from "./icons";

export default function HeroSection() {
    return (
        <section
            className="scroll-mt-20 px-6 py-16 lg:py-24"
            id="inicio"
            aria-labelledby="titulo-inicio"
        >
            <div className="mx-auto grid max-w-[1180px] items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
                <div className="grid gap-6">
                    <p className="inline-flex w-fit items-center gap-2 rounded-full border border-brand/20 bg-surface-selected px-3.5 py-1.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-brand">
                        <span className="h-2 w-2 rounded-full bg-brand" aria-hidden="true" />
                        Sua obra sob controle
                    </p>
                    <h1
                        id="titulo-inicio"
                        className="m-0 font-display text-[clamp(2.25rem,4.8vw,3.75rem)] font-bold leading-[1.06] tracking-[-0.03em] text-foreground-strong [&_em]:not-italic [&_em]:text-brand"
                    >
                        Gestão de obras <em>simples e transparente.</em>
                    </h1>
                    <p className="m-0 max-w-xl text-[17px] leading-7 text-foreground-muted">
                        Acompanhe obras, contratos, medições e progresso em um único lugar.
                        Informação clara para decisões mais seguras, do planejamento à entrega.
                    </p>
                    <div className="flex flex-wrap items-center gap-3" aria-label="Ações principais">
                        <a
                            className="inline-flex min-h-12 items-center gap-2.5 rounded-xl bg-brand px-6 py-3 text-[15px] font-semibold text-white no-underline shadow-sm transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand [&>svg]:h-4 [&>svg]:w-4 [&>svg]:fill-none [&>svg]:stroke-current [&>svg]:stroke-2"
                            href="#recursos"
                        >
                            Conhecer a plataforma
                            <SetaDireita />
                        </a>
                        <Link
                            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border-control bg-card px-6 py-3 text-[15px] font-semibold text-foreground-strong no-underline transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                            to="/login"
                        >
                            Entrar
                        </Link>
                    </div>
                    <ul className="m-0 flex flex-wrap list-none gap-6 p-0 text-[14px] font-medium text-foreground [&>li]:inline-flex [&>li]:items-center [&>li]:gap-2 [&>li>svg]:h-4 [&>li>svg]:w-4 [&>li>svg]:fill-none [&>li>svg]:stroke-brand [&>li>svg]:stroke-[2.2]" aria-label="Benefícios da plataforma">
                        <li><IconeConfirmacao /> Visão em tempo real</li>
                        <li><IconeConfirmacao /> Dados centralizados</li>
                    </ul>
                </div>
                <PreviewSistema />
            </div>
        </section>
    );
}

function PreviewSistema() {
    return (
        <div
            className="relative"
            role="img"
            aria-label="Preview do painel de gestão do Constructo"
        >
            <div className="overflow-hidden rounded-2xl border border-border-card bg-card shadow-xl">
                <div className="flex items-center justify-between gap-3 border-b border-border-muted bg-subtle px-4 py-3">
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-foreground-strong">
                        <span className="grid h-7 w-7 place-items-center rounded-md bg-brand text-[13px] font-bold text-white">C</span>
                        <span>Constructo</span>
                    </div>
                    <div className="hidden flex-1 items-center gap-2 rounded-md border border-border-muted bg-card px-3 py-1.5 text-[12px] text-foreground-muted sm:flex [&>svg]:h-3.5 [&>svg]:w-3.5 [&>svg]:fill-none [&>svg]:stroke-current [&>svg]:stroke-2" aria-hidden="true">
                        <IconeBusca />
                        Buscar no painel...
                    </div>
                    <div className="grid h-7 w-7 place-items-center rounded-full bg-surface-selected text-[11px] font-semibold text-brand" aria-hidden="true">MS</div>
                </div>

                <div className="grid gap-4 p-4 sm:grid-cols-[120px_minmax(0,1fr)]">
                    <aside className="hidden gap-1 border-r border-border-muted pr-3 text-[12px] text-foreground-muted sm:grid sm:content-start [&>span]:flex [&>span]:items-center [&>span]:gap-2 [&>span]:rounded-md [&>span]:px-2 [&>span]:py-1.5 [&>span.ativo]:bg-surface-selected [&>span.ativo]:font-semibold [&>span.ativo]:text-brand [&>span>svg]:h-3.5 [&>span>svg]:w-3.5 [&>span>svg]:fill-none [&>span>svg]:stroke-current [&>span>svg]:stroke-[1.8]" aria-hidden="true">
                        <span className="ativo"><IconePainel /> Visão geral</span>
                        <span><IconeObra /> Obras</span>
                        <span><IconeDocumento /> Contratos</span>
                        <span><IconeMedicao /> Medições</span>
                    </aside>

                    <div className="grid gap-3">
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <small className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-foreground-muted">VISÃO GERAL</small>
                                <strong className="text-[15px] text-foreground-strong">Olá, Marina!</strong>
                            </div>
                            <span className="rounded-md bg-brand px-2.5 py-1 text-[11px] font-semibold text-white">+ Nova obra</span>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                            <Indicador rotulo="Obras ativas" valor="12" variacao="+2 este mês" />
                            <Indicador rotulo="Progresso médio" valor="68%" variacao="+8% este mês" />
                            <Indicador rotulo="Medições" valor="24" variacao="3 pendentes" destaque />
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-2">
                            <div className="grid gap-2 rounded-lg border border-border-muted bg-subtle p-3">
                                <div className="flex items-center justify-between text-[11px]">
                                    <span className="font-semibold text-foreground-strong">Progresso das obras</span>
                                    <small className="text-foreground-muted">Últimos 6 meses</small>
                                </div>
                                <div className="flex h-16 items-end gap-1.5" aria-hidden="true">
                                    {[42, 56, 48, 70, 62, 84].map((altura, indice) => (
                                        <span
                                            key={indice}
                                            className="flex-1 rounded-t bg-brand/80"
                                            style={{ height: `${altura}%` } as CSSProperties}
                                        />
                                    ))}
                                </div>
                            </div>

                            <div className="grid gap-1.5 rounded-lg border border-border-muted bg-subtle p-3">
                                <div className="flex items-center justify-between text-[11px]">
                                    <span className="font-semibold text-foreground-strong">Obra em destaque</span>
                                    <small className="text-brand">Ver detalhes</small>
                                </div>
                                <strong className="text-[13px] text-foreground-strong">Residencial Aurora</strong>
                                <small className="text-[11px] text-foreground-muted">Palmas, TO</small>
                                <div className="h-2 overflow-hidden rounded-full bg-surface-hover">
                                    <span className="block h-full w-3/4 rounded-full bg-brand" />
                                </div>
                                <small className="text-[11px] text-foreground-muted">Previsão de entrega: Dez/26</small>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="mt-3 inline-flex items-center gap-3 rounded-xl border border-border-card bg-card px-4 py-2.5 shadow-md sm:absolute sm:-bottom-4 sm:right-4 sm:mt-0">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-success-bg text-success [&>svg]:h-4 [&>svg]:w-4 [&>svg]:fill-none [&>svg]:stroke-current [&>svg]:stroke-2"><IconeTendencia /></span>
                <div>
                    <small className="block text-[11px] text-foreground-muted">Progresso geral</small>
                    <strong className="text-[14px] text-foreground-strong">+12,5%</strong>
                </div>
            </div>
        </div>
    );
}

function Indicador({ rotulo, valor, variacao, destaque = false }: {
    rotulo: string;
    valor: string;
    variacao: string;
    destaque?: boolean;
}) {
    return (
        <div className="grid gap-0.5 rounded-lg border border-border-muted bg-subtle p-2">
            <small className="text-[10px] text-foreground-muted">{rotulo}</small>
            <strong className="text-[16px] font-bold text-foreground-strong">{valor}</strong>
            <span className={destaque ? "text-[10px] font-medium text-warning" : "text-[10px] font-medium text-success"}>{variacao}</span>
        </div>
    );
}

function IconeConfirmacao() {
    return <svg aria-hidden="true" viewBox="0 0 20 20"><path d="m5.5 10 3 3 6-6" /></svg>;
}

function IconeBusca() {
    return <svg viewBox="0 0 20 20"><circle cx="8.5" cy="8.5" r="5" /><path d="m12.5 12.5 4 4" /></svg>;
}

function IconePainel() {
    return <svg viewBox="0 0 20 20"><rect x="3" y="3" width="5" height="5" /><rect x="12" y="3" width="5" height="5" /><rect x="3" y="12" width="5" height="5" /><rect x="12" y="12" width="5" height="5" /></svg>;
}

function IconeTendencia() {
    return <svg viewBox="0 0 24 24"><path d="m4 16 5-5 4 4 7-8M15 7h5v5" /></svg>;
}
