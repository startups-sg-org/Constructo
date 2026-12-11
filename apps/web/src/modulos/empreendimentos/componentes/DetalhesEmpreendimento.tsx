import { useEffect, useState } from "react";
import { useOutletContext, useRouteLoaderData, useSearchParams } from "react-router-dom";
import type { EstruturaLocal } from "@constructo/shared";

import { PROGRESS_UPDATED_EVENT } from "../../../componentes/ProgressOverview/ProgressOverview";

import {
    obterProgressoEmpreendimento,
    type ProgressoEmpreendimento,
} from "../../../features/contratos/contratos.service";
import { carregarEmpreendimento } from "../../../features/empreendimentos/empreendimentos.loader";
import {
    obterEstruturaFisica,
    obterTaxonomia,
    type Taxonomia,
} from "../../../features/empreendimentos/empreendimentos.service";
import { resolverFotoEstagioAtualObra } from "../../../features/empreendimentos/resolverFotoEstagioObra";
import {
    listarProtocolosRecentes,
    type ProtocoloEvidenciaResumo,
} from "../../../features/evidencias/evidencias.service";
import {
    obterDreEmpreendimento,
    obterEvolucaoMensal,
    type DreEmpreendimento,
    type EvolucaoMensalItem,
} from "../../../features/financeiro/financeiro.service";
import { ApiError } from "../../../services/api";
import { cn } from "../../../utils/classes";
import AtividadeRecenteEmpreendimento from "./AtividadeRecenteEmpreendimento";
import BibliotecaDocumentosObra from "./BibliotecaDocumentosObra";
import type { LayoutEmpreendimentoContext } from "./LayoutEmpreendimentos";
import MacroetapasEmpreendimento from "./MacroetapasEmpreendimento";
import PainelAnaliticoObra from "./PainelAnaliticoObra";
import PainelExecutivoObra from "./PainelExecutivoObra";
import ResumoAvancoFisico from "./ResumoAvancoFisico";
import ResumoGeralEmpreendimento from "./ResumoGeralEmpreendimento";
import type { EstadoRecurso, ResumoEstrutura } from "./visaoGeral.types";

type AbaInternaImovel = "OBRA" | "PAINEL" | "DOCUMENTOS";
type SubvisaoObra = "PANORAMA" | "FICHA" | "ETAPAS";

const ABAS_INTERNAS_IMOVEL: ReadonlyArray<{ id: AbaInternaImovel; rotulo: string }> = [
    { id: "OBRA", rotulo: "OBRA" },
    { id: "PAINEL", rotulo: "PAINEL" },
    { id: "DOCUMENTOS", rotulo: "DOCUMENTOS" },
];

const SUBVISOES_OBRA: ReadonlyArray<{ id: SubvisaoObra; rotulo: string }> = [
    { id: "PANORAMA", rotulo: "Visão geral" },
    { id: "FICHA", rotulo: "Ficha & Estrutura" },
    { id: "ETAPAS", rotulo: "Macroetapas" },
];

function lerAbaPorSearchParams(params: URLSearchParams): AbaInternaImovel {
    const raw = (params.get("visao") ?? "obra").toUpperCase();
    if (raw === "PAINEL" || raw === "DOCUMENTOS") return raw;
    return "OBRA";
}

export default function DetalhesEmpreendimento() {
    const empreendimento = useRouteLoaderData<typeof carregarEmpreendimento>("empreendimento");
    const contextoLayout = useOutletContext<LayoutEmpreendimentoContext | undefined>();
    const [searchParams, setSearchParams] = useSearchParams();
    const abaAtiva = lerAbaPorSearchParams(searchParams);

    const [subvisaoObra, setSubvisaoObra] = useState<SubvisaoObra>("PANORAMA");
    const [taxonomia, setTaxonomia] = useState<Taxonomia | null>(null);
    const [estadoTaxonomia, setEstadoTaxonomia] = useState<EstadoRecurso>("carregando");
    const [resumoEstrutura, setResumoEstrutura] = useState<ResumoEstrutura | null>(null);
    const [estadoEstrutura, setEstadoEstrutura] = useState<EstadoRecurso>("carregando");
    const [protocolosRecentes, setProtocolosRecentes] = useState<ProtocoloEvidenciaResumo[]>([]);
    const [estadoAtividade, setEstadoAtividade] = useState<EstadoRecurso>("carregando");
    const [progresso, setProgresso] = useState<ProgressoEmpreendimento | null>(null);
    const [estadoProgresso, setEstadoProgresso] = useState<EstadoRecurso>("carregando");
    const [dre, setDre] = useState<DreEmpreendimento | null>(null);
    const [evolucao, setEvolucao] = useState<EvolucaoMensalItem[]>([]);
    const [gatilhoRecarga, setGatilhoRecarga] = useState(0);

    const empreendimentoId = empreendimento?.id;

    useEffect(() => {
        const aoAtualizarProgresso = () => setGatilhoRecarga((n) => n + 1);
        window.addEventListener(PROGRESS_UPDATED_EVENT, aoAtualizarProgresso);
        return () => window.removeEventListener(PROGRESS_UPDATED_EVENT, aoAtualizarProgresso);
    }, []);

    function selecionarAba(novaAba: AbaInternaImovel) {
        const next = new URLSearchParams(searchParams);
        if (novaAba === "OBRA") {
            next.delete("visao");
        } else {
            next.set("visao", novaAba.toLowerCase());
        }
        setSearchParams(next, { preventScrollReset: false });
    }

    useEffect(() => {
        if (!empreendimentoId) return;

        const controller = new AbortController();

        obterTaxonomia(empreendimentoId, { signal: controller.signal })
            .then((dados) => {
                if (controller.signal.aborted) return;
                setTaxonomia(dados);
                setEstadoTaxonomia("disponivel");
            })
            .catch((erro) => {
                if (controller.signal.aborted) return;
                setEstadoTaxonomia(erro instanceof ApiError && erro.status === 404 ? "ausente" : "erro");
            });

        return () => controller.abort();
    }, [empreendimentoId, gatilhoRecarga]);

    useEffect(() => {
        if (!empreendimentoId) return;

        const controller = new AbortController();

        listarProtocolosRecentes(empreendimentoId, { signal: controller.signal })
            .then((protocolos) => {
                if (controller.signal.aborted) return;
                setProtocolosRecentes(protocolos);
                setEstadoAtividade("disponivel");
            })
            .catch(() => {
                if (controller.signal.aborted) return;
                setEstadoAtividade("erro");
            });

        return () => controller.abort();
    }, [empreendimentoId, gatilhoRecarga]);

    useEffect(() => {
        if (!empreendimentoId) return;

        const controller = new AbortController();

        obterEstruturaFisica(empreendimentoId, { signal: controller.signal })
            .then((estrutura) => {
                if (controller.signal.aborted) return;
                setResumoEstrutura(contarResumoEstrutura(estrutura));
                setEstadoEstrutura("disponivel");
            })
            .catch(() => {
                if (controller.signal.aborted) return;
                setEstadoEstrutura("erro");
            });

        return () => controller.abort();
    }, [empreendimentoId, gatilhoRecarga]);

    useEffect(() => {
        if (!empreendimentoId) return;

        const controller = new AbortController();

        obterProgressoEmpreendimento(empreendimentoId, { signal: controller.signal })
            .then((dados) => {
                if (controller.signal.aborted) return;
                setProgresso(dados);
                setEstadoProgresso("disponivel");
            })
            .catch(() => {
                if (controller.signal.aborted) return;
                setEstadoProgresso("erro");
            });

        return () => controller.abort();
    }, [abaAtiva, empreendimentoId, gatilhoRecarga]);

    useEffect(() => {
        if (!empreendimentoId) return;

        const controller = new AbortController();

        obterDreEmpreendimento(empreendimentoId, "competencia", null, { signal: controller.signal })
            .then((dados) => {
                if (!controller.signal.aborted) setDre(dados);
            })
            .catch(() => undefined);

        obterEvolucaoMensal(empreendimentoId, "competencia", { signal: controller.signal })
            .then((dados) => {
                if (!controller.signal.aborted) setEvolucao(dados);
            })
            .catch(() => undefined);

        return () => controller.abort();
    }, [abaAtiva, empreendimentoId, gatilhoRecarga]);

    if (!empreendimento) return null;

    const vitrine = contextoLayout?.vitrine ?? null;
    const evidencias = contextoLayout?.evidencias ?? [];
    const fotoEstagio =
        contextoLayout?.fotoEstagio ??
        resolverFotoEstagioAtualObra({
            empreendimentoId: empreendimento.id,
        });

    return (
        <section
            className="flex min-h-[calc(100dvh-145px)] min-w-0 flex-col justify-between gap-6"
            aria-labelledby={abaAtiva === "OBRA" ? "visao-geral-titulo" : undefined}
        >
            <div className="min-w-0 flex-1">
                {abaAtiva === "OBRA" && (
                    <div role="tabpanel" aria-label="Visualização imersiva da obra" className="grid gap-3">
                        {/* Seletor discreto de sub-visão sobre a obra + atalho direto ao Painel Analítico */}
                        <div className="print:hidden flex flex-wrap items-center justify-between gap-2">
                            <div
                                role="tablist"
                                aria-label="Detalhes da obra"
                                className="obra-overview-glass inline-flex items-center gap-1 rounded-full border p-1"
                            >
                                {SUBVISOES_OBRA.map((sub) => {
                                    const ativa = subvisaoObra === sub.id;
                                    return (
                                        <button
                                            key={sub.id}
                                            type="button"
                                            role="tab"
                                            aria-selected={ativa}
                                            onClick={() => setSubvisaoObra(sub.id)}
                                            className={cn(
                                                "cursor-pointer rounded-full px-3.5 py-1 text-[11px] font-semibold transition-colors",
                                                ativa
                                                    ? "bg-[var(--lp-gold)] text-[var(--lp-btn-gold-text)]"
                                                    : "text-[var(--lp-text-muted)] hover:text-[var(--lp-text-primary)]",
                                            )}
                                        >
                                            {sub.rotulo}
                                        </button>
                                    );
                                })}
                            </div>

                            <button
                                type="button"
                                onClick={() => selecionarAba("PAINEL")}
                                className="obra-overview-glass inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11px] font-semibold text-[var(--lp-text-primary)] transition-colors hover:border-[var(--lp-gold-border)]"
                            >
                                <span>Ir ao Painel Analítico</span>
                                <span aria-hidden="true">&rarr;</span>
                            </button>
                        </div>

                        {subvisaoObra === "PANORAMA" && (
                            <PainelExecutivoObra
                                empreendimento={empreendimento}
                                fotoEstagio={fotoEstagio}
                                vitrine={vitrine}
                                progresso={progresso}
                                resumoEstrutura={resumoEstrutura}
                                taxonomia={taxonomia}
                                dre={dre}
                                evolucao={evolucao}
                            />
                        )}

                        {subvisaoObra === "FICHA" && (
                            <div className="grid min-w-0 items-start gap-4 pt-1 lg:grid-cols-2">
                                <ResumoGeralEmpreendimento empreendimento={empreendimento} />
                                <ResumoAvancoFisico
                                    estadoEstrutura={estadoEstrutura}
                                    resumoEstrutura={resumoEstrutura}
                                    estadoProgresso={estadoProgresso}
                                    progresso={progresso}
                                />
                            </div>
                        )}

                        {subvisaoObra === "ETAPAS" && (
                            <div className="grid min-w-0 items-start gap-4 pt-1 lg:grid-cols-12">
                                <div className="min-w-0 lg:col-span-7">
                                    <MacroetapasEmpreendimento
                                        estado={estadoTaxonomia}
                                        taxonomia={taxonomia}
                                        progresso={progresso}
                                    />
                                </div>
                                <div className="min-w-0 lg:col-span-5">
                                    <AtividadeRecenteEmpreendimento
                                        estado={estadoAtividade}
                                        protocolos={protocolosRecentes}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {abaAtiva === "PAINEL" && (
                    <div role="tabpanel" aria-label="Painel analítico da obra">
                        <PainelAnaliticoObra
                            empreendimento={empreendimento}
                            fotoEstagio={fotoEstagio}
                            evidencias={evidencias}
                            progresso={progresso}
                            resumoEstrutura={resumoEstrutura}
                            taxonomia={taxonomia}
                            dreInicial={dre}
                            evolucaoInicial={evolucao}
                            onIrParaObra={() => selecionarAba("OBRA")}
                            onIrParaDocumentos={() => selecionarAba("DOCUMENTOS")}
                        />
                    </div>
                )}

                {abaAtiva === "DOCUMENTOS" && (
                    <div role="tabpanel" aria-label="Biblioteca de documentos">
                        <BibliotecaDocumentosObra
                            empreendimento={empreendimento}
                            evidencias={evidencias}
                            fotoEstagio={fotoEstagio}
                        />
                    </div>
                )}
            </div>

            {/* Cápsula flutuante inferior estilo CIGMA: OBRA | PAINEL | DOCUMENTOS */}
            <div className="print:hidden sticky bottom-5 z-20 mx-auto w-fit pt-2">
                <div
                    role="tablist"
                    aria-label="Navegação nos dados do imóvel"
                    className="obra-overview-glass inline-flex items-center gap-1 rounded-full border p-1.5 shadow-[var(--lp-dropdown-shadow)]"
                >
                    {ABAS_INTERNAS_IMOVEL.map((aba) => {
                        const selecionada = abaAtiva === aba.id;

                        return (
                            <button
                                key={aba.id}
                                type="button"
                                role="tab"
                                aria-selected={selecionada}
                                onClick={() => selecionarAba(aba.id)}
                                className={cn(
                                    "cursor-pointer rounded-full px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)] sm:px-7",
                                    selecionada
                                        ? "bg-[var(--lp-gold)] text-[var(--lp-btn-gold-text)] shadow-sm"
                                        : "text-[var(--lp-text-muted)] hover:text-[var(--lp-text-primary)]",
                                )}
                            >
                                {aba.rotulo}
                            </button>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}

function contarResumoEstrutura(locais: EstruturaLocal[]): ResumoEstrutura {
    return locais.reduce<ResumoEstrutura>(
        (resumo, local) => {
            const filhos = contarResumoEstrutura(local.filhos);

            return {
                torres: resumo.torres + filhos.torres + Number(local.tipo === "TORRE"),
                pavimentos: resumo.pavimentos + filhos.pavimentos + Number(local.tipo === "PAVIMENTO"),
                unidades: resumo.unidades + filhos.unidades + Number(local.tipo === "UNIDADE"),
            };
        },
        { torres: 0, pavimentos: 0, unidades: 0 },
    );
}
