import FeatureCard from "../../../componentes/FeatureCard/FeatureCard";
import {
    IconeCentralizacao,
    IconeDocumento,
    IconeLocalizacao,
    IconeMedicao,
    IconeObra,
    IconeProgresso
} from "./icons";

export default function FeaturesSection() {
    return (
        <section className="scroll-mt-20 bg-[#eff5f2] px-6 py-20" id="recursos" aria-labelledby="titulo-recursos">
            <div className="mx-auto grid max-w-[1180px] gap-10">
                <div className="grid max-w-2xl gap-2">
                    <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.1em] text-brand">Gestão integrada</p>
                    <h2 className="m-0 font-display text-[clamp(1.75rem,3.4vw,2.65rem)] font-bold leading-tight tracking-[-0.025em] text-foreground-strong" id="titulo-recursos">Tudo o que sua obra precisa em um só lugar.</h2>
                    <span className="text-[16px] leading-6 text-foreground-muted">
                        Recursos pensados para simplificar a rotina e dar mais segurança às suas decisões.
                    </span>
                </div>

                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <FeatureCard
                    icone={<IconeObra />}
                    titulo="Gestão de obras"
                    descricao="Organize prazos, responsáveis e etapas para conduzir cada obra com mais clareza."
                />
                <FeatureCard
                    icone={<IconeMedicao />}
                    titulo="Acompanhamento de medições"
                    descricao="Registre e consulte as medições da obra com dados claros, acessíveis e atualizados."
                />
                <FeatureCard
                    icone={<IconeDocumento />}
                    titulo="Gestão de contratos"
                    descricao="Mantenha contratos, valores e informações importantes sempre organizados e à mão."
                />
                <FeatureCard
                    icone={<IconeLocalizacao />}
                    titulo="Localização das obras"
                    descricao="Visualize onde cada projeto está e encontre rapidamente as obras sob sua gestão."
                />
                <FeatureCard
                    icone={<IconeProgresso />}
                    titulo="Acompanhamento do progresso"
                    descricao="Veja a evolução das etapas e identifique com facilidade o que precisa de atenção."
                />
                <FeatureCard
                    icone={<IconeCentralizacao />}
                    titulo="Informações centralizadas"
                    descricao="Reúna os dados da operação em um só lugar e tome decisões com mais segurança."
                />
                </div>
            </div>
        </section>
    );
}
