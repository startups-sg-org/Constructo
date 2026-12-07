import { Link, Outlet } from "react-router-dom";
import LogoConstructo from "../../componentes/LogoConstructo/LogoConstructo";

export default function AuthLayout() {
    return (
        <div className="grid min-h-dvh w-full bg-canvas text-foreground lg:grid-cols-[minmax(360px,0.92fr)_minmax(0,1.08fr)]">
            <aside
                className="relative flex flex-col justify-between overflow-hidden bg-brand px-8 py-10 text-white lg:px-12 lg:py-14"
                aria-label="Sobre o Constructo"
            >
                <div className="relative z-10 grid max-w-lg gap-10">
                    <Link
                        className="inline-flex w-fit items-center gap-2.5 font-display text-[20px] font-bold text-white no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        to="/"
                        aria-label="Constructo — ir para o início"
                    >
                        <LogoConstructo className="h-9 w-9 text-[#86efac]" />
                        <span>Constructo</span>
                    </Link>

                    <div className="grid gap-4">
                        <p className="inline-flex w-fit items-center gap-2 rounded-full bg-white/12 px-3 py-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-white/95">
                            <span className="h-2 w-2 rounded-full bg-[#86efac]" aria-hidden="true" />
                            Sua obra sob controle
                        </p>
                        <h1 className="m-0 font-display text-[clamp(1.85rem,3vw,2.65rem)] font-bold leading-[1.12] tracking-[-0.02em] text-white [&_em]:not-italic [&_em]:text-[#c7f9cc]">
                            Gestão simples.<br />
                            <em>Decisões mais seguras.</em>
                        </h1>
                        <p className="m-0 text-[15px] leading-6 text-white/85">
                            Obras, contratos, medições e progresso reunidos em um só lugar,
                            do planejamento à entrega.
                        </p>
                    </div>

                    <ul className="m-0 grid list-none gap-3 p-0 text-[14px] font-medium text-white/90 [&>li]:flex [&>li]:items-center [&>li]:gap-2.5 [&>li>svg]:h-5 [&>li>svg]:w-5 [&>li>svg]:fill-none [&>li>svg]:stroke-[#86efac] [&>li>svg]:stroke-[2.2]" aria-label="Benefícios da plataforma">
                        <li><IconeConfirmacao /> Informação clara</li>
                        <li><IconeConfirmacao /> Dados centralizados</li>
                        <li><IconeConfirmacao /> Visão em tempo real</li>
                    </ul>
                </div>

                <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/8" aria-hidden="true" />
                <div className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-black/10" aria-hidden="true" />
            </aside>

            <main className="grid place-items-center px-5 py-10 sm:px-8">
                <div className="w-full max-w-2xl">
                    <Outlet />
                </div>
            </main>
        </div>
    );
}

function IconeConfirmacao() {
    return <svg aria-hidden="true" viewBox="0 0 20 20"><path d="m5.5 10 3 3 6-6" /></svg>;
}
