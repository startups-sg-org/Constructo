import { Link } from "react-router-dom";

const linksNavegacao = [
    { rotulo: "Início", destino: "/#inicio" },
    { rotulo: "Recursos", destino: "/#recursos" },
    { rotulo: "Benefícios", destino: "/#beneficios" },
    { rotulo: "Como funciona", destino: "/#como-funciona" }
];

export default function Footer() {
    const anoAtual = new Date().getFullYear();

    return (
        <footer className="border-t border-border-muted bg-foreground-strong text-white" id="sobre" aria-labelledby="footer-titulo">
            <div className="mx-auto grid max-w-[1180px] gap-10 px-6 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
                <div className="grid content-start gap-3">
                    <a className="inline-flex items-center gap-2.5 font-display text-[19px] font-bold text-white no-underline" href="/#inicio" aria-label="Constructo — ir para o início">
                        <LogoConstructo />
                        <span id="footer-titulo">Constructo</span>
                    </a>
                    <p className="m-0 text-[14px] leading-6 text-white/75">
                        Gestão de obras simples e transparente, com informações centralizadas
                        para decisões mais seguras do planejamento à entrega.
                    </p>
                </div>

                <nav className="grid content-start gap-3" aria-label="Navegação do rodapé">
                    <h2 className="m-0 font-display text-[14px] font-semibold uppercase tracking-[0.06em] text-white/90">Navegação</h2>
                    <ul className="m-0 grid list-none gap-2 p-0 text-[14px]">
                        {linksNavegacao.map(({ rotulo, destino }) => (
                            <li key={destino}>
                                <a className="text-white/75 no-underline transition-colors hover:text-white" href={destino}>{rotulo}</a>
                            </li>
                        ))}
                    </ul>
                </nav>

                <div className="grid content-start gap-3">
                    <h2 className="m-0 font-display text-[14px] font-semibold uppercase tracking-[0.06em] text-white/90">Plataforma</h2>
                    <ul className="m-0 grid list-none gap-2 p-0 text-[14px]">
                        <li><Link className="text-white/75 no-underline transition-colors hover:text-white" to="/login">Entrar</Link></li>
                        <li><Link className="text-white/75 no-underline transition-colors hover:text-white" to="/cadastro">Criar conta</Link></li>
                    </ul>
                </div>

                <div className="grid content-start gap-3">
                    <h2 className="m-0 font-display text-[14px] font-semibold uppercase tracking-[0.06em] text-white/90">Sobre o projeto</h2>
                    <p className="m-0 text-[14px] leading-6 text-white/75">
                        Uma plataforma criada para conectar equipes, processos e dados durante
                        todas as etapas da obra.
                    </p>
                </div>
            </div>

            <div className="border-t border-white/10">
                <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-3 px-6 py-5 text-[13px] text-white/70">
                    <p className="m-0">&copy; {anoAtual} Constructo. Todos os direitos reservados.</p>
                    <span>Construindo uma gestão mais clara.</span>
                </div>
            </div>
        </footer>
    );
}

function LogoConstructo() {
    return (
        <svg className="h-9 w-9 text-[#52b69a]" viewBox="0 0 44 44" aria-hidden="true">
            <path d="M22 2 39.3 12v20L22 42 4.7 32V12L22 2Z" fill="currentColor" />
            <path
                d="M29.7 14.8a10 10 0 1 0 .2 14.2l-4-3.2a5 5 0 1 1-.1-7.7l3.9-3.3Z"
                fill="white"
            />
        </svg>
    );
}
