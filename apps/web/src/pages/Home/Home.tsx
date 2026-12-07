import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";

import {
    listarVitrinePublica,
    type EmpreendimentoVitrine,
    type FiltrosVitrinePublica,
} from "../../features/vitrine/vitrine.service";
import type { PublicLayoutContext } from "../../layouts/PublicLayout/PublicLayout";
import BeneficiosPassosSection from "./components/BeneficiosPassosSection";
import DiferenciaisSection from "./components/DiferenciaisSection";
import FechamentoCtaSection from "./components/FechamentoCtaSection";
import HeroSection from "./components/HeroSection";
import ModalDetalhesObraPublica from "./components/ModalDetalhesObraPublica";
import ProblemaPropostaSection from "./components/ProblemaPropostaSection";
import CompromissoMetodologiaSection from "./components/CompromissoMetodologiaSection";
import VitrineEmpreendimentos from "./components/VitrineEmpreendimentos";

export default function HomePage() {
    const contextoLayout = useOutletContext<PublicLayoutContext | null>();
    const [todasObras, setTodasObras] = useState<EmpreendimentoVitrine[]>([]);
    const [obrasFiltradas, setObrasFiltradas] = useState<EmpreendimentoVitrine[]>([]);
    const [filtros, setFiltros] = useState<FiltrosVitrinePublica>({});
    const [filtrosAplicados, setFiltrosAplicados] = useState<FiltrosVitrinePublica>({});
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState<string | null>(null);
    const [obraSelecionada, setObraSelecionada] = useState<EmpreendimentoVitrine | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        setCarregando(true);
        setErro(null);

        listarVitrinePublica({}, { signal: controller.signal })
            .then((dados) => {
                if (controller.signal.aborted) return;
                setTodasObras(dados);
                setObrasFiltradas(dados);
            })
            .catch((err) => {
                if (controller.signal.aborted) return;
                if (err instanceof DOMException && err.name === "AbortError") return;
                setErro("Não foi possível carregar os empreendimentos da vitrine.");
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setCarregando(false);
                }
            });

        return () => controller.abort();
    }, []);

    const opcoesFiltro = useMemo(() => {
        const cidades = new Set<string>();
        const construtoras = new Set<string>();

        for (const obra of todasObras) {
            if (obra.cidade_uf) cidades.add(obra.cidade_uf);
            if (obra.construtora_nome) construtoras.add(obra.construtora_nome);
        }
        return {
            cidades: Array.from(cidades).sort(),
            construtoras: Array.from(construtoras).sort(),
        };
    }, [todasObras]);

    async function executarBusca(novosFiltros: FiltrosVitrinePublica, rolarParaVitrine = true) {
        setFiltrosAplicados(novosFiltros);
        setCarregando(true);
        setErro(null);
        try {
            const dados = await listarVitrinePublica(novosFiltros);
            setObrasFiltradas(dados);
        } catch {
            setErro("Não foi possível filtrar os empreendimentos no momento.");
        } finally {
            setCarregando(false);
        }

        if (rolarParaVitrine && typeof document !== "undefined") {
            const secao = document.getElementById("obras");
            if (secao && typeof secao.scrollIntoView === "function") {
                secao.scrollIntoView({ behavior: "smooth" });
            }
        }
    }

    function atualizarFiltro(patch: Partial<FiltrosVitrinePublica>) {
        setFiltros((anterior) => ({ ...anterior, ...patch }));
    }

    function limparFiltros() {
        setFiltros({});
        void executarBusca({}, false);
    }

    const temFiltrosAtivos = Boolean(
        filtrosAplicados.cidade ||
            filtrosAplicados.construtora ||
            filtrosAplicados.tipologia ||
            filtrosAplicados.estagio ||
            filtrosAplicados.progresso_min,
    );

    return (
        <main className="min-w-0 bg-[var(--lp-bg-primary)] text-[var(--lp-text-primary)] transition-colors duration-200">
            {/* 1. Hero Section acima da dobra */}
            <HeroSection />

            {/* 2. Problema e Proposta de Valor */}
            <ProblemaPropostaSection />

            {/* 3. Governança do canteiro à diretoria (preservada) */}
            <DiferenciaisSection />

            {/* 4. Benefícios Práticos e Passo a Passo */}
            <BeneficiosPassosSection />

            {/* 5. Empreendimentos que usam Constructo (preservada) */}
            <VitrineEmpreendimentos
                obras={obrasFiltradas}
                carregando={carregando}
                erro={erro}
                temFiltrosAtivos={temFiltrosAtivos}
                filtros={filtros}
                cidadesDisponiveis={opcoesFiltro.cidades}
                construtorasDisponiveis={opcoesFiltro.construtoras}
                onAtualizarFiltro={atualizarFiltro}
                onBuscar={() => void executarBusca(filtros, false)}
                onLimparFiltros={limparFiltros}
                onSelecionarObra={setObraSelecionada}
            />

            {/* 6. Compromisso e Metodologia (sem depoimentos fictícios) */}
            <CompromissoMetodologiaSection />

            {/* 7. Fechamento com Formulário Enxuto */}
            <FechamentoCtaSection />

            <ModalDetalhesObraPublica
                obra={obraSelecionada}
                onFechar={() => setObraSelecionada(null)}
                onContatarConstrutora={(obra) => {
                    setObraSelecionada(null);
                    contextoLayout?.abrirModalDemo({
                        empreendimentoId: obra.id,
                        empreendimentoNome: obra.nome,
                    });
                }}
            />
        </main>
    );
}
