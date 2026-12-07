import type { ComponentType } from "react";
import {
    IconeAvancoDourado,
    IconeCamadasDourado,
    IconeDreDourado,
    IconeEscudoCheckDourado,
    IconeMedicoesDourado,
    IconePredioDourado,
    IconeRastreabilidadeDourado,
    IconeVitrineDourado,
} from "./LuxuryIcons";

interface CardVerticalItem {
    codigo: string;
    categoria: string;
    titulo: string;
    descricao: string;
    Icone: ComponentType<{ className?: string }>;
}

const DIFERENCIAIS_BRIEFING: readonly CardVerticalItem[] = [
    {
        codigo: "01",
        categoria: "Integração",
        titulo: "Visão integrada",
        descricao:
            "Informações de empreendimentos, etapas, contratos, medições e evidências organizadas para facilitar o acompanhamento.",
        Icone: IconeCamadasDourado,
    },
    {
        codigo: "02",
        categoria: "Execução",
        titulo: "Mais clareza na execução",
        descricao:
            "Registros e evidências associados aos marcos da obra ajudam a contextualizar o progresso e consultar informações relevantes.",
        Icone: IconeRastreabilidadeDourado,
    },
    {
        codigo: "03",
        categoria: "Mobilidade",
        titulo: "Mobilidade para equipes e clientes",
        descricao:
            "Acesse informações pelo ambiente web ou aplicativo mobile, aproximando a gestão do escritório da realidade do canteiro.",
        Icone: IconeAvancoDourado,
    },
    {
        codigo: "04",
        categoria: "Transparência",
        titulo: "Transparência para compradores",
        descricao:
            "Disponibilize informações e evidências do empreendimento para que seus clientes acompanhem sua evolução com mais tranquilidade.",
        Icone: IconeVitrineDourado,
    },
    {
        codigo: "05",
        categoria: "Decisão",
        titulo: "Informações que apoiam decisões",
        descricao:
            "Organize dados operacionais e contratuais para proporcionar uma base mais clara e estruturada para a gestão.",
        Icone: IconeDreDourado,
    },
] as const;

const PUBLICOS_ALVO: readonly CardVerticalItem[] = [
    {
        codigo: "01",
        categoria: "Operação",
        titulo: "Construtoras e incorporadoras",
        descricao:
            "Organize informações operacionais, acompanhe empreendimentos e fortaleça a comunicação com seus compradores.",
        Icone: IconePredioDourado,
    },
    {
        codigo: "02",
        categoria: "Diretoria",
        titulo: "Gestores e diretores",
        descricao:
            "Tenha informações mais organizadas para acompanhar projetos e apoiar decisões estratégicas.",
        Icone: IconeEscudoCheckDourado,
    },
    {
        codigo: "03",
        categoria: "Canteiro",
        titulo: "Engenheiros e equipes de campo",
        descricao:
            "Registre evidências, acompanhe etapas e consulte informações relacionadas à execução.",
        Icone: IconeMedicoesDourado,
    },
    {
        codigo: "04",
        categoria: "Cliente",
        titulo: "Compradores de imóveis",
        descricao:
            "Acompanhe as atualizações e evidências disponibilizadas sobre o imóvel, com mais transparência durante a jornada de aquisição.",
        Icone: IconeVitrineDourado,
    },
];

function GradeCards({
    itens,
    variante,
}: {
    itens: readonly CardVerticalItem[];
    variante: "colunas-5" | "governanca";
}) {
    const isGovernanca = variante === "governanca";

    return (
        <div
            className={
                isGovernanca
                    ? "grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-7"
                    : "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5 xl:gap-5"
            }
        >
            {itens.map((item, idx) => {
                const Icone = item.Icone;
                const isUltimoCardImpar =
                    isGovernanca && itens.length % 2 === 1 && idx === itens.length - 1;

                return (
                    <article
                        key={item.codigo}
                        className={`flex flex-col rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] shadow-[var(--lp-card-shadow)] transition-colors duration-200 hover:border-[var(--lp-gold-border)] hover:bg-[var(--lp-surface-hover)] ${
                            isGovernanca
                                ? `justify-between p-7 sm:p-8 lg:p-9 ${
                                      isUltimoCardImpar ? "md:col-span-2" : ""
                                  }`
                                : "p-5 xl:p-6"
                        }`}
                    >
                        <div>
                            <div
                                className={`flex items-center justify-between border-b border-[var(--lp-border-soft)] ${
                                    isGovernanca ? "gap-4 pb-5" : "gap-2 pb-4"
                                }`}
                            >
                                <div className="flex min-w-0 items-center gap-2.5">
                                    <span
                                        className={`inline-flex shrink-0 items-center justify-center rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] text-[var(--lp-gold)] ${
                                            isGovernanca ? "h-10 w-10" : "h-9 w-9 xl:h-10 xl:w-10"
                                        }`}
                                    >
                                        <Icone className="h-5 w-5" />
                                    </span>
                                    <span
                                        className={`whitespace-nowrap font-medium text-[var(--lp-gold-text)] ${
                                            isGovernanca
                                                ? "text-xs tracking-[0.04em]"
                                                : "text-[11px] tracking-[0.02em] xl:text-xs"
                                        }`}
                                    >
                                        {item.categoria}
                                    </span>
                                </div>

                                <span className="shrink-0 font-[var(--font-luxury-display)] text-xs font-semibold tracking-[0.12em] text-[var(--lp-text-muted)]">
                                    {item.codigo}
                                </span>
                            </div>

                            <h3
                                className={`font-[var(--font-luxury-display)] font-semibold leading-[1.32] tracking-[-0.015em] text-[var(--lp-text-primary)] ${
                                    isGovernanca ? "mt-6 text-xl" : "mt-5 text-lg"
                                }`}
                            >
                                {item.titulo}
                            </h3>

                            <p
                                className={
                                    isGovernanca
                                        ? "mt-3.5 max-w-[70ch] text-[15px] leading-[1.72] text-[var(--lp-text-muted)]"
                                        : "mt-3 text-sm leading-[1.7] text-[var(--lp-text-muted)]"
                                }
                            >
                                {item.descricao}
                            </p>
                        </div>
                    </article>
                );
            })}
        </div>
    );
}

export function BeneficiosPassosSection() {
    return (
        <section
            id="beneficios"
            className="border-t border-[var(--lp-border-soft)] bg-[var(--lp-bg-secondary)] py-20 transition-colors duration-200 lg:py-24"
        >
            <div className="mx-auto w-full max-w-[1760px] space-y-20 px-4 sm:px-6 lg:px-8">
                {/* 6. Seção de Diferenciais — Por que Constructo? */}
                <div>
                    <div className="mb-12 text-center">
                        <div className="flex w-full items-center gap-4 sm:gap-8">
                            <span
                                aria-hidden="true"
                                className="h-px flex-1 bg-gradient-to-r from-transparent via-[var(--lp-border)] to-[var(--lp-gold)]/75"
                            />

                            <h2 className="max-w-3xl font-[var(--font-luxury-display)] text-xl font-semibold leading-[1.2] tracking-[-0.02em] text-[var(--lp-text-primary)] sm:text-3xl lg:text-[34px]">
                                <span className="text-[var(--lp-gold)]">Conecte</span> tudo o que
                                acontece na sua obra.
                            </h2>

                            <span
                                aria-hidden="true"
                                className="h-px flex-1 bg-gradient-to-l from-transparent via-[var(--lp-border)] to-[var(--lp-gold)]/75"
                            />
                        </div>
                    </div>

                    <GradeCards itens={DIFERENCIAIS_BRIEFING} variante="colunas-5" />
                </div>

                {/* 7. Seção Para quem é o Constructo */}
                <div>
                    <div className="mb-12 text-center">
                        <div className="flex w-full items-center gap-4 sm:gap-8">
                            <span
                                aria-hidden="true"
                                className="h-px flex-1 bg-gradient-to-r from-transparent via-[var(--lp-border)] to-[var(--lp-gold)]/75"
                            />

                            <h2 className="max-w-3xl font-[var(--font-luxury-display)] text-xl font-semibold leading-[1.2] tracking-[-0.02em] text-[var(--lp-text-primary)] sm:text-3xl lg:text-[34px]">
                                Feito para quem{" "}
                                <span className="text-[var(--lp-gold)]">constrói</span> e para quem{" "}
                                <span className="text-[var(--lp-gold)]">compra</span>
                            </h2>

                            <span
                                aria-hidden="true"
                                className="h-px flex-1 bg-gradient-to-l from-transparent via-[var(--lp-border)] to-[var(--lp-gold)]/75"
                            />
                        </div>
                    </div>

                    <GradeCards itens={PUBLICOS_ALVO} variante="governanca" />
                </div>
            </div>
        </section>
    );
}

export default BeneficiosPassosSection;
