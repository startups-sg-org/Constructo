import {
    IconeAvancoDourado,
    IconeDreDourado,
    IconePredioDourado,
    IconeVitrineDourado,
} from "./LuxuryIcons";

type Pilar = {
    codigo: string;
    id?: string;
    categoria: string;
    titulo: string;
    descricao: string;
    beneficios: string[];
    destaque: boolean;
    Icone: React.ComponentType<{ className?: string }>;
};

const PILARES: Pilar[] = [
    {
        codigo: "01",
        categoria: "Gestão de Empreendimentos",
        titulo: "Chega de apagar incêndios. Assuma o controle de cada obra.",
        descricao:
            "Pare de perder tempo procurando informações e tentando descobrir o que está acontecendo em cada empreendimento. Centralize sua operação, organize cada etapa da execução e acompanhe o avanço de todas as obras em um só lugar. Tenha clareza sobre o que está acontecendo, identifique atrasos e tome decisões antes que pequenos problemas se transformem em grandes prejuízos.",
        beneficios: [],
        destaque: false,
        Icone: IconePredioDourado,
    },
    {
        codigo: "02",
        categoria: "Engenharia & Financeiro",
        titulo: "Chega de perder o controle sobre contratos e medições.",
        descricao:
            "Informações contratuais espalhadas e medições difíceis de acompanhar comprometem a gestão da obra. Centralize contratos, itens contratuais e boletins de medição em um só ambiente, conectando os registros à execução do empreendimento. Saiba o que foi contratado, o que foi medido e tenha mais clareza para acompanhar cada compromisso.",
        beneficios: [],
        destaque: false,
        Icone: IconeDreDourado,
    },
    {
        codigo: "03",
        categoria: "Trilha Documental",
        titulo: "Chega de informações perdidas. Tenha evidências de cada etapa.",
        descricao:
            "Decisões sem registro, documentos dispersos e pendências sem acompanhamento abrem espaço para dúvidas e retrabalho. Organize protocolos, evidências e registros vinculados aos marcos da execução. Saiba o que foi documentado, acompanhe o status das pendências e tenha o histórico necessário para dar mais rastreabilidade à operação.",
        beneficios: [],
        destaque: false,
        Icone: IconeAvancoDourado,
    },
    {
        codigo: "04",
        id: "meu-ape",
        categoria: "Meu Apê | Experiência do Comprador",
        titulo: "Não deixe seu cliente no escuro. Transforme informação em confiança.",
        descricao:
            "A falta de informação gera ansiedade, dúvidas e dezenas de cobranças à sua equipe. Com o Meu Apê, aproxime seus compradores da evolução do imóvel por meio de uma experiência digital de acompanhamento. Compartilhe progresso, cronograma e evidências da obra e mostre que sua construtora tem transparência em cada etapa.",
        beneficios: [],
        destaque: false,
        Icone: IconeVitrineDourado,
    },
];

export function DiferenciaisSection() {
    return (
        <section
            id="diferenciais"
            className="border-t border-[var(--lp-border-soft)] bg-[var(--lp-bg-primary)] py-20 transition-colors duration-200 lg:py-24"
        >
            <div className="mx-auto w-full max-w-[1600px] px-4 sm:px-6 lg:px-10 xl:px-12">
                <div className="mb-12 text-center">
                    <div className="flex w-full items-center gap-4 sm:gap-8">
                        <span
                            aria-hidden="true"
                            className="h-px flex-1 bg-gradient-to-r from-transparent via-[var(--lp-border)] to-[var(--lp-gold)]/75"
                        />

                        <h2 className="font-[var(--font-luxury-display)] text-xl font-semibold tracking-[-0.02em] text-[var(--lp-text-primary)] sm:shrink-0 sm:text-3xl lg:text-[34px]">
                            <span className="text-[var(--lp-gold)]">Governança</span> do canteiro à
                            diretoria
                        </h2>

                        <span
                            aria-hidden="true"
                            className="h-px flex-1 bg-gradient-to-l from-transparent via-[var(--lp-border)] to-[var(--lp-gold)]/75"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-7">
                    {PILARES.map((pilar, idx) => {
                        const Icone = pilar.Icone;
                        const isUltimoCardImpar =
                            PILARES.length % 2 === 1 && idx === PILARES.length - 1;

                        return (
                            <article
                                key={pilar.codigo}
                                id={pilar.id}
                                className={`scroll-mt-28 flex flex-col justify-between rounded-xl border p-7 shadow-[var(--lp-card-shadow)] transition-colors duration-200 sm:p-8 lg:p-9 ${
                                    isUltimoCardImpar ? "md:col-span-2" : ""
                                } ${
                                    pilar.destaque
                                        ? "border-[var(--lp-gold-border)] bg-[var(--lp-surface-hover)]"
                                        : "border-[var(--lp-border)] bg-[var(--lp-surface)] hover:border-[var(--lp-gold-border)] hover:bg-[var(--lp-surface-hover)]"
                                }`}
                            >
                                <div>
                                    <div className="flex items-center justify-between gap-4 border-b border-[var(--lp-border-soft)] pb-5">
                                        <div className="flex items-center gap-3.5">
                                            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] text-[var(--lp-gold)]">
                                                <Icone className="h-5 w-5" />
                                            </span>

                                            <span className="text-xs font-medium tracking-[0.04em] text-[var(--lp-gold-text)]">
                                                {pilar.categoria}
                                            </span>
                                        </div>

                                        <span className="font-[var(--font-luxury-display)] text-xs font-semibold tracking-[0.14em] text-[var(--lp-text-muted)]">
                                            {pilar.codigo}
                                        </span>
                                    </div>

                                    <h3 className="mt-6 font-[var(--font-luxury-display)] text-xl font-semibold leading-[1.32] tracking-[-0.015em] text-[var(--lp-text-primary)]">
                                        {pilar.titulo}
                                    </h3>

                                    <p className="mt-3.5 max-w-[70ch] text-[15px] leading-[1.72] text-[var(--lp-text-muted)]">
                                        {pilar.descricao}
                                    </p>

                                    {pilar.beneficios.length > 0 && (
                                        <ul
                                            className={`mt-5 gap-2.5 text-sm text-[var(--lp-text-body)] ${
                                                isUltimoCardImpar
                                                    ? "grid grid-cols-1 md:grid-cols-3"
                                                    : "space-y-2"
                                            }`}
                                        >
                                            {pilar.beneficios.map((beneficio) => (
                                                <li
                                                    key={beneficio}
                                                    className="flex items-start gap-2.5"
                                                >
                                                    <span
                                                        aria-hidden="true"
                                                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--lp-gold)]"
                                                    />
                                                    <span>{beneficio}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>

                                {pilar.destaque && (
                                    <div className="mt-6 flex items-center gap-2 border-t border-[var(--lp-border)] pt-4 text-xs font-medium text-[var(--lp-gold-text)]">
                                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--lp-gold)]" />
                                        Acompanhamento dedicado para compradores no web e mobile
                                    </div>
                                )}
                            </article>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}

export default DiferenciaisSection;
