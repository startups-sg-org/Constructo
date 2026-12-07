import { useEffect, useRef, useState } from "react";

interface SlideVideoObra {
    id: string;
    videoSrc: string;
    posterSrc: string;
    kicker: string;
    titulo: string;
    descricao: string;
}

const SLIDES_VIDEO_OBRAS: readonly SlideVideoObra[] = [
    {
        id: "visao-obra",
        videoSrc: "/videos/obra-aerea.mp4",
        posterSrc: "/images/hero-architecture.jpg",
        kicker: "GESTÃO DE OBRAS",
        titulo: "Acompanhamento completo dos seus empreendimentos",
        descricao:
            "Organize frentes de serviço, etapas e marcos de execução em uma única plataforma.",
    },
    {
        id: "equipe-campo",
        videoSrc: "/videos/obra-equipe.mp4",
        posterSrc: "/images/obra-horizon.jpg",
        kicker: "CANTEIRO E EXECUÇÃO",
        titulo: "Controle preciso das entregas em campo",
        descricao:
            "Registre atividades diárias, medições e evidências fotográficas com rastreabilidade contínua.",
    },
    {
        id: "equipamentos-operacao",
        videoSrc: "/videos/obra-equipamentos.mp4",
        posterSrc: "/images/obra-vertice.jpg",
        kicker: "EQUIPAMENTOS E OPERAÇÃO",
        titulo: "Eficiência operacional do canteiro à diretoria",
        descricao:
            "Centralize contratos, insumos e avanço físico para decisões técnicas mais rápidas.",
    },
    {
        id: "engenharia-projetos",
        videoSrc: "/videos/obra-engenheiros.mp4",
        posterSrc: "/images/obra-atrio.jpg",
        kicker: "ENGENHARIA E TRANSPARÊNCIA",
        titulo: "Engenharia alinhada e clientes confiantes",
        descricao:
            "Compartilhe a evolução real da obra com clareza entre equipes técnicas e compradores.",
    },
];

const INTERVALO_SLIDE_MS = 6000;

/**
 * Painel esquerdo da tela de autenticação com carrossel automático de vídeos
 * temáticos de construção civil, seguindo a identidade visual Constructo.
 */
export default function AuthVideoShowcase() {
    const [indiceAtivo, setIndiceAtivo] = useState(0);
    const [pausado, setPausado] = useState(false);
    const videoRefs = useRef<Array<HTMLVideoElement | null>>([]);

    useEffect(() => {
        if (pausado) return;

        const prefereMovimentoReduzido =
            typeof window !== "undefined" &&
            typeof window.matchMedia === "function" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        if (prefereMovimentoReduzido) return;

        const timer = window.setInterval(() => {
            setIndiceAtivo((atual) => (atual + 1) % SLIDES_VIDEO_OBRAS.length);
        }, INTERVALO_SLIDE_MS);

        return () => window.clearInterval(timer);
    }, [pausado]);

    useEffect(() => {
        videoRefs.current.forEach((videoEl, idx) => {
            if (!videoEl) return;
            if (idx === indiceAtivo) {
                if (typeof videoEl.play === "function") {
                    Promise.resolve(videoEl.play()).catch(() => {
                        // Alguns navegadores ou ambientes de teste bloqueiam play programático
                    });
                }
            } else if (typeof videoEl.pause === "function") {
                videoEl.pause();
            }
        });
    }, [indiceAtivo]);

    const slideAtual = SLIDES_VIDEO_OBRAS[indiceAtivo];

    return (
        <aside
            aria-label="Destaques da construção civil no Constructo"
            onMouseEnter={() => setPausado(true)}
            onMouseLeave={() => setPausado(false)}
            onFocus={() => setPausado(true)}
            onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setPausado(false);
                }
            }}
            className="flex flex-col p-3 pb-2 sm:p-4 sm:pb-3 lg:h-dvh lg:p-5 lg:pb-4"
        >
            <div className="relative min-h-[260px] flex-1 overflow-hidden rounded-2xl border border-[var(--lp-border)] bg-[#0F1115] shadow-[var(--lp-dropdown-shadow)] sm:min-h-[320px] lg:min-h-0">
                {SLIDES_VIDEO_OBRAS.map((slide, idx) => {
                    const ativo = idx === indiceAtivo;

                    return (
                        <video
                            key={slide.id}
                            ref={(el) => {
                                videoRefs.current[idx] = el;
                            }}
                            src={slide.videoSrc}
                            poster={slide.posterSrc}
                            autoPlay={ativo}
                            muted
                            loop
                            playsInline
                            preload={idx === 0 ? "auto" : "metadata"}
                            aria-hidden={!ativo}
                            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
                                ativo ? "opacity-100" : "pointer-events-none opacity-0"
                            }`}
                        />
                    );
                })}

                {/* Gradiente escuro contínuo para contraste garantido do conteúdo sobre o vídeo */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090B0E]/92 via-[#090B0E]/38 to-[#090B0E]/20"
                />

                {/* Conteúdo inferior sobreposto */}
                <div className="relative z-10 flex h-full flex-col justify-end p-6 sm:p-8 lg:p-10">
                    <div className="max-w-lg">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D8B673] sm:text-xs">
                            {slideAtual.kicker}
                        </p>
                        <h2 className="mt-2 font-[var(--font-luxury-display)] text-xl font-bold leading-[1.18] tracking-[-0.02em] text-white sm:text-2xl lg:text-[28px]">
                            {slideAtual.titulo}
                        </h2>
                        <p className="mt-2.5 text-sm leading-relaxed text-white/85 sm:text-[15px]">
                            {slideAtual.descricao}
                        </p>
                    </div>

                    {/* Indicadores de progresso / seleção de slides */}
                    <div
                        className="mt-6 flex items-center gap-2"
                        role="tablist"
                        aria-label="Selecionar vídeo de destaque"
                    >
                        {SLIDES_VIDEO_OBRAS.map((slide, idx) => {
                            const ativo = idx === indiceAtivo;

                            return (
                                <button
                                    key={slide.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={ativo}
                                    aria-label={`Ver destaque ${idx + 1}: ${slide.titulo}`}
                                    onClick={() => setIndiceAtivo(idx)}
                                    className={`h-1.5 cursor-pointer rounded-full transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D8B673] ${
                                        ativo
                                            ? "w-7 bg-[var(--lp-gold)]"
                                            : "w-1.5 bg-white/45 hover:bg-white/80"
                                    }`}
                                />
                            );
                        })}
                    </div>
                </div>
            </div>

            <p className="mt-2.5 px-1 text-[11px] font-medium tracking-[0.04em] text-[var(--lp-text-subtle)]">
                CONSTRUCTO • Gestão e acompanhamento de obras
            </p>
        </aside>
    );
}
