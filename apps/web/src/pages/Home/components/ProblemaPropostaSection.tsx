import {
    IconeAvancoDourado,
    IconeBuscaDourado,
    IconeCamadasDourado,
    IconePredioDourado,
    IconeVitrineDourado,
} from "./LuxuryIcons";

const DORES_MERCADO = [
    {
        codigo: "01",
        categoria: "Dispersão",
        titulo: "Informações fragmentadas",
        descricao:
            "Dados importantes distribuídos entre planilhas, documentos, conversas e ferramentas diferentes.",
        Icone: IconeCamadasDourado,
    },
    {
        codigo: "02",
        categoria: "Acompanhamento",
        titulo: "Dificuldade de acompanhamento",
        descricao:
            "Mais esforço para entender o avanço das etapas e relacionar informações de planejamento e execução.",
        Icone: IconeAvancoDourado,
    },
    {
        codigo: "03",
        categoria: "Registros",
        titulo: "Falta de rastreabilidade",
        descricao:
            "Dificuldade para localizar registros, evidências e informações relacionadas ao andamento da obra.",
        Icone: IconeBuscaDourado,
    },
    {
        codigo: "04",
        categoria: "Relacionamento",
        titulo: "Comunicação distante do comprador",
        descricao:
            "Clientes que precisam solicitar informações constantemente para entender a evolução do imóvel.",
        Icone: IconeVitrineDourado,
    },
    {
        codigo: "05",
        categoria: "Consolidação",
        titulo: "Gestão descentralizada",
        descricao:
            "Equipes que precisam consultar diferentes fontes para construir uma visão consolidada do empreendimento.",
        Icone: IconePredioDourado,
    },
] as const;

export function ProblemaPropostaSection() {
    return (
        <section
            id="proposta"
            className="border-t border-[var(--lp-border-soft)] bg-[var(--lp-bg-secondary)] py-20 transition-colors duration-200 lg:py-24"
        >
            <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-6 lg:px-8">
                {/* Parte 1: O Desafio da Construção */}
                <div className="mb-12 text-center">
                    <div className="flex w-full items-center gap-4 sm:gap-8">
                        <span
                            aria-hidden="true"
                            className="h-px flex-1 bg-gradient-to-r from-transparent via-[var(--lp-border)] to-[var(--lp-gold)]/75"
                        />
                        <h2 className="font-[var(--font-luxury-display)] text-xl font-semibold tracking-[-0.02em] text-[var(--lp-text-primary)] sm:shrink-0 sm:text-3xl lg:text-[34px]">
                            Os desafios da <span className="text-[var(--lp-gold)]">construção civil</span>
                        </h2>
                        <span
                            aria-hidden="true"
                            className="h-px flex-1 bg-gradient-to-l from-transparent via-[var(--lp-border)] to-[var(--lp-gold)]/75"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5 xl:gap-5">
                    {DORES_MERCADO.map((dor) => {
                        const Icone = dor.Icone;

                        return (
                            <article
                                key={dor.codigo}
                                className="flex flex-col rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-5 shadow-[var(--lp-card-shadow)] transition-colors duration-200 hover:border-[var(--lp-gold-border)] hover:bg-[var(--lp-surface-hover)] xl:p-6"
                            >
                                <div className="flex items-center justify-between gap-2 border-b border-[var(--lp-border-soft)] pb-4">
                                    <div className="flex min-w-0 items-center gap-2.5">
                                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] text-[var(--lp-gold)] xl:h-10 xl:w-10">
                                            <Icone className="h-5 w-5" />
                                        </span>
                                        <span className="whitespace-nowrap text-[11px] font-medium tracking-[0.02em] text-[var(--lp-gold-text)] xl:text-xs">
                                            {dor.categoria}
                                        </span>
                                    </div>

                                    <span className="shrink-0 font-[var(--font-luxury-display)] text-xs font-semibold tracking-[0.12em] text-[var(--lp-text-muted)]">
                                        {dor.codigo}
                                    </span>
                                </div>

                                <h3 className="mt-5 font-[var(--font-luxury-display)] text-lg font-semibold leading-[1.32] tracking-[-0.015em] text-[var(--lp-text-primary)]">
                                    {dor.titulo}
                                </h3>

                                <p className="mt-3 text-sm leading-[1.7] text-[var(--lp-text-muted)]">
                                    {dor.descricao}
                                </p>
                            </article>
                        );
                    })}
                </div>

            </div>
        </section>
    );
}

export default ProblemaPropostaSection;
