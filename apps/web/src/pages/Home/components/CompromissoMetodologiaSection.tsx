const COMPROMISSOS_CONFIANCA = [
    {
        etiqueta: "Atendimento direto",
        titulo: "Chega de atendimento impessoal e respostas genéricas.",
        descricao:
            "Fale diretamente com quem conhece o Constructo. Tenha acompanhamento próximo, tire suas dúvidas com agilidade e conte com uma equipe presente durante todo o processo de implantação.",
    },
    {
        etiqueta: "Avaliação sem compromisso",
        titulo: "Não contrate no escuro. Conheça antes de decidir.",
        descricao:
            "Veja o Constructo funcionando na prática, com uma apresentação alinhada à realidade da sua construtora. Entenda como a plataforma pode apoiar sua operação antes de assumir qualquer compromisso.",
    },
    {
        etiqueta: "Transparência que aproxima",
        titulo: "A venda termina na assinatura. A confiança precisa continuar.",
        descricao:
            "Não deixe seu comprador sem respostas durante a execução da obra. Compartilhe atualizações, informações e evidências do empreendimento em uma experiência digital de acompanhamento que aproxima sua construtora de quem confiou nela.",
    },
] as const;

export function CompromissoMetodologiaSection() {
    return (
        <section
            id="compromisso"
            className="border-t border-[var(--lp-border-soft)] bg-[var(--lp-bg-secondary)] py-20 transition-colors duration-200 lg:py-24"
        >
            <div className="mx-auto w-full max-w-[1600px] px-4 sm:px-6 lg:px-10 xl:px-12">
                <div className="mb-12 text-center">
                    <div className="flex w-full items-center gap-4 sm:gap-8">
                        <span
                            aria-hidden="true"
                            className="h-px flex-1 bg-gradient-to-r from-transparent via-[var(--lp-border)] to-[var(--lp-gold)]/75"
                        />

                        <h2 className="font-[var(--font-luxury-display)] text-xl font-semibold tracking-[-0.02em] text-[var(--lp-text-primary)] sm:shrink-0 sm:text-3xl lg:text-[34px]">
                            Agregue <span className="text-[var(--lp-gold)]">valor</span> à sua{" "}
                            operação
                        </h2>

                        <span
                            aria-hidden="true"
                            className="h-px flex-1 bg-gradient-to-l from-transparent via-[var(--lp-border)] to-[var(--lp-gold)]/75"
                        />
                    </div>
                </div>

                {/* Confiança e Transparência (sem depoimentos fictícios) */}
                <div className="grid grid-cols-1 gap-6 md:grid-cols-3 lg:gap-7">
                    {COMPROMISSOS_CONFIANCA.map((item) => (
                        <article
                            key={item.titulo}
                            className="rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-7 shadow-[var(--lp-card-shadow)] transition-colors hover:border-[var(--lp-gold-border)] sm:p-8"
                        >
                            <span className="text-xs font-medium text-[var(--lp-gold-text)]">
                                {item.etiqueta}
                            </span>
                            <h3 className="mt-2 font-[var(--font-luxury-display)] text-lg font-semibold text-[var(--lp-text-primary)]">
                                {item.titulo}
                            </h3>
                            <p className="mt-2.5 text-sm leading-[1.68] text-[var(--lp-text-muted)]">
                                {item.descricao}
                            </p>
                        </article>
                    ))}
                </div>
            </div>
        </section>
    );
}

export default CompromissoMetodologiaSection;
