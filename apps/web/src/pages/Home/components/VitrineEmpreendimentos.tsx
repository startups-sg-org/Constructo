import {
    type FocusEvent,
    type FormEvent,
    type KeyboardEvent,
    type MouseEvent as ReactMouseEvent,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import type {
    EmpreendimentoVitrine,
    FiltrosVitrinePublica,
} from "../../../features/vitrine/vitrine.service";
import { FiltroDropdown } from "./FiltroDropdown";
import {
    IconeBuscaDourado,
    IconeCamadasDourado,
    IconeEscudoCheckDourado,
    IconePinDourado,
    IconePredioDourado,
} from "./LuxuryIcons";
import {
    clampPercentual,
    formatarBadgeStatusObra,
    resolverImagemCapaObra,
} from "./vitrineFormatters";

interface VitrineEmpreendimentosProps {
    obras: EmpreendimentoVitrine[];
    carregando: boolean;
    erro: string | null;
    temFiltrosAtivos: boolean;
    filtros: FiltrosVitrinePublica;
    cidadesDisponiveis: string[];
    construtorasDisponiveis: string[];
    onAtualizarFiltro: (patch: Partial<FiltrosVitrinePublica>) => void;
    onBuscar: (event: FormEvent) => void;
    onLimparFiltros: () => void;
    onSelecionarObra: (obra: EmpreendimentoVitrine) => void;
}

const INTERVALO_AUTOPLAY_MS = 2500;
const DURACAO_TRANSICAO_SEAM_MS = 520;

const OPCOES_ESTAGIO = [
    { valor: "PLANEJADO", rotulo: "Em Planejamento" },
    { valor: "EM_ANDAMENTO", rotulo: "Em Execução" },
    { valor: "CONCLUIDO", rotulo: "Concluído" },
];

function ChevronEsquerda() {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            className="h-4 w-4 shrink-0"
        >
            <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}

function ChevronDireita() {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            className="h-4 w-4 shrink-0"
        >
            <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}

export function VitrineEmpreendimentos({
    obras,
    carregando,
    erro,
    temFiltrosAtivos,
    filtros,
    cidadesDisponiveis,
    construtorasDisponiveis,
    onAtualizarFiltro,
    onBuscar,
    onLimparFiltros,
    onSelecionarObra,
}: VitrineEmpreendimentosProps) {
    const trilhoRef = useRef<HTMLDivElement | null>(null);
    const arrastandoMouseRef = useRef(false);
    const moveuDuranteArrasteRef = useRef(false);
    const inicioArrasteXRef = useRef(0);
    const scrollInicialRef = useRef(0);
    const scrollProgramaticoAteRef = useRef(0);
    const seamTimerRef = useRef<number | null>(null);
    const indiceAtivoRef = useRef(0);
    const slotDomRef = useRef(0);

    const [estaArrastando, setEstaArrastando] = useState(false);
    const [pausadoPorHover, setPausadoPorHover] = useState(false);
    const [pausadoPorFoco, setPausadoPorFoco] = useState(false);
    const [indiceAtivo, setIndiceAtivo] = useState(0);

    const totalObras = obras.length;
    const usarLoopInfinito = totalObras > 1;
    const indiceSeguro = totalObras > 0 ? Math.min(indiceAtivo, totalObras - 1) : 0;

    // Duplica o conjunto para permitir rolagem contínua para frente sem efeito de "voltar" ao fim
    const itensRenderizados = useMemo(
        () =>
            usarLoopInfinito
                ? [
                      ...obras.map((obra, idx) => ({
                          obra,
                          indiceReal: idx,
                          isClone: false,
                          chave: `ciclo-0-${obra.id}`,
                      })),
                      ...obras.map((obra, idx) => ({
                          obra,
                          indiceReal: idx,
                          isClone: true,
                          chave: `ciclo-1-${obra.id}`,
                      })),
                  ]
                : obras.map((obra, idx) => ({
                      obra,
                      indiceReal: idx,
                      isClone: false,
                      chave: `unico-${obra.id}`,
                  })),
        [obras, usarLoopInfinito],
    );

    useEffect(() => {
        indiceAtivoRef.current = indiceSeguro;
    }, [indiceSeguro]);

    const obterMetricasCiclo = useCallback(
        (trilho: HTMLDivElement) => {
            const primeiro = trilho.children[0] as HTMLElement | undefined;
            const segundo = trilho.children[1] as HTMLElement | undefined;
            const passo =
                primeiro && segundo
                    ? Math.max(1, segundo.offsetLeft - primeiro.offsetLeft)
                    : primeiro && primeiro.offsetWidth > 0
                      ? primeiro.offsetWidth + 24
                      : 0;

            const inicioSegundoCiclo = usarLoopInfinito
                ? (trilho.children[totalObras] as HTMLElement | undefined)
                : undefined;

            const larguraCiclo =
                inicioSegundoCiclo && primeiro
                    ? Math.max(0, inicioSegundoCiclo.offsetLeft - primeiro.offsetLeft)
                    : passo * totalObras;

            return { passo, larguraCiclo };
        },
        [totalObras, usarLoopInfinito],
    );

    const limparTimerSeam = useCallback(() => {
        if (seamTimerRef.current !== null) {
            window.clearTimeout(seamTimerRef.current);
            seamTimerRef.current = null;
        }
    }, []);

    useEffect(() => () => limparTimerSeam(), [limparTimerSeam]);

    const normalizarSeamSeNecessario = useCallback(
        (trilho: HTMLDivElement) => {
            if (!usarLoopInfinito) return;
            const { larguraCiclo } = obterMetricasCiclo(trilho);
            if (larguraCiclo <= 0) return;

            if (trilho.scrollLeft >= larguraCiclo - 2) {
                trilho.scrollLeft = Math.max(0, trilho.scrollLeft - larguraCiclo);
                if (slotDomRef.current >= totalObras) {
                    slotDomRef.current = slotDomRef.current % totalObras;
                }
            }
        },
        [obterMetricasCiclo, totalObras, usarLoopInfinito],
    );

    const sincronizarPorScroll = useCallback(() => {
        const trilho = trilhoRef.current;
        if (!trilho || totalObras === 0) return;

        const { passo, larguraCiclo } = obterMetricasCiclo(trilho);
        const maxScroll = Math.max(0, trilho.scrollWidth - trilho.clientWidth);

        if (maxScroll <= 4 || passo <= 0) {
            return;
        }

        const emTransicaoProgramatica = Date.now() < scrollProgramaticoAteRef.current;

        // Se o usuário rolou manualmente além do fim do primeiro ciclo, retorna à faixa equivalente sem salto visual
        if (
            usarLoopInfinito &&
            larguraCiclo > 0 &&
            !emTransicaoProgramatica &&
            !arrastandoMouseRef.current &&
            trilho.scrollLeft >= larguraCiclo - 2
        ) {
            trilho.scrollLeft = Math.max(0, trilho.scrollLeft - larguraCiclo);
        }

        const scrollAtual = trilho.scrollLeft;

        if (emTransicaoProgramatica) {
            return;
        }

        const idxSlot = Math.round(scrollAtual / passo);
        const idxReal = ((idxSlot % totalObras) + totalObras) % totalObras;
        slotDomRef.current = idxReal;
        indiceAtivoRef.current = idxReal;
        setIndiceAtivo(idxReal);
    }, [obterMetricasCiclo, totalObras, usarLoopInfinito]);

    useEffect(() => {
        const frameId = window.requestAnimationFrame(() => {
            sincronizarPorScroll();
        });

        const trilho = trilhoRef.current;
        if (!trilho) {
            return () => window.cancelAnimationFrame(frameId);
        }

        const onResize = () => {
            scrollProgramaticoAteRef.current = 0;
            sincronizarPorScroll();
        };
        window.addEventListener("resize", onResize);

        let observer: ResizeObserver | null = null;
        if (typeof ResizeObserver !== "undefined") {
            observer = new ResizeObserver(() => sincronizarPorScroll());
            observer.observe(trilho);
        }

        return () => {
            window.cancelAnimationFrame(frameId);
            window.removeEventListener("resize", onResize);
            observer?.disconnect();
        };
    }, [sincronizarPorScroll, totalObras]);

    const rolarSuaveParaSlot = useCallback(
        (slotDomDestino: number) => {
            if (totalObras === 0) return;

            const indiceReal =
                ((slotDomDestino % totalObras) + totalObras) % totalObras;
            slotDomRef.current = slotDomDestino;
            indiceAtivoRef.current = indiceReal;
            setIndiceAtivo(indiceReal);

            const trilho = trilhoRef.current;
            if (!trilho) return;

            const { passo, larguraCiclo } = obterMetricasCiclo(trilho);
            const alvo = trilho.children[slotDomDestino] as HTMLElement | undefined;
            const primeiro = trilho.children[0] as HTMLElement | undefined;

            const destinoLeft =
                alvo &&
                primeiro &&
                (slotDomDestino === 0 || alvo.offsetLeft > primeiro.offsetLeft)
                    ? Math.max(0, alvo.offsetLeft - primeiro.offsetLeft)
                    : passo > 0
                      ? slotDomDestino * passo
                      : slotDomDestino * 360;

            scrollProgramaticoAteRef.current = Date.now() + DURACAO_TRANSICAO_SEAM_MS;
            limparTimerSeam();

            if (typeof trilho.scrollTo === "function") {
                trilho.scrollTo({ left: destinoLeft, behavior: "smooth" });
            } else {
                trilho.scrollLeft = destinoLeft;
            }

            // Ao concluir o deslize para o segundo ciclo, realinha silenciosamente para o primeiro ciclo (0ms, idêntico visualmente)
            if (usarLoopInfinito && larguraCiclo > 0 && slotDomDestino >= totalObras) {
                seamTimerRef.current = window.setTimeout(() => {
                    if (!trilhoRef.current) return;
                    normalizarSeamSeNecessario(trilhoRef.current);
                    scrollProgramaticoAteRef.current = 0;
                }, DURACAO_TRANSICAO_SEAM_MS);
            }
        },
        [
            limparTimerSeam,
            normalizarSeamSeNecessario,
            obterMetricasCiclo,
            totalObras,
            usarLoopInfinito,
        ],
    );

    const irParaIndice = useCallback(
        (indiceDestino: number) => {
            if (totalObras === 0) return;
            const trilho = trilhoRef.current;
            if (trilho) {
                normalizarSeamSeNecessario(trilho);
            }
            const indiceNormalizado =
                ((indiceDestino % totalObras) + totalObras) % totalObras;
            rolarSuaveParaSlot(indiceNormalizado);
        },
        [normalizarSeamSeNecessario, rolarSuaveParaSlot, totalObras],
    );

    const avancar = useCallback(() => {
        if (totalObras <= 1) return;

        const trilho = trilhoRef.current;
        if (trilho) {
            const { larguraCiclo } = obterMetricasCiclo(trilho);
            if (larguraCiclo > 0 && trilho.scrollLeft >= larguraCiclo - 2) {
                normalizarSeamSeNecessario(trilho);
            }
        }

        const slotBase = slotDomRef.current % totalObras;
        const proximoSlot = slotBase + 1;
        rolarSuaveParaSlot(proximoSlot);
    }, [normalizarSeamSeNecessario, obterMetricasCiclo, rolarSuaveParaSlot, totalObras]);

    const voltar = useCallback(() => {
        if (totalObras <= 1) return;

        const trilho = trilhoRef.current;
        const slotAtual = slotDomRef.current % totalObras;

        if (slotAtual === 0) {
            if (trilho) {
                const { larguraCiclo } = obterMetricasCiclo(trilho);
                if (larguraCiclo > 0) {
                    trilho.scrollLeft = larguraCiclo;
                }
            }
            rolarSuaveParaSlot(totalObras - 1);
            return;
        }

        rolarSuaveParaSlot(slotAtual - 1);
    }, [obterMetricasCiclo, rolarSuaveParaSlot, totalObras]);

    const autoplayAtivo =
        !carregando &&
        !erro &&
        totalObras > 1 &&
        !pausadoPorHover &&
        !pausadoPorFoco &&
        !estaArrastando;

    useEffect(() => {
        if (!autoplayAtivo) return;

        const timerId = window.setInterval(() => {
            avancar();
        }, INTERVALO_AUTOPLAY_MS);

        return () => window.clearInterval(timerId);
    }, [autoplayAtivo, avancar]);

    function handleMouseDown(e: ReactMouseEvent<HTMLDivElement>) {
        if (e.button !== 0) return;
        const trilho = trilhoRef.current;
        if (!trilho) return;

        limparTimerSeam();
        scrollProgramaticoAteRef.current = 0;
        arrastandoMouseRef.current = true;
        moveuDuranteArrasteRef.current = false;
        inicioArrasteXRef.current = e.clientX;
        scrollInicialRef.current = trilho.scrollLeft;

        const handleMouseMove = (ev: MouseEvent) => {
            if (!arrastandoMouseRef.current || !trilhoRef.current) return;
            const deltaX = ev.clientX - inicioArrasteXRef.current;
            if (Math.abs(deltaX) > 6) {
                if (!moveuDuranteArrasteRef.current) {
                    moveuDuranteArrasteRef.current = true;
                    setEstaArrastando(true);
                }

                const { larguraCiclo } = obterMetricasCiclo(trilhoRef.current);
                let proximoScroll = scrollInicialRef.current - deltaX;

                if (usarLoopInfinito && larguraCiclo > 0) {
                    if (proximoScroll >= larguraCiclo) {
                        proximoScroll -= larguraCiclo;
                        scrollInicialRef.current -= larguraCiclo;
                    } else if (proximoScroll < 0) {
                        proximoScroll += larguraCiclo;
                        scrollInicialRef.current += larguraCiclo;
                    }
                }

                trilhoRef.current.scrollLeft = proximoScroll;
            }
        };

        const handleMouseUp = () => {
            arrastandoMouseRef.current = false;
            setEstaArrastando(false);
            window.removeEventListener("mousemove", handleMouseMove);
            window.removeEventListener("mouseup", handleMouseUp);
            if (trilhoRef.current) {
                sincronizarPorScroll();
            }
            if (moveuDuranteArrasteRef.current) {
                window.setTimeout(() => {
                    moveuDuranteArrasteRef.current = false;
                }, 0);
            }
        };

        window.addEventListener("mousemove", handleMouseMove);
        window.addEventListener("mouseup", handleMouseUp);
    }

    function handleKeyDown(e: KeyboardEvent<HTMLElement>) {
        if (e.key === "ArrowRight") {
            e.preventDefault();
            avancar();
        } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            voltar();
        } else if (e.key === "Home" && totalObras > 0) {
            e.preventDefault();
            irParaIndice(0);
        } else if (e.key === "End" && totalObras > 0) {
            e.preventDefault();
            irParaIndice(totalObras - 1);
        }
    }

    function handleBlurSection(e: FocusEvent<HTMLElement>) {
        const proximoFoco = e.relatedTarget as Node | null;
        if (!proximoFoco || !e.currentTarget.contains(proximoFoco)) {
            setPausadoPorFoco(false);
        }
    }

    return (
        <section
            id="obras"
            className="scroll-mt-20 overflow-x-clip border-t border-[var(--lp-border-soft)] bg-[var(--lp-bg-primary)] py-24 transition-colors duration-200 lg:py-28"
        >
            <div className="mx-auto w-full max-w-[1600px] px-4 sm:px-6 lg:px-10 xl:px-12">
                <div className="mb-14 text-center lg:mb-16">
                    <div className="flex w-full items-center gap-4 sm:gap-8">
                        <span
                            aria-hidden="true"
                            className="h-px flex-1 bg-gradient-to-r from-transparent via-[var(--lp-border)] to-[var(--lp-gold)]/75"
                        />
                        <h2 className="font-[var(--font-luxury-display)] text-xl font-semibold tracking-[-0.02em] text-[var(--lp-text-primary)] sm:shrink-0 sm:text-3xl lg:text-[34px]">
                            Empreendimentos que usam{" "}
                            <span className="text-[var(--lp-gold)]">Constructo</span>
                        </h2>
                        <span
                            aria-hidden="true"
                            className="h-px flex-1 bg-gradient-to-l from-transparent via-[var(--lp-border)] to-[var(--lp-gold)]/75"
                        />
                    </div>
                </div>

                {/* Barra integrada de pesquisa e filtros */}
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        onBuscar(e);
                    }}
                    aria-label="Filtro rápido de empreendimentos"
                    className="relative z-20 mb-16 rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-3 shadow-[var(--lp-card-shadow)] sm:p-4 lg:mb-20"
                >
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-[1.2fr_1.2fr_1fr_auto] lg:items-stretch">
                        <FiltroDropdown
                            id="filtro-localizacao"
                            rotulo="Localização"
                            placeholder="Cidade ou região"
                            valor={filtros.cidade ?? ""}
                            opcoes={cidadesDisponiveis.map((cidade) => ({
                                valor: cidade,
                                rotulo: cidade,
                            }))}
                            icone={<IconePinDourado className="h-4 w-4" />}
                            onChange={(novoValor) =>
                                onAtualizarFiltro({
                                    cidade: novoValor || undefined,
                                })
                            }
                        />

                        <FiltroDropdown
                            id="filtro-construtora"
                            rotulo="Construtora"
                            placeholder="Todas as construtoras"
                            valor={filtros.construtora ?? ""}
                            opcoes={construtorasDisponiveis.map((nome) => ({
                                valor: nome,
                                rotulo: nome,
                            }))}
                            icone={<IconePredioDourado className="h-4 w-4" />}
                            onChange={(novoValor) =>
                                onAtualizarFiltro({
                                    construtora: novoValor || undefined,
                                })
                            }
                        />

                        <FiltroDropdown
                            id="filtro-estagio"
                            rotulo="Estágio da obra"
                            placeholder="Todos os estágios"
                            valor={filtros.estagio ?? ""}
                            opcoes={OPCOES_ESTAGIO}
                            icone={<IconeCamadasDourado className="h-4 w-4" />}
                            onChange={(novoValor) =>
                                onAtualizarFiltro({
                                    estagio: novoValor || undefined,
                                })
                            }
                        />

                        <button
                            type="submit"
                            className="inline-flex min-h-[58px] cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-[var(--lp-gold)] px-7 text-sm font-semibold text-[var(--lp-btn-gold-text)] transition-colors hover:bg-[var(--lp-gold-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)] md:col-span-2 lg:col-span-1"
                        >
                            <IconeBuscaDourado className="h-4 w-4 shrink-0 text-[var(--lp-btn-gold-text)]" />
                            Buscar obras
                        </button>
                    </div>

                    {temFiltrosAtivos ? (
                        <div className="mt-3 flex justify-end border-t border-[var(--lp-border-soft)] pt-3">
                            <button
                                type="button"
                                onClick={onLimparFiltros}
                                className="cursor-pointer rounded-lg border border-[var(--lp-gold-border)] bg-[var(--lp-surface-muted)] px-4 py-1.5 text-xs font-medium text-[var(--lp-gold-text)] transition-colors hover:border-[var(--lp-gold)] hover:bg-[var(--lp-gold-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)]"
                            >
                                Limpar filtros
                            </button>
                        </div>
                    ) : null}
                </form>

                {carregando ? (
                    <div
                        className="flex flex-nowrap gap-5 overflow-hidden lg:gap-6"
                        aria-label="Carregando empreendimentos"
                    >
                        {[1, 2, 3, 4].map((item) => (
                            <div
                                key={item}
                                className="w-[86%] shrink-0 overflow-hidden rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] shadow-[var(--lp-card-shadow)] sm:w-[calc((100%-20px)/1.8)] md:w-[calc((100%-24px)/2.25)] lg:w-[calc((100%-48px)/3.18)] xl:w-[calc((100%-72px)/3.28)]"
                            >
                                <div className="aspect-[16/10] animate-pulse bg-[var(--lp-surface-muted)]" />
                                <div className="space-y-4 p-6">
                                    <div className="h-3.5 w-1/2 animate-pulse rounded bg-[var(--lp-border)]" />
                                    <div className="h-5 w-3/4 animate-pulse rounded bg-[var(--lp-border)]" />
                                    <div className="h-2 w-full animate-pulse rounded bg-[var(--lp-border)]" />
                                    <div className="grid grid-cols-3 gap-3 border-t border-[var(--lp-border)] pt-4">
                                        <div className="h-8 animate-pulse rounded bg-[var(--lp-surface-muted)]" />
                                        <div className="h-8 animate-pulse rounded bg-[var(--lp-surface-muted)]" />
                                        <div className="h-8 animate-pulse rounded bg-[var(--lp-surface-muted)]" />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : erro ? (
                    <div
                        role="alert"
                        className="rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] px-6 py-12 text-center shadow-[var(--lp-card-shadow)]"
                    >
                        <p className="text-base font-medium text-[var(--lp-text-primary)]">{erro}</p>
                        <p className="mt-2 text-sm text-[var(--lp-text-muted)]">
                            Verifique a conexão ou tente novamente em instantes.
                        </p>
                    </div>
                ) : totalObras === 0 ? (
                    <div className="rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] px-6 py-14 text-center shadow-[var(--lp-card-shadow)]">
                        <p className="font-[var(--font-luxury-display)] text-lg font-semibold text-[var(--lp-text-primary)]">
                            Nenhum empreendimento encontrado para os filtros selecionados
                        </p>
                        <p className="mx-auto mt-2 max-w-md text-sm text-[var(--lp-text-muted)]">
                            Ajuste a localização, a construtora ou o estágio da obra para
                            visualizar outros empreendimentos publicados.
                        </p>
                        {temFiltrosAtivos ? (
                            <button
                                type="button"
                                onClick={onLimparFiltros}
                                className="mt-6 cursor-pointer rounded-lg bg-[var(--lp-gold)] px-5 py-2.5 text-sm font-semibold text-[var(--lp-btn-gold-text)] transition-colors hover:bg-[var(--lp-gold-hover)]"
                            >
                                Ver todos os empreendimentos
                            </button>
                        ) : null}
                    </div>
                ) : (
                    <div
                        role="region"
                        aria-roledescription="carrossel"
                        aria-label="Carrossel de empreendimentos"
                        tabIndex={0}
                        onMouseEnter={() => setPausadoPorHover(true)}
                        onMouseLeave={() => setPausadoPorHover(false)}
                        onFocus={() => setPausadoPorFoco(true)}
                        onBlur={handleBlurSection}
                        onKeyDown={handleKeyDown}
                        className="group/carrossel relative focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--lp-gold)]"
                    >
                        <div className="relative">
                            {totalObras > 1 ? (
                                <>
                                    <button
                                        type="button"
                                        onClick={voltar}
                                        aria-label="Empreendimentos anteriores"
                                        className="absolute -left-2 top-1/2 z-10 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[var(--lp-border)] bg-[var(--lp-surface)] text-[var(--lp-text-primary)] shadow-[var(--lp-dropdown-shadow)] transition-all duration-200 hover:border-[var(--lp-gold)] hover:text-[var(--lp-gold-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)] sm:-left-4 lg:-left-5 lg:h-11 lg:w-11"
                                    >
                                        <ChevronEsquerda />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={avancar}
                                        aria-label="Próximos empreendimentos"
                                        className="absolute -right-2 top-1/2 z-10 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[var(--lp-border)] bg-[var(--lp-surface)] text-[var(--lp-text-primary)] shadow-[var(--lp-dropdown-shadow)] transition-all duration-200 hover:border-[var(--lp-gold)] hover:text-[var(--lp-gold-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)] sm:-right-4 lg:-right-5 lg:h-11 lg:w-11"
                                    >
                                        <ChevronDireita />
                                    </button>
                                </>
                            ) : null}

                            {/* Trilho horizontal contínuo com loop infinito sem retorno visual */}
                        <div
                            ref={trilhoRef}
                            onScroll={sincronizarPorScroll}
                            onTouchStart={() => {
                                limparTimerSeam();
                                scrollProgramaticoAteRef.current = 0;
                            }}
                            onWheel={() => {
                                limparTimerSeam();
                                scrollProgramaticoAteRef.current = 0;
                            }}
                            onMouseDown={handleMouseDown}
                            onClickCapture={(e) => {
                                if (moveuDuranteArrasteRef.current) {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    moveuDuranteArrasteRef.current = false;
                                }
                            }}
                            className={`flex flex-nowrap items-stretch gap-5 overflow-x-auto pb-2 select-none touch-pan-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:gap-6 ${
                                estaArrastando
                                    ? "cursor-grabbing"
                                    : "cursor-grab snap-x snap-mandatory"
                            }`}
                        >
                            {itensRenderizados.map(({ obra, isClone, chave }) => {
                                const percentual = clampPercentual(obra.percentual_fisico);
                                const badgeStatus = formatarBadgeStatusObra(obra);

                                return (
                                    <button
                                        key={chave}
                                        type="button"
                                        aria-hidden={isClone ? "true" : undefined}
                                        tabIndex={isClone ? -1 : undefined}
                                        onClick={() => onSelecionarObra(obra)}
                                        className="group flex w-[86%] shrink-0 snap-start cursor-pointer flex-col overflow-hidden rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] text-left shadow-[var(--lp-card-shadow)] transition-colors duration-300 hover:border-[var(--lp-gold-border)] hover:bg-[var(--lp-surface-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)] sm:w-[calc((100%-20px)/1.8)] md:w-[calc((100%-24px)/2.25)] lg:w-[calc((100%-48px)/3.18)] xl:w-[calc((100%-72px)/3.28)]"
                                    >
                                        <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-[var(--lp-border-soft)] bg-[var(--lp-surface-muted)]">
                                            <img
                                                src={resolverImagemCapaObra(obra.capa_url)}
                                                alt={`Fachada de ${obra.nome}`}
                                                loading="lazy"
                                                draggable={false}
                                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                            />
                                            <div
                                                aria-hidden="true"
                                                className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#0F1115]/35 to-transparent"
                                            />

                                            <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
                                                <span className="inline-flex items-center gap-2 rounded-full border border-[#262A34] bg-[#0F1115]/85 px-3 py-1 text-xs font-medium text-[#F5F5F7] backdrop-blur-md">
                                                    <span className="h-1.5 w-1.5 rounded-full bg-[#C5A059]" />
                                                    {badgeStatus}
                                                </span>

                                                {obra.auditoria_em_dia ? (
                                                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C5A059]/35 bg-[#0F1115]/85 px-2.5 py-1 text-xs font-medium text-[#D8B673] backdrop-blur-md">
                                                        <IconeEscudoCheckDourado className="h-3.5 w-3.5 text-[#C5A059]" />
                                                        Auditada
                                                    </span>
                                                ) : null}
                                            </div>
                                        </div>

                                        <div className="flex flex-1 flex-col p-6">
                                            <div className="flex items-center justify-between gap-3 text-xs text-[var(--lp-text-muted)]">
                                                <span className="truncate font-medium text-[var(--lp-text-body)]">
                                                    {obra.construtora_nome}
                                                </span>
                                                {obra.cidade_uf ? (
                                                    <span className="shrink-0 text-[var(--lp-text-muted)]">
                                                        {obra.cidade_uf}
                                                    </span>
                                                ) : null}
                                            </div>

                                            <h3 className="mt-2 font-[var(--font-luxury-display)] text-lg font-semibold leading-snug tracking-[-0.015em] text-[var(--lp-text-primary)] transition-colors group-hover:text-[var(--lp-gold-text)]">
                                                {obra.nome}
                                            </h3>

                                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--lp-text-muted)]">
                                                <span>
                                                    {obra.etapa_atual ||
                                                        obra.tipologia ||
                                                        "Empreendimento gerido"}
                                                </span>
                                                {obra.previsao_entrega ? (
                                                    <span className="font-medium text-[var(--lp-gold-text)]">
                                                        Entrega {obra.previsao_entrega}
                                                    </span>
                                                ) : null}
                                            </div>

                                            <div className="mt-4">
                                                <div className="mb-1.5 flex items-center justify-between text-xs">
                                                    <span className="text-[var(--lp-text-muted)]">
                                                        Avanço físico
                                                    </span>
                                                    <span className="font-medium tabular-nums text-[var(--lp-text-primary)]">
                                                        {percentual}%
                                                    </span>
                                                </div>
                                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--lp-border)]">
                                                    <div
                                                        className="h-full rounded-full bg-[var(--lp-gold)] transition-all duration-500"
                                                        style={{ width: `${percentual}%` }}
                                                    />
                                                </div>
                                            </div>

                                            <div className="mt-auto pt-5">
                                                <dl className="grid grid-cols-3 gap-3 border-t border-[var(--lp-border)] pt-4">
                                                    <div>
                                                        <dt className="text-xs text-[var(--lp-text-muted)]">
                                                            Torres
                                                        </dt>
                                                        <dd className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                                            {obra.total_torres ?? "—"}
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-xs text-[var(--lp-text-muted)]">
                                                            Pavimentos
                                                        </dt>
                                                        <dd className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                                            {obra.total_pavimentos ?? "—"}
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-xs text-[var(--lp-text-muted)]">
                                                            Unidades
                                                        </dt>
                                                        <dd className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                                            {obra.total_unidades ?? "—"}
                                                        </dd>
                                                    </div>
                                                </dl>

                                                <div className="mt-4 flex items-center justify-between border-t border-[var(--lp-border-soft)] pt-3.5 text-xs font-medium text-[var(--lp-gold-text)]">
                                                    <span>Ver ficha técnica</span>
                                                    <span
                                                        aria-hidden="true"
                                                        className="transition-transform duration-200 group-hover:translate-x-1"
                                                    >
                                                        →
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </button>
                                );
                            })}
                            </div>
                        </div>

                        {/* Indicadores centralizados abaixo do carrossel */}
                        {totalObras > 1 ? (
                            <div
                                className="mt-6 flex flex-wrap items-center justify-center gap-2 pt-2"
                                aria-label="Posição no carrossel"
                            >
                                {obras.map((obra, index) => (
                                    <button
                                        key={obra.id}
                                        type="button"
                                        onClick={() => irParaIndice(index)}
                                        aria-label={`Ir para ${obra.nome}`}
                                        aria-current={
                                            index === indiceSeguro ? "true" : undefined
                                        }
                                        className={`h-1.5 cursor-pointer rounded-full transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)] ${
                                            index === indiceSeguro
                                                ? "w-6 bg-[var(--lp-gold)]"
                                                : "w-1.5 bg-[var(--lp-border)] hover:bg-[var(--lp-text-muted)]"
                                        }`}
                                    />
                                ))}
                            </div>
                        ) : null}
                    </div>
                )}
            </div>
        </section>
    );
}

export default VitrineEmpreendimentos;
