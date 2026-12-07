import { useEffect, useState } from "react";
import LogoConstructo from "../LogoConstructo/LogoConstructo";

type DocumentoLegal = "privacidade" | "termos";

const CANAIS_SOCIAIS = [
    {
        nome: "LinkedIn",
        href: "#fechamento",
        label: "LinkedIn do Constructo — falar com a equipe",
        icone: (
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                <path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3.5C4.14 3.5 3.25 4.39 3.25 5.5C3.25 6.6 4.14 7.5 5.25 7.5C6.35 7.5 7.25 6.6 7.25 5.5C7.25 4.39 6.35 3.5 5.25 3.5ZM20.44 13.02C20.44 9.88 18.76 8.22 16.16 8.22C14.37 8.22 13.48 9.2 13.02 9.93V8.5H9.65C9.7 9.48 9.65 19.5 9.65 19.5H13.02V13.36C13.02 13.02 13.05 12.69 13.15 12.45C13.42 11.78 14.03 11.09 15.07 11.09C16.41 11.09 17.06 12.11 17.06 13.6V19.5H20.44V13.02Z" />
            </svg>
        ),
    },
    {
        nome: "Instagram",
        href: "#fechamento",
        label: "Instagram do Constructo — falar com a equipe",
        icone: (
            <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-4 w-4"
                aria-hidden="true"
            >
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
            </svg>
        ),
    },
    {
        nome: "YouTube",
        href: "#fechamento",
        label: "YouTube do Constructo — falar com a equipe",
        icone: (
            <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-4 w-4"
                aria-hidden="true"
            >
                <rect x="2.5" y="5" width="19" height="14" rx="4" />
                <path d="M10 9.2L15.5 12L10 14.8V9.2Z" fill="currentColor" stroke="none" />
            </svg>
        ),
    },
    {
        nome: "X",
        href: "#fechamento",
        label: "X do Constructo — falar com a equipe",
        icone: (
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                <path d="M18.244 2.25H21.552L14.325 10.51L22.827 21.75H16.17L10.956 14.933L4.99 21.75H1.68L9.41 12.915L1.254 2.25H8.08L12.793 8.481L18.244 2.25ZM17.083 19.77H18.916L7.084 4.126H5.117L17.083 19.77Z" />
            </svg>
        ),
    },
] as const;

const COLUNAS_FOOTER = [
    {
        titulo: "Plataforma",
        itens: [
            { rotulo: "Início", href: "#inicio" },
            { rotulo: "Empreendimentos", href: "#obras" },
            { rotulo: "Contratos e medições", href: "#diferenciais" },
            { rotulo: "Protocolos e evidências", href: "#diferenciais" },
            { rotulo: "Meu Apê", href: "#meu-ape" },
        ],
    },
    {
        titulo: "Gestão de Obras",
        itens: [
            { rotulo: "Etapas e locais", href: "#diferenciais" },
            { rotulo: "Marcos de execução", href: "#beneficios" },
            { rotulo: "Acompanhamento do progresso", href: "#obras" },
        ],
    },
    {
        titulo: "Relacionamento",
        itens: [
            { rotulo: "Conheça o Constructo", href: "#compromisso" },
            { rotulo: "Solicite uma demonstração", href: "#fechamento" },
            { rotulo: "Fale com nossa equipe", href: "#construtoras" },
        ],
    },
] as const;

const DOCUMENTOS_LEGAIS: Record<
    DocumentoLegal,
    { titulo: string; paragrafos: string[] }
> = {
    privacidade: {
        titulo: "Política de Privacidade",
        paragrafos: [
            "Os dados enviados nos formulários de solicitação de demonstração (nome, empresa, e-mail corporativo e telefone) são utilizados exclusivamente pela equipe do Constructo para agendamento e atendimento comercial.",
            "Não compartilhamos nem comercializamos informações de contato com terceiros. Para solicitar exclusão ou atualização de dados, escreva para comercial@constructo.app.",
        ],
    },
    termos: {
        titulo: "Termos de Uso",
        paragrafos: [
            "As informações públicas exibidas na vitrine do Constructo têm caráter informativo e refletem os dados disponibilizados pelas respectivas construtoras e incorporadoras participantes.",
            "O uso da plataforma operacional e dos portais dedicados está sujeito à contratação comercial vigente entre a empresa responsável pelo empreendimento e o Constructo.",
        ],
    },
};

export default function Footer() {
    const [documentoAberto, setDocumentoAberto] = useState<DocumentoLegal | null>(null);
    const anoAtual = new Date().getFullYear();

    useEffect(() => {
        if (!documentoAberto) return;

        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setDocumentoAberto(null);
            }
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [documentoAberto]);

    const documentoAtual = documentoAberto ? DOCUMENTOS_LEGAIS[documentoAberto] : null;

    return (
        <footer
            id="contato"
            className="relative overflow-hidden border-t border-[var(--lp-border)] bg-[var(--lp-bg-footer)] transition-colors duration-200"
        >
            {/* Detalhe geométrico sutil ao fundo na lateral direita */}
            <svg
                aria-hidden="true"
                viewBox="0 0 320 260"
                fill="none"
                className="pointer-events-none absolute right-0 top-0 hidden h-full w-80 opacity-[0.07] lg:block"
            >
                <path d="M160 0L320 90V260L120 145Z" fill="var(--lp-gold)" />
            </svg>

            <div className="relative z-10 mx-auto w-full max-w-[1600px] px-4 sm:px-6 lg:px-10 xl:px-12">
                {/* Bloco principal: marca + redes sociais à esquerda | divisória vertical | 3 colunas à direita */}
                <div className="grid grid-cols-1 gap-10 py-10 lg:grid-cols-[minmax(0,3.8fr)_auto_minmax(0,8.2fr)] lg:items-start lg:gap-10 lg:py-12">
                    {/* Coluna da marca e canais */}
                    <div className="flex flex-col items-start">
                        <a
                            href="#inicio"
                            className="inline-flex items-center gap-3.5 text-[var(--lp-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--lp-gold)]"
                        >
                            <LogoConstructo
                                className="h-10 w-10 shrink-0 text-[var(--lp-gold)]"
                                topoClassName="text-[var(--lp-gold-hover)]"
                            />
                            <div className="flex flex-col leading-tight">
                                <span className="font-[var(--font-luxury-display)] text-lg font-semibold tracking-[0.18em] text-[var(--lp-text-primary)]">
                                    CONSTRUCTO
                                </span>
                                <span className="mt-0.5 text-xs font-medium tracking-[0.02em] text-[var(--lp-gold-text)]">
                                    Gestão e acompanhamento de obras.
                                </span>
                            </div>
                        </a>

                        <div className="mt-6 flex items-center gap-3">
                            {CANAIS_SOCIAIS.map((canal) => (
                                <a
                                    key={canal.nome}
                                    href={canal.href}
                                    aria-label={canal.label}
                                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] text-[var(--lp-text-muted)] shadow-[var(--lp-card-shadow)] transition-colors hover:border-[var(--lp-gold)]/60 hover:text-[var(--lp-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)]"
                                >
                                    {canal.icone}
                                </a>
                            ))}
                        </div>
                    </div>

                    {/* Divisória vertical sutil em desktop */}
                    <div
                        aria-hidden="true"
                        className="hidden h-full min-h-[128px] w-px bg-[var(--lp-border)] lg:block"
                    />

                    {/* Colunas de navegação interna na página */}
                    <div className="grid grid-cols-1 gap-8 sm:grid-cols-3">
                        {COLUNAS_FOOTER.map((coluna) => (
                            <div key={coluna.titulo}>
                                <h3 className="font-[var(--font-luxury-display)] text-sm font-semibold text-[var(--lp-text-primary)]">
                                    {coluna.titulo}
                                </h3>
                                <ul className="mt-4 space-y-2.5">
                                    {coluna.itens.map((item) => (
                                        <li key={item.rotulo}>
                                            <a
                                                href={item.href}
                                                className="text-sm text-[var(--lp-text-muted)] transition-colors hover:text-[var(--lp-gold-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)]"
                                            >
                                                {item.rotulo}
                                            </a>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Barra inferior legal */}
                <div className="flex flex-col items-start justify-between gap-3 border-t border-[var(--lp-border)] py-5 text-xs text-[var(--lp-text-muted)] sm:flex-row sm:items-center">
                    <span>© {anoAtual} Constructo. Todos os direitos reservados.</span>

                    <div className="flex flex-wrap items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setDocumentoAberto("privacidade")}
                            className="cursor-pointer text-xs font-medium text-[var(--lp-text-muted)] underline-offset-4 transition-colors hover:text-[var(--lp-gold-text)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)]"
                        >
                            Política de Privacidade
                        </button>
                        <span aria-hidden="true" className="text-[var(--lp-text-subtle)]">
                            |
                        </span>
                        <button
                            type="button"
                            onClick={() => setDocumentoAberto("termos")}
                            className="cursor-pointer text-xs font-medium text-[var(--lp-text-muted)] underline-offset-4 transition-colors hover:text-[var(--lp-gold-text)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)]"
                        >
                            Termos de Uso
                        </button>
                    </div>
                </div>
            </div>

            {documentoAtual ? (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--lp-backdrop)] p-4 backdrop-blur-sm"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="modal-legal-titulo"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setDocumentoAberto(null);
                    }}
                >
                    <div className="w-full max-w-lg rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-6 shadow-[var(--lp-dropdown-shadow)] sm:p-8">
                        <div className="flex items-start justify-between gap-4 border-b border-[var(--lp-border)] pb-4">
                            <h2
                                id="modal-legal-titulo"
                                className="font-[var(--font-luxury-display)] text-lg font-semibold text-[var(--lp-text-primary)]"
                            >
                                {documentoAtual.titulo}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setDocumentoAberto(null)}
                                aria-label={`Fechar ${documentoAtual.titulo}`}
                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] text-xs text-[var(--lp-text-muted)] hover:border-[var(--lp-gold)] hover:text-[var(--lp-text-primary)]"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="mt-4 space-y-3 text-sm leading-relaxed text-[var(--lp-text-muted)]">
                            {documentoAtual.paragrafos.map((paragrafo) => (
                                <p key={paragrafo}>{paragrafo}</p>
                            ))}
                        </div>

                        <div className="mt-6 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setDocumentoAberto(null)}
                                className="cursor-pointer rounded-lg bg-[var(--lp-gold)] px-5 py-2 text-sm font-semibold text-[var(--lp-btn-gold-text)] transition-colors hover:bg-[var(--lp-gold-hover)]"
                            >
                                Entendido
                            </button>
                        </div>
                    </div>
                </div>
            ) : null}
        </footer>
    );
}
