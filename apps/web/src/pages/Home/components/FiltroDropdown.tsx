import {
    type KeyboardEvent,
    type ReactNode,
    useEffect,
    useId,
    useRef,
    useState,
} from "react";

export interface OpcaoFiltroDropdown {
    valor: string;
    rotulo: string;
}

interface FiltroDropdownProps {
    id: string;
    rotulo: string;
    placeholder: string;
    valor: string;
    opcoes: OpcaoFiltroDropdown[];
    icone: ReactNode;
    onChange: (novoValor: string) => void;
}

export function FiltroDropdown({
    id,
    rotulo,
    placeholder,
    valor,
    opcoes,
    icone,
    onChange,
}: FiltroDropdownProps) {
    const [aberto, setAberto] = useState(false);
    const [indiceFocado, setIndiceFocado] = useState(-1);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const botaoRef = useRef<HTMLButtonElement | null>(null);
    const listboxId = useId();
    const labelId = `${id}-label`;

    const todasOpcoes: OpcaoFiltroDropdown[] = [
        { valor: "", rotulo: placeholder },
        ...opcoes,
    ];

    const opcaoSelecionada =
        todasOpcoes.find((op) => op.valor === valor) ?? todasOpcoes[0];

    useEffect(() => {
        if (!aberto) return;

        function tratarCliqueFora(event: MouseEvent) {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target as Node)
            ) {
                setAberto(false);
            }
        }

        document.addEventListener("mousedown", tratarCliqueFora);
        return () => document.removeEventListener("mousedown", tratarCliqueFora);
    }, [aberto]);

    function abrirMenu() {
        const idxAtual = Math.max(
            0,
            todasOpcoes.findIndex((op) => op.valor === valor),
        );
        setIndiceFocado(idxAtual);
        setAberto(true);
    }

    function selecionarOpcao(novoValor: string) {
        onChange(novoValor);
        setAberto(false);
        botaoRef.current?.focus();
    }

    function tratarTeclado(event: KeyboardEvent<HTMLButtonElement>) {
        if (event.key === "Escape") {
            if (aberto) {
                event.preventDefault();
                setAberto(false);
            }
            return;
        }

        if (event.key === "ArrowDown") {
            event.preventDefault();
            if (!aberto) {
                abrirMenu();
                return;
            }
            setIndiceFocado((prev) => (prev + 1) % todasOpcoes.length);
            return;
        }

        if (event.key === "ArrowUp") {
            event.preventDefault();
            if (!aberto) {
                abrirMenu();
                return;
            }
            setIndiceFocado(
                (prev) => (prev - 1 + todasOpcoes.length) % todasOpcoes.length,
            );
            return;
        }

        if (event.key === "Enter" || event.key === " ") {
            if (aberto && indiceFocado >= 0 && indiceFocado < todasOpcoes.length) {
                event.preventDefault();
                selecionarOpcao(todasOpcoes[indiceFocado].valor);
            }
        }
    }

    return (
        <div ref={containerRef} className="relative">
            <button
                ref={botaoRef}
                id={id}
                type="button"
                aria-labelledby={`${labelId} ${id}-valor`}
                aria-haspopup="listbox"
                aria-expanded={aberto}
                aria-controls={listboxId}
                onClick={() => (aberto ? setAberto(false) : abrirMenu())}
                onKeyDown={tratarTeclado}
                className={`group flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)] ${
                    aberto
                        ? "border-[var(--lp-gold)] bg-[var(--lp-surface)] ring-2 ring-[var(--lp-gold)]/15"
                        : "border-[var(--lp-border)] bg-[var(--lp-surface-muted)] hover:border-[var(--lp-gold-border)] hover:bg-[var(--lp-surface)]"
                }`}
            >
                <div className="min-w-0 flex-1">
                    <span
                        id={labelId}
                        className="block text-xs font-medium text-[var(--lp-text-muted)] transition-colors group-hover:text-[var(--lp-text-body)]"
                    >
                        {rotulo}
                    </span>

                    <div className="mt-1.5 flex items-center gap-2.5">
                        <span className="shrink-0 text-[var(--lp-gold)]">{icone}</span>
                        <span
                            id={`${id}-valor`}
                            className={`truncate text-sm font-medium ${
                                valor ? "text-[var(--lp-gold-text)]" : "text-[var(--lp-text-primary)]"
                            }`}
                        >
                            {opcaoSelecionada.rotulo}
                        </span>
                    </div>
                </div>

                <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    fill="none"
                    className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                        aberto
                            ? "rotate-180 text-[var(--lp-gold)]"
                            : "text-[var(--lp-text-muted)] group-hover:text-[var(--lp-gold-text)]"
                    }`}
                >
                    <path
                        d="M4 6l4 4 4-4"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            </button>

            {aberto ? (
                <ul
                    id={listboxId}
                    role="listbox"
                    aria-labelledby={labelId}
                    className="absolute inset-x-0 top-[calc(100%+8px)] z-40 max-h-64 overflow-y-auto rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-1.5 shadow-[var(--lp-dropdown-shadow)]"
                >
                    {todasOpcoes.map((opcao, idx) => {
                        const selecionada = opcao.valor === valor;
                        const focada = idx === indiceFocado;
                        const isOpcaoPadrao = idx === 0 && todasOpcoes.length > 1;

                        return (
                            <li
                                key={opcao.valor || "__todos__"}
                                role="option"
                                aria-selected={selecionada}
                                onMouseEnter={() => setIndiceFocado(idx)}
                                onClick={() => selecionarOpcao(opcao.valor)}
                                className={`flex cursor-pointer items-center justify-between gap-2.5 rounded-lg px-3.5 py-2.5 text-sm transition-colors ${
                                    isOpcaoPadrao
                                        ? "mb-1 border-b border-[var(--lp-border-soft)] pb-2.5"
                                        : ""
                                } ${
                                    selecionada
                                        ? "bg-[var(--lp-gold-soft)] font-medium text-[var(--lp-gold-text)]"
                                        : focada
                                          ? "bg-[var(--lp-gold-soft)] text-[var(--lp-text-primary)]"
                                          : "text-[var(--lp-text-body)] hover:bg-[var(--lp-gold-soft)] hover:text-[var(--lp-text-primary)]"
                                }`}
                            >
                                <span className="truncate">{opcao.rotulo}</span>
                                {selecionada ? (
                                    <span
                                        aria-hidden="true"
                                        className="text-xs font-semibold text-[var(--lp-gold)]"
                                    >
                                        ✓
                                    </span>
                                ) : null}
                            </li>
                        );
                    })}
                </ul>
            ) : null}
        </div>
    );
}
