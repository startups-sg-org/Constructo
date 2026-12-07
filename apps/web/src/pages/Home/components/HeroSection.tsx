function IconeCasaDourada({ className = "h-3.5 w-3.5" }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
            className={className}
        >
            <path d="M11.47 3.84a.75.75 0 0 1 1.06 0l8.69 8.69a.75.75 0 1 0 1.06-1.06l-8.689-8.69a2.25 2.25 0 0 0-3.182 0l-8.69 8.69a.75.75 0 0 0 1.061 1.06l8.69-8.69Z" />
            <path d="m12 5.432 8.159 8.159c.03.03.06.058.091.086v6.198c0 1.035-.84 1.875-1.875 1.875H15a.75.75 0 0 1-.75-.75v-4.5a.75.75 0 0 0-.75-.75h-3a.75.75 0 0 0-.75.75V21a.75.75 0 0 1-.75.75H5.625a1.875 1.875 0 0 1-1.875-1.875v-6.198a2.29 2.29 0 0 0 .091-.086L12 5.43Z" />
        </svg>
    );
}

export function HeroSection() {
    return (
        <section
            id="inicio"
            className="relative overflow-hidden bg-[var(--lp-bg-primary)] pt-[72px] transition-colors duration-200 lg:flex lg:min-h-[680px] lg:items-center xl:min-h-[720px]"
        >
            {/* Desktop (lg+): imagem arquitetônica em tela cheia na direita, preservando brilho e contraste */}
            <div
                aria-hidden="true"
                className="pointer-events-none hidden lg:absolute lg:inset-0 lg:block"
            >
                <img
                    src="/images/hero-architecture.jpg"
                    alt="Arquitetura contemporânea noturna de edifício gerido pelo Constructo"
                    className="hero-architecture-photo h-full w-full object-cover object-[82%_center]"
                />

                {/* Gradiente adaptado ao tema apenas na região esquerda de leitura e transição suave */}
                <div className="hero-scrim-left absolute inset-0" />
                <div className="hero-scrim-bottom absolute inset-x-0 bottom-0 h-16" />
            </div>

            {/* Linha arquitetônica dourada na transição entre texto e edifício */}
            <svg
                aria-hidden="true"
                viewBox="0 0 240 720"
                fill="none"
                preserveAspectRatio="none"
                className="pointer-events-none hidden lg:absolute lg:inset-y-0 lg:left-[38%] lg:z-[2] lg:block lg:h-full lg:w-52 xl:left-[40%]"
            >
                <defs>
                    <linearGradient id="hero-seam-gold" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--lp-gold)" stopOpacity="0" />
                        <stop offset="18%" stopColor="var(--lp-gold)" stopOpacity="0.65" />
                        <stop offset="82%" stopColor="var(--lp-gold)" stopOpacity="0.45" />
                        <stop offset="100%" stopColor="var(--lp-gold)" stopOpacity="0" />
                    </linearGradient>
                </defs>
                <path
                    d="M210 0 L52 304 Q32 346 56 388 L175 720"
                    stroke="url(#hero-seam-gold)"
                    strokeWidth="1.25"
                />
            </svg>

            <div className="relative z-10 mx-auto w-full max-w-[1600px] px-4 sm:px-6 lg:px-10 xl:px-12">
                <div className="grid grid-cols-1 items-center gap-8 pt-10 pb-8 sm:pt-12 sm:pb-10 md:min-h-[560px] md:grid-cols-[minmax(0,48fr)_minmax(0,52fr)] md:gap-6 md:py-0 lg:block">
                    {/* Lado esquerdo (~45%): conteúdo editorial verticalmente centralizado */}
                    <div className="min-w-0 md:py-12 lg:w-[46%] lg:py-16 xl:w-[45%]">
                        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--lp-gold-border)] bg-[var(--lp-surface-muted)]/90 px-4 py-1.5 text-xs font-medium tracking-[0.02em] text-[var(--lp-gold-text)]">
                            <IconeCasaDourada className="h-3.5 w-3.5 shrink-0 text-[var(--lp-gold)]" />
                            <span>Construção inteligente</span>
                        </div>

                        <h1 className="mt-5 max-w-[560px] font-[var(--font-luxury-display)] text-[clamp(2rem,3.4vw,3.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--lp-text-primary)]">
                            Sua obra merece mais controle.{" "}
                            <span className="text-[var(--lp-gold)]">
                                Seu cliente merece mais transparência.
                            </span>
                        </h1>

                        <p className="mt-5 max-w-[500px] text-[15px] leading-[1.68] text-[var(--lp-text-body)] sm:text-base">
                            Conecte gestão, execução e acompanhamento em uma única plataforma.
                            Organize empreendimentos, contratos, medições e evidências, enquanto
                            aproxima seus compradores da evolução de cada obra.
                        </p>

                        <div className="mt-7">
                            <a
                                href="#diferenciais"
                                className="inline-flex min-h-[50px] items-center justify-center gap-2.5 rounded-xl bg-[var(--lp-gold)] px-7 py-3.5 text-sm font-semibold text-[var(--lp-btn-gold-text)] transition-colors duration-200 hover:bg-[var(--lp-gold-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)]"
                            >
                                <span>Descubra como funciona</span>
                                <span aria-hidden="true" className="text-base leading-none">
                                    →
                                </span>
                            </a>
                        </div>

                        <p className="mt-5 text-xs font-medium text-[var(--lp-text-muted)] sm:text-sm">
                            Mais organização para quem constrói. Mais confiança para quem compra.
                        </p>
                    </div>

                    {/* Mobile e Tablet (< lg): bloco visual dedicado sem sobreposição */}
                    <div className="relative h-[300px] w-full overflow-hidden sm:h-[360px] md:h-full md:min-h-[560px] lg:hidden">
                        <img
                            src="/images/hero-architecture.jpg"
                            alt="Arquitetura contemporânea noturna de edifício gerido pelo Constructo"
                            className="hero-architecture-photo h-full w-full object-cover object-[76%_center]"
                        />
                        <div
                            aria-hidden="true"
                            className="hero-scrim-left pointer-events-none absolute inset-y-0 left-0 hidden w-[38%] md:block"
                        />
                        <div
                            aria-hidden="true"
                            className="hero-scrim-top pointer-events-none absolute inset-x-0 top-0 h-14"
                        />
                        <div
                            aria-hidden="true"
                            className="hero-scrim-bottom pointer-events-none absolute inset-x-0 bottom-0 h-16"
                        />
                    </div>
                </div>
            </div>
        </section>
    );
}

export default HeroSection;
