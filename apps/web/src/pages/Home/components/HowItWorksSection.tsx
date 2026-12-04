export default function HowItWorksSection() {
    return (
        <section className="scroll-mt-20 px-6 py-20" id="como-funciona" aria-labelledby="titulo-como-funciona">
            <div className="mx-auto grid max-w-[1180px] gap-10">
                <div className="grid max-w-2xl gap-2">
                    <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.1em] text-brand">Passo a passo</p>
                    <h2 className="m-0 font-display text-[clamp(1.75rem,3.4vw,2.65rem)] font-bold leading-tight tracking-[-0.025em] text-foreground-strong" id="titulo-como-funciona">Da organização ao acompanhamento da obra.</h2>
                    <span className="text-[16px] leading-6 text-foreground-muted">
                        Um fluxo simples para manter informações, medições e progresso sempre sob controle.
                    </span>
                </div>

                <ol className="m-0 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-4">
                    <Etapa numero="01" titulo="Cadastre a obra">
                        Adicione os dados principais do projeto e reúna as informações iniciais em um só lugar.
                    </Etapa>
                    <Etapa numero="02" titulo="Vincule contratos e informações">
                        Organize contratos, valores, responsáveis e documentos relacionados à execução.
                    </Etapa>
                    <Etapa numero="03" titulo="Registre as medições">
                        Atualize os serviços realizados para manter os dados da obra claros e confiáveis.
                    </Etapa>
                    <Etapa numero="04" titulo="Acompanhe o andamento">
                        Visualize a evolução do projeto e identifique rapidamente os próximos passos.
                    </Etapa>
                </ol>
            </div>
        </section>
    );
}

function Etapa({ numero, titulo, children }: {
    numero: string;
    titulo: string;
    children: string;
}) {
    return (
        <li className="grid content-start gap-3 rounded-2xl border border-border-card bg-card p-6 shadow-xs">
            <span className="font-mono text-[22px] font-bold text-brand" aria-hidden="true">{numero}</span>
            <div className="grid gap-1.5">
                <h3 className="m-0 font-display text-headline-sm font-semibold text-foreground-strong">{titulo}</h3>
                <p className="m-0 text-body-md leading-6 text-foreground-muted">{children}</p>
            </div>
        </li>
    );
}
