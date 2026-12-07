import type { ReactNode } from "react";
import {
    IconeCentralizacao,
    IconeDocumento,
    IconeMedicao,
    IconeProgresso
} from "./icons";

export default function BenefitsSection() {
    return (
        <section className="scroll-mt-20 bg-[#eff5f2] px-6 py-20" id="beneficios" aria-labelledby="titulo-beneficios">
            <div className="mx-auto grid max-w-[1180px] items-start gap-10 lg:grid-cols-[0.9fr_1.1fr]">
                <div className="grid gap-4">
                    <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.1em] text-brand">Benefícios para sua gestão</p>
                    <h2 className="m-0 font-display text-[clamp(1.75rem,3.4vw,2.65rem)] font-bold leading-tight tracking-[-0.025em] text-foreground-strong" id="titulo-beneficios">Mais clareza em cada etapa da obra.</h2>
                    <p className="m-0 text-[16px] leading-7 text-foreground-muted">
                        O Constructo conecta informações, processos e responsáveis para sua equipe
                        trabalhar de forma mais organizada e tomar decisões com confiança.
                    </p>

                    <aside className="mt-2 flex items-start gap-3.5 rounded-2xl border border-brand/20 bg-card p-5 shadow-xs" aria-label="Resultado da gestão integrada">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface-selected text-brand [&>svg]:h-5 [&>svg]:w-5 [&>svg]:fill-none [&>svg]:stroke-current [&>svg]:stroke-[1.8]"><IconeConexao /></span>
                        <div className="grid gap-1">
                            <strong className="text-[15px] font-semibold text-foreground-strong">Todos na mesma direção</strong>
                            <p className="m-0 text-body-md leading-5 text-foreground-muted">Do escritório ao canteiro, a equipe acompanha uma única fonte de informação.</p>
                        </div>
                    </aside>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <Beneficio
                        icone={<IconeCentralizacao />}
                        titulo="Informações centralizadas"
                        descricao="Dados da obra reunidos em um só ambiente, sempre fáceis de encontrar e consultar."
                    />
                    <Beneficio
                        icone={<IconeProgresso />}
                        titulo="Progresso mais visível"
                        descricao="Acompanhe a evolução das etapas e identifique rapidamente pontos que exigem atenção."
                    />
                    <Beneficio
                        icone={<IconeMedicao />}
                        titulo="Medições simplificadas"
                        descricao="Organize registros e acompanhe medições com mais agilidade, clareza e segurança."
                    />
                    <Beneficio
                        icone={<IconeDocumento />}
                        titulo="Contratos organizados"
                        descricao="Mantenha documentos, valores e informações contratuais acessíveis para toda a gestão."
                    />
                    <Beneficio
                        icone={<IconeTransparencia />}
                        titulo="Mais transparência"
                        descricao="Compartilhe informações consistentes e dê mais previsibilidade a cada decisão da obra."
                    />
                    <Beneficio
                        icone={<IconeResponsaveis />}
                        titulo="Responsáveis alinhados"
                        descricao="Facilite o acompanhamento entre equipes e deixe claro quem cuida de cada etapa."
                    />
                </div>
            </div>
        </section>
    );
}

function Beneficio({ icone, titulo, descricao }: {
    icone: ReactNode;
    titulo: string;
    descricao: string;
}) {
    return (
        <article className="flex items-start gap-3 rounded-xl border border-border-card bg-card p-5">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-surface-selected text-brand [&>svg]:h-4 [&>svg]:w-4 [&>svg]:fill-none [&>svg]:stroke-current [&>svg]:stroke-[1.8]" aria-hidden="true">{icone}</div>
            <div className="grid gap-1">
                <h3 className="m-0 font-display text-[15px] font-semibold text-foreground-strong">{titulo}</h3>
                <p className="m-0 text-[13px] leading-5 text-foreground-muted">{descricao}</p>
            </div>
        </article>
    );
}

function IconeTransparencia() {
    return <svg viewBox="0 0 20 20"><path d="M2.5 10s2.8-4.5 7.5-4.5 7.5 4.5 7.5 4.5-2.8 4.5-7.5 4.5S2.5 10 2.5 10Z" /><circle cx="10" cy="10" r="2.2" /></svg>;
}

function IconeResponsaveis() {
    return <svg viewBox="0 0 20 20"><circle cx="7" cy="7" r="2.5" /><circle cx="14" cy="8" r="2" /><path d="M2.8 16c.4-3 2-4.5 4.2-4.5s3.8 1.5 4.2 4.5M11.2 12.5c.8-.9 1.7-1.3 2.8-1.3 1.8 0 3 1.2 3.3 3.6" /></svg>;
}

function IconeConexao() {
    return <svg viewBox="0 0 24 24"><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="6" r="2.5" /><circle cx="18" cy="18" r="2.5" /><path d="m8.3 10.8 7.4-3.6M8.3 13.2l7.4 3.6" /></svg>;
}
