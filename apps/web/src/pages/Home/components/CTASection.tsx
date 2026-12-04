import { Link } from "react-router-dom";
import { SetaDireita } from "./icons";

export default function CTASection() {
    return (
        <section className="px-6 py-20" aria-labelledby="titulo-cta-acesso">
            <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-8 rounded-3xl bg-brand px-8 py-12 text-white shadow-lg sm:px-12">
                <div className="grid max-w-2xl gap-2">
                    <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.1em] text-white/80">Sua gestão começa aqui</p>
                    <h2 className="m-0 font-display text-[clamp(1.6rem,3vw,2.35rem)] font-bold leading-tight text-white" id="titulo-cta-acesso">Comece a gerenciar suas obras com o Constructo.</h2>
                    <p className="m-0 text-[16px] leading-6 text-white/85">
                        Centralize informações, acompanhe o progresso e tome decisões com mais segurança.
                    </p>
                </div>

                <Link
                    className="inline-flex min-h-12 items-center gap-2.5 rounded-xl bg-card px-6 py-3 text-[15px] font-semibold text-foreground-strong no-underline shadow-sm transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white [&>svg]:h-4 [&>svg]:w-4 [&>svg]:fill-none [&>svg]:stroke-current [&>svg]:stroke-2"
                    to="/login"
                >
                    Acessar plataforma
                    <SetaDireita />
                </Link>
            </div>
        </section>
    );
}
