import { useEffect, useMemo, useState } from "react";
import { Link, useLoaderData, useRouteLoaderData } from "react-router-dom";
import type { Empreendimento } from "@constructo/shared";

import DashboardSummary from "../../componentes/DashboardSummary/DashboardSummary";
import CardAnalitico from "../../componentes/observatorio/CardAnalitico";
import {
    BarrasHorizontaisRanking,
    DonutCalloutSvg,
    RankingLollipop,
    type ItemDonutCallout,
    type ItemRankingBarra,
} from "../../componentes/observatorio/GraficosObservatorio";
import { exigirAcessoAoPainel } from "../../features/auth/auth.loader";
import {
    formatarMoedaDecimal,
    obterProgressoEmpreendimento,
    type ProgressoEmpreendimento,
} from "../../features/contratos/contratos.service";
import { listarEmpreendimentos } from "../../features/empreendimentos/empreendimentos.service";
import { resolverFotoEstagioAtualObra } from "../../features/empreendimentos/resolverFotoEstagioObra";
import { listarEvidencias } from "../../features/evidencias/evidencias.service";
import { carregarResumoPainel } from "../../features/usuarios/resumoPainel.loader";
import {
    obterConfigVitrine,
    type VitrineEmpreendimentoConfig,
} from "../../features/vitrine/vitrine.service";
import {
    formatarDataEmpreendimento,
    obterClassesStatus,
    obterRotuloStatus,
} from "../../modulos/empreendimentos/componentes/empreendimentoFormatters";
import { cn } from "../../utils/classes";

type DetalhesEnriquecidos = {
    vitrine: VitrineEmpreendimentoConfig | null;
    progresso: ProgressoEmpreendimento | null;
    fotoUrl: string;
    origemFoto: "evidencia" | "capa" | "padrao";
};

const FILTROS_STATUS: Array<{ valor: Empreendimento["status"] | "TODOS"; rotulo: string }> = [
    { valor: "TODOS", rotulo: "Todos" },
    { valor: "EM_ANDAMENTO", rotulo: "Em execução" },
    { valor: "PLANEJADO", rotulo: "Planejados" },
    { valor: "CONCLUIDO", rotulo: "Concluídos" },
];

export default function ResumoPainel() {
    const dados = useLoaderData<typeof carregarResumoPainel>();
    const usuario = useRouteLoaderData<typeof exigirAcessoAoPainel>("admin-autenticado");

    const [empreendimentos, setEmpreendimentos] = useState<Empreendimento[]>([]);
    const [carregandoObras, setCarregandoObras] = useState(dados.quantidadeDeObras > 0);
    const [erroObras, setErroObras] = useState<string | null>(null);
    const [enriquecimento, setEnriquecimento] = useState<Record<number, DetalhesEnriquecidos>>({});
    const [busca, setBusca] = useState("");
    const [filtroStatus, setFiltroStatus] = useState<Empreendimento["status"] | "TODOS">("TODOS");
    const [modoPortfolio, setModoPortfolio] = useState<"cards" | "painel">("cards");

    useEffect(() => {
        if (dados.quantidadeDeObras <= 0) return;

        const controller = new AbortController();

        listarEmpreendimentos({ signal: controller.signal })
            .then((lista) => {
                if (controller.signal.aborted) return;
                setErroObras(null);
                setEmpreendimentos(lista);
                setCarregandoObras(false);

                if (lista.length === 0) return;

                void Promise.all(
                    lista.map(async (obra) => {
                        const [vitrineRes, progressoRes, evidenciasRes] = await Promise.allSettled([
                            obterConfigVitrine(obra.id, { signal: controller.signal }),
                            obterProgressoEmpreendimento(obra.id, { signal: controller.signal }),
                            listarEvidencias(obra.id, {}, { signal: controller.signal }),
                        ]);

                        const vitrine =
                            vitrineRes.status === "fulfilled" ? vitrineRes.value : null;
                        const progresso =
                            progressoRes.status === "fulfilled" ? progressoRes.value : null;
                        const evidencias =
                            evidenciasRes.status === "fulfilled" ? evidenciasRes.value : [];

                        const foto = resolverFotoEstagioAtualObra({
                            empreendimentoId: obra.id,
                            capaUrl: vitrine?.capa_url,
                            evidencias,
                        });

                        return [
                            obra.id,
                            {
                                vitrine,
                                progresso,
                                fotoUrl: foto.url,
                                origemFoto: foto.origem,
                            },
                        ] as const;
                    }),
                ).then((entradas) => {
                    if (controller.signal.aborted) return;
                    const mapa: Record<number, DetalhesEnriquecidos> = {};
                    for (const [id, item] of entradas) {
                        mapa[id] = item;
                    }
                    setEnriquecimento(mapa);
                });
            })
            .catch(() => {
                if (controller.signal.aborted) return;
                setErroObras("Não foi possível carregar os empreendimentos da empresa.");
                setCarregandoObras(false);
            });

        return () => controller.abort();
    }, [dados]);

    const empreendimentosAtivos = useMemo(
        () => (dados.quantidadeDeObras > 0 ? empreendimentos : []),
        [dados.quantidadeDeObras, empreendimentos],
    );

    const empreendimentosFiltrados = useMemo(() => {
        const termo = busca.trim().toLocaleLowerCase("pt-BR");
        return empreendimentosAtivos.filter((obra) => {
            const matchStatus = filtroStatus === "TODOS" || obra.status === filtroStatus;
            if (!matchStatus) return false;
            if (!termo) return true;
            const info = enriquecimento[obra.id]?.vitrine;
            const texto = [obra.nome, obra.endereco, obra.descricao, info?.cidade_uf]
                .filter(Boolean)
                .join(" ")
                .toLocaleLowerCase("pt-BR");
            return texto.includes(termo);
        });
    }, [busca, empreendimentosAtivos, enriquecimento, filtroStatus]);

    const dadosConsolidados = useMemo(() => {
        const contagens: Record<Empreendimento["status"], number> = {
            EM_ANDAMENTO: 0,
            PLANEJADO: 0,
            CONCLUIDO: 0,
            INATIVO: 0,
        };
        for (const obra of empreendimentosFiltrados) {
            contagens[obra.status] += 1;
        }
        const total = empreendimentosFiltrados.length || 1;
        const donutStatus: ItemDonutCallout[] = [
            {
                rotulo: "Em execução",
                valor: contagens.EM_ANDAMENTO,
                percentual: Math.round((contagens.EM_ANDAMENTO / total) * 100),
                cor: "#F97316",
            },
            {
                rotulo: "Planejados",
                valor: contagens.PLANEJADO,
                percentual: Math.round((contagens.PLANEJADO / total) * 100),
                cor: "#38BDF8",
            },
            {
                rotulo: "Concluídos",
                valor: contagens.CONCLUIDO,
                percentual: Math.round((contagens.CONCLUIDO / total) * 100),
                cor: "#22C55E",
            },
            {
                rotulo: "Inativos",
                valor: contagens.INATIVO,
                percentual: Math.round((contagens.INATIVO / total) * 100),
                cor: "#64748B",
            },
        ];

        const rankingAvanco: ItemRankingBarra[] = empreendimentosFiltrados.map((obra) => {
            const p = enriquecimento[obra.id]?.progresso;
            const pct = Math.max(0, Math.min(100, Math.round(Number(p?.percentual_fisico ?? 0))));
            return {
                id: obra.id,
                rotulo: obra.nome,
                valor: pct,
                valorFormatado: `${pct}%`,
                percentualProporcional: pct,
                cor:
                    obra.status === "CONCLUIDO"
                        ? "#22C55E"
                        : obra.status === "EM_ANDAMENTO"
                          ? "#F97316"
                          : "#D8B673",
            };
        });

        const valoresMedidos = empreendimentosFiltrados.map((obra) =>
            Number(enriquecimento[obra.id]?.progresso?.valor_medido ?? 0),
        );
        const maxMedido = Math.max(...valoresMedidos, 1);

        const rankingFinanceiro: ItemRankingBarra[] = empreendimentosFiltrados.map((obra) => {
            const raw = enriquecimento[obra.id]?.progresso?.valor_medido ?? "0.00";
            const num = Number(raw);
            return {
                id: obra.id,
                rotulo: obra.nome,
                valor: num,
                valorFormatado: formatarMoedaDecimal(raw),
                percentualProporcional: (num / maxMedido) * 100,
                cor: "#2DD4BF",
            };
        });

        return { donutStatus, rankingAvanco, rankingFinanceiro };
    }, [empreendimentosFiltrados, enriquecimento]);

    const primeiroNome = usuario?.nome?.trim();

    return (
        <div className="grid gap-6">
            {primeiroNome ? (
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--lp-gold-text)]">
                            Portfólio da incorporadora
                        </p>
                        <p className="mt-1 text-sm text-[var(--lp-text-muted)]">
                            Olá, <strong className="font-semibold text-[var(--lp-text-primary)]">{primeiroNome}</strong>. Acompanhe suas obras e acesse a visão executiva de cada empreendimento.
                        </p>
                    </div>
                    <Link
                        to="/admin/empreendimentos/novo"
                        className="inline-flex items-center gap-2 rounded-lg bg-[var(--lp-gold)] px-4 py-2.5 text-sm font-semibold text-[var(--lp-btn-gold-text)] no-underline transition-colors hover:bg-[var(--lp-gold-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)]"
                    >
                        <i className="bi bi-plus-lg" aria-hidden="true" />
                        Novo empreendimento
                    </Link>
                </div>
            ) : null}

            <DashboardSummary dados={dados} />

            <section className="grid gap-5" aria-labelledby="home-empreendimentos-titulo">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--lp-border-soft)] pb-4">
                    <div>
                        <h2
                            id="home-empreendimentos-titulo"
                            className="m-0 font-[var(--font-luxury-display)] text-xl font-semibold tracking-[-0.015em] text-[var(--lp-text-primary)]"
                        >
                            Empreendimentos da empresa
                        </h2>
                        <p className="mt-1 text-sm text-[var(--lp-text-muted)]">
                            Selecione uma obra para abrir sua visão geral resumida e acompanhar os indicadores.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative min-w-[220px] flex-1 sm:w-64 sm:flex-none">
                            <i
                                className="bi bi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[var(--lp-text-subtle)]"
                                aria-hidden="true"
                            />
                            <input
                                type="search"
                                value={busca}
                                onChange={(e) => setBusca(e.target.value)}
                                placeholder="Buscar obra ou endereço..."
                                aria-label="Buscar empreendimentos"
                                className="!min-h-9 !rounded-lg !border-[var(--lp-border)] !bg-[var(--lp-surface)] !pl-8 !pr-3 text-sm text-[var(--lp-text-primary)]"
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por status">
                            {FILTROS_STATUS.map((item) => {
                                const ativo = filtroStatus === item.valor;
                                return (
                                    <button
                                        key={item.valor}
                                        type="button"
                                        onClick={() => setFiltroStatus(item.valor)}
                                        aria-pressed={ativo}
                                        className={cn(
                                            "cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                                            ativo
                                                ? "border-[var(--lp-gold-border)] bg-[var(--lp-gold-soft)] text-[var(--lp-gold-text)]"
                                                : "border-[var(--lp-border)] bg-[var(--lp-surface)] text-[var(--lp-text-muted)] hover:border-[var(--lp-gold-border)] hover:text-[var(--lp-text-primary)]",
                                        )}
                                    >
                                        {item.rotulo}
                                    </button>
                                );
                            })}
                        </div>

                        <div
                            role="group"
                            aria-label="Modo de visualização do portfólio"
                            className="inline-flex items-center rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] p-0.5"
                        >
                            <button
                                type="button"
                                aria-pressed={modoPortfolio === "cards"}
                                onClick={() => setModoPortfolio("cards")}
                                className={cn(
                                    "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                                    modoPortfolio === "cards"
                                        ? "bg-[var(--lp-gold)] font-semibold text-[var(--lp-btn-gold-text)]"
                                        : "text-[var(--lp-text-muted)] hover:text-[var(--lp-text-primary)]",
                                )}
                            >
                                Cards
                            </button>
                            <button
                                type="button"
                                aria-pressed={modoPortfolio === "painel"}
                                onClick={() => setModoPortfolio("painel")}
                                className={cn(
                                    "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                                    modoPortfolio === "painel"
                                        ? "bg-[var(--lp-gold)] font-semibold text-[var(--lp-btn-gold-text)]"
                                        : "text-[var(--lp-text-muted)] hover:text-[var(--lp-text-primary)]",
                                )}
                            >
                                Painel Consolidado
                            </button>
                        </div>
                    </div>
                </div>

                {dados.quantidadeDeObras > 0 && carregandoObras ? (
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
                        {[1, 2, 3].map((idx) => (
                            <div
                                key={idx}
                                className="overflow-hidden rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)]"
                            >
                                <div className="aspect-[16/10] animate-pulse bg-[var(--lp-surface-muted)]" />
                                <div className="space-y-3 p-5">
                                    <div className="h-4 w-1/3 animate-pulse rounded bg-[var(--lp-surface-muted)]" />
                                    <div className="h-5 w-2/3 animate-pulse rounded bg-[var(--lp-surface-muted)]" />
                                    <div className="h-2 w-full animate-pulse rounded bg-[var(--lp-surface-muted)]" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : erroObras ? (
                    <div
                        role="alert"
                        className="rounded-xl border border-[var(--lp-danger-border)] bg-[var(--lp-danger-bg)] p-5 text-sm font-medium text-[var(--lp-danger-text)]"
                    >
                        {erroObras}
                    </div>
                ) : empreendimentosFiltrados.length === 0 ? (
                    <div className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-8 text-center shadow-[var(--lp-card-shadow)]">
                        <p className="font-[var(--font-luxury-display)] text-base font-semibold text-[var(--lp-text-primary)]">
                            {empreendimentosAtivos.length === 0
                                ? "Nenhum empreendimento cadastrado ainda"
                                : "Nenhum empreendimento corresponde aos filtros"}
                        </p>
                        <p className="mt-1.5 text-sm text-[var(--lp-text-muted)]">
                            {empreendimentosAtivos.length === 0
                                ? "Cadastre o primeiro empreendimento para acompanhar o portfólio da empresa."
                                : "Limpe a busca ou troque o filtro de status para visualizar outras obras."}
                        </p>
                        {empreendimentosAtivos.length === 0 ? (
                            <Link
                                to="/admin/empreendimentos/novo"
                                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[var(--lp-gold)] px-4 py-2 text-sm font-semibold text-[var(--lp-btn-gold-text)] no-underline hover:bg-[var(--lp-gold-hover)]"
                            >
                                Cadastrar empreendimento
                            </Link>
                        ) : (
                            <button
                                type="button"
                                onClick={() => {
                                    setBusca("");
                                    setFiltroStatus("TODOS");
                                }}
                                className="mt-4 cursor-pointer rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] px-4 py-2 text-xs font-semibold text-[var(--lp-text-primary)] hover:border-[var(--lp-gold-border)]"
                            >
                                Limpar filtros
                            </button>
                        )}
                    </div>
                ) : modoPortfolio === "painel" ? (
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                        <CardAnalitico
                            titulo="Obras por Status do Portfólio"
                            fonte="Carteira Constructo"
                        >
                            <DonutCalloutSvg itens={dadosConsolidados.donutStatus} />
                        </CardAnalitico>

                        <CardAnalitico
                            titulo="Volume Medido por Empreendimento"
                            fonte="Módulo de Medições e Contratos"
                        >
                            <RankingLollipop itens={dadosConsolidados.rankingFinanceiro} />
                        </CardAnalitico>

                        <CardAnalitico
                            titulo="Comparativo de Avanço Físico (%)"
                            fonte="Engenharia e Campo"
                            className="lg:col-span-2"
                        >
                            <BarrasHorizontaisRanking
                                itens={dadosConsolidados.rankingAvanco}
                                legendaStatus={[
                                    { rotulo: "Concluído", cor: "#22C55E" },
                                    { rotulo: "Em execução", cor: "#F97316" },
                                    { rotulo: "Planejado / Outros", cor: "#D8B673" },
                                ]}
                            />
                        </CardAnalitico>

                        <CardAnalitico
                            titulo="Acesso Direto aos Painéis das Obras"
                            fonte="Portfólio da Incorporadora"
                            className="lg:col-span-2"
                        >
                            <div className="overflow-x-auto">
                                <table className="w-full border-collapse text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-[var(--lp-border)] text-[11px] uppercase tracking-wider text-[var(--lp-text-muted)]">
                                            <th className="py-2 pr-3 font-medium">Empreendimento</th>
                                            <th className="px-3 py-2 font-medium">Status</th>
                                            <th className="px-3 py-2 text-right font-medium">Físico</th>
                                            <th className="py-2 pl-3 text-right font-medium">Visões</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {empreendimentosFiltrados.map((obra) => {
                                            const p = enriquecimento[obra.id]?.progresso;
                                            const pct = Math.max(
                                                0,
                                                Math.min(100, Math.round(Number(p?.percentual_fisico ?? 0))),
                                            );
                                            return (
                                                <tr
                                                    key={obra.id}
                                                    className="border-b border-[var(--lp-border-soft)] last:border-b-0"
                                                >
                                                    <td className="py-2.5 pr-3 font-medium text-[var(--lp-text-primary)]">
                                                        {obra.nome}
                                                    </td>
                                                    <td className="px-3 py-2.5 text-[var(--lp-text-muted)]">
                                                        {obterRotuloStatus(obra.status)}
                                                    </td>
                                                    <td className="px-3 py-2.5 text-right tabular-nums text-[var(--lp-text-primary)]">
                                                        {pct}%
                                                    </td>
                                                    <td className="py-2.5 pl-3 text-right">
                                                        <div className="inline-flex items-center gap-2">
                                                            <Link
                                                                to={`/admin/empreendimentos/${obra.id}`}
                                                                className="text-[var(--lp-gold-text)] no-underline hover:underline"
                                                            >
                                                                Obra
                                                            </Link>
                                                            <Link
                                                                to={`/admin/empreendimentos/${obra.id}?visao=painel`}
                                                                className="text-[var(--lp-gold-text)] no-underline hover:underline"
                                                            >
                                                                Painel
                                                            </Link>
                                                            <Link
                                                                to={`/admin/empreendimentos/${obra.id}?visao=documentos`}
                                                                className="text-[var(--lp-gold-text)] no-underline hover:underline"
                                                            >
                                                                Documentos
                                                            </Link>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </CardAnalitico>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                        {empreendimentosFiltrados.map((obra) => {
                            const extra = enriquecimento[obra.id];
                            const fallbackFoto = resolverFotoEstagioAtualObra({
                                empreendimentoId: obra.id,
                            });
                            const fotoUrl = extra?.fotoUrl ?? fallbackFoto.url;
                            const origemFoto = extra?.origemFoto ?? fallbackFoto.origem;
                            const progresso = extra?.progresso;
                            const pctFisico = progresso
                                ? Math.max(
                                      0,
                                      Math.min(100, Math.round(Number(progresso.percentual_fisico) || 0)),
                                  )
                                : null;
                            const pctFinanceiro = progresso
                                ? Math.max(
                                      0,
                                      Math.min(100, Math.round(Number(progresso.percentual_financeiro) || 0)),
                                  )
                                : null;

                            return (
                                <Link
                                    key={obra.id}
                                    to={`/admin/empreendimentos/${obra.id}`}
                                    className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] text-left no-underline shadow-[var(--lp-card-shadow)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--lp-gold-border)] hover:bg-[var(--lp-surface-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)]"
                                >
                                    <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-[var(--lp-border-soft)] bg-[var(--lp-surface-muted)]">
                                        <img
                                            src={fotoUrl}
                                            alt={`Imagem atual de ${obra.nome}`}
                                            loading="lazy"
                                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                        />
                                        <div
                                            aria-hidden="true"
                                            className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#090B0E]/45 to-transparent"
                                        />
                                        <div className="absolute inset-x-3.5 top-3.5 flex items-center justify-between gap-2">
                                            <span className={obterClassesStatus(obra.status)}>
                                                <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                                                {obterRotuloStatus(obra.status)}
                                            </span>

                                            {origemFoto === "evidencia" ? (
                                                <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-[#0F1115]/80 px-2.5 py-0.5 text-[11px] font-medium text-[#D8B673] backdrop-blur-md">
                                                    <i className="bi bi-camera" aria-hidden="true" />
                                                    Estágio atual
                                                </span>
                                            ) : extra?.vitrine?.previsao_entrega ? (
                                                <span className="inline-flex items-center rounded-full border border-white/20 bg-[#0F1115]/80 px-2.5 py-0.5 text-[11px] font-medium text-white/90 backdrop-blur-md">
                                                    Entrega {extra.vitrine.previsao_entrega}
                                                </span>
                                            ) : null}
                                        </div>
                                    </div>

                                    <div className="flex flex-1 flex-col p-5">
                                        <div className="flex items-center justify-between gap-2 text-xs text-[var(--lp-text-muted)]">
                                            <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                                                <i className="bi bi-geo-alt shrink-0 text-[var(--lp-gold-text)]" aria-hidden="true" />
                                                <span className="truncate">
                                                    {extra?.vitrine?.cidade_uf ||
                                                        obra.endereco ||
                                                        "Localização não informada"}
                                                </span>
                                            </span>
                                            <span className="shrink-0 text-[11px]">
                                                {formatarDataEmpreendimento(obra.atualizado_em)}
                                            </span>
                                        </div>

                                        <h3 className="mt-2 font-[var(--font-luxury-display)] text-lg font-semibold leading-snug text-[var(--lp-text-primary)] transition-colors group-hover:text-[var(--lp-gold-text)]">
                                            {obra.nome}
                                        </h3>

                                        {obra.descricao ? (
                                            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--lp-text-muted)]">
                                                {obra.descricao}
                                            </p>
                                        ) : null}

                                        <div className="mt-auto pt-4">
                                            {pctFisico !== null ? (
                                                <div className="grid gap-2 rounded-xl border border-[var(--lp-border-soft)] bg-[var(--lp-surface-muted)] p-3">
                                                    <div className="flex items-center justify-between text-xs">
                                                        <span className="text-[var(--lp-text-muted)]">Avanço físico</span>
                                                        <span className="font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                                            {pctFisico}%
                                                        </span>
                                                    </div>
                                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--lp-border)]">
                                                        <div
                                                            className="h-full rounded-full bg-[var(--lp-gold)] transition-all duration-500"
                                                            style={{ width: `${pctFisico}%` }}
                                                        />
                                                    </div>
                                                    <div className="flex items-center justify-between text-[11px] text-[var(--lp-text-muted)]">
                                                        <span>Financeiro: {pctFinanceiro ?? 0}%</span>
                                                        {progresso && Number(progresso.valor_contratado) > 0 ? (
                                                            <span className="font-medium text-[var(--lp-text-body)]">
                                                                {formatarMoedaDecimal(progresso.valor_medido)}
                                                            </span>
                                                        ) : null}
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="rounded-xl border border-[var(--lp-border-soft)] bg-[var(--lp-surface-muted)] px-3 py-2.5 text-xs text-[var(--lp-text-muted)]">
                                                    Clique para abrir a visão geral e os indicadores desta obra
                                                </div>
                                            )}

                                            <div className="mt-3.5 flex items-center justify-between border-t border-[var(--lp-border-soft)] pt-3 text-xs font-semibold text-[var(--lp-gold-text)]">
                                                <span>Abrir visão geral</span>
                                                <span
                                                    aria-hidden="true"
                                                    className="transition-transform duration-200 group-hover:translate-x-1"
                                                >
                                                    →
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                )}
            </section>
        </div>
    );
}
