import { useMemo, useState } from "react";

import type { EvidenciaDossie } from "../../../../features/contratos/contratos.service";
import { resolverFotoEstagioAtualObra } from "../../../../features/empreendimentos/resolverFotoEstagioObra";
import { ehUrlImagem, resolverUrlEvidencia } from "../../../../features/evidencias/evidencias.service";
import { cn } from "../../../../utils/classes";
import { formatarDataCaptura } from "../../../evidencias/evidenciaFormatters";

type DossieAnexoFotograficoProps = {
    empreendimentoId?: number;
    evidencias: EvidenciaDossie[];
    competencia: string;
    evidenciasForaEscopoCount?: number;
    evidenciasObraGaleria?: EvidenciaDossie[];
    capaUrl?: string | null;
};

export default function DossieAnexoFotografico({
    empreendimentoId = 0,
    evidencias,
    competencia,
    evidenciasForaEscopoCount = 0,
    evidenciasObraGaleria = [],
    capaUrl = null,
}: DossieAnexoFotograficoProps) {
    const [etapaFiltro, setEtapaFiltro] = useState<string>("TODAS");
    const [somenteCompetencia, setSomenteCompetencia] = useState(false);
    const [selecionada, setSelecionada] = useState<EvidenciaDossie | null>(null);
    const [urlsComFalha, setUrlsComFalha] = useState<Record<string | number, boolean>>({});

    const galeriaImagem = useMemo(
        () =>
            evidenciasObraGaleria
                .filter((ev) => Boolean(ev.arquivo_url) && ehUrlImagem(ev.arquivo_url))
                .slice(0, 6),
        [evidenciasObraGaleria],
    );
    const fotoFallback = useMemo(
        () => resolverFotoEstagioAtualObra({ empreendimentoId, capaUrl }),
        [capaUrl, empreendimentoId],
    );

    const etapasDisponiveis = useMemo(
        () => [...new Set(evidencias.map((ev) => ev.etapa_nome))],
        [evidencias],
    );

    const evidenciasVisiveis = useMemo(
        () =>
            evidencias.filter((ev) => {
                if (etapaFiltro !== "TODAS" && ev.etapa_nome !== etapaFiltro) return false;
                if (somenteCompetencia && !ev.na_competencia) return false;
                return true;
            }),
        [etapaFiltro, evidencias, somenteCompetencia],
    );

    return (
        <section
            aria-labelledby="dossie-fotos-titulo"
            className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-5 shadow-[var(--lp-card-shadow)]"
        >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--lp-border-soft)] pb-4">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--lp-gold-text)]">
                        Anexo Fotográfico Comprobatório
                    </p>
                    <h3
                        id="dossie-fotos-titulo"
                        className="mt-0.5 font-[var(--font-luxury-display)] text-lg font-semibold text-[var(--lp-text-primary)]"
                    >
                        Evidências de campo vinculadas ({evidenciasVisiveis.length} de {evidencias.length})
                    </h3>
                    <p className="mt-1 text-xs text-[var(--lp-text-muted)]">
                        Registros datados, georreferenciados por local da obra e associados aos marcos das etapas medidas.
                    </p>
                </div>

                {evidencias.length > 0 && (
                    <div className="print:hidden flex flex-wrap items-center gap-2">
                        <select
                            aria-label="Filtrar fotos por macroetapa"
                            value={etapaFiltro}
                            onChange={(e) => setEtapaFiltro(e.target.value)}
                            className="h-8 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] px-2.5 text-xs text-[var(--lp-text-primary)]"
                        >
                            <option value="TODAS">Todas as etapas</option>
                            {etapasDisponiveis.map((nome) => (
                                <option key={nome} value={nome}>
                                    {nome}
                                </option>
                            ))}
                        </select>

                        <button
                            type="button"
                            aria-pressed={somenteCompetencia}
                            onClick={() => setSomenteCompetencia((v) => !v)}
                            className={cn(
                                "cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                                somenteCompetencia
                                    ? "border-[var(--lp-gold-border)] bg-[var(--lp-gold-soft)] text-[var(--lp-gold-text)]"
                                    : "border-[var(--lp-border)] bg-[var(--lp-surface-muted)] text-[var(--lp-text-muted)]",
                            )}
                        >
                            Somente {competencia}
                        </button>
                    </div>
                )}
            </div>

            {evidenciasVisiveis.length === 0 ? (
                <div className="space-y-4 py-6">
                    <div className="text-center text-xs text-[var(--lp-text-muted)]">
                        {evidencias.length === 0
                            ? "Nenhuma evidência fotográfica vinculada às macroetapas deste contrato."
                            : "Nenhuma evidência encontrada para os filtros selecionados."}
                        {evidenciasForaEscopoCount > 0 ? (
                            <p className="mt-1 text-[11px] text-[#F59E0B]">
                                Existem {evidenciasForaEscopoCount} registro(s) em outras etapas da obra
                                não contabilizados no lastro por não pertencerem ao escopo medido.
                            </p>
                        ) : null}
                    </div>

                    {evidencias.length === 0 && (
                        <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-amber-400">
                                Panorama visual da obra (fora do escopo desta etapa)
                            </p>
                            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {galeriaImagem.length > 0 ? (
                                    galeriaImagem.map((ev) => {
                                        const chaveErro = `galeria-${ev.id}`;
                                        return (
                                            <button
                                                key={ev.id}
                                                type="button"
                                                onClick={() => setSelecionada(ev)}
                                                className="group cursor-pointer overflow-hidden rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] text-left"
                                            >
                                                <div className="relative aspect-[16/10] w-full overflow-hidden bg-black/20">
                                                    {urlsComFalha[chaveErro] ? (
                                                        <div className="flex h-full w-full flex-col items-center justify-center bg-rose-950/30 p-3 text-center text-[11px] text-rose-300">
                                                            <i className="bi bi-image-alt mb-1 text-lg" aria-hidden="true" />
                                                            <span>Falha ao carregar imagem no navegador</span>
                                                        </div>
                                                    ) : (
                                                        <img
                                                            src={resolverUrlEvidencia(ev.arquivo_url)}
                                                            crossOrigin="anonymous"
                                                            alt={`${ev.etapa_nome} — ${ev.marco_nome}`}
                                                            loading="lazy"
                                                            onError={() =>
                                                                setUrlsComFalha((prev) => ({
                                                                    ...prev,
                                                                    [chaveErro]: true,
                                                                }))
                                                            }
                                                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                        />
                                                    )}
                                                </div>
                                                <div className="p-2.5 text-[11px]">
                                                    <p className="truncate font-semibold text-[var(--lp-text-primary)]">
                                                        {ev.etapa_nome} &middot; {ev.marco_nome}
                                                    </p>
                                                    <p className="mt-0.5 truncate text-[10px] text-[var(--lp-text-muted)]">
                                                        {ev.local_nome} &middot; {formatarDataCaptura(ev.capturado_em)}
                                                    </p>
                                                </div>
                                            </button>
                                        );
                                    })
                                ) : (
                                    <div className="overflow-hidden rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-muted)]">
                                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-black/20">
                                            {urlsComFalha["fallback-capa"] ? (
                                                <div className="flex h-full w-full flex-col items-center justify-center bg-rose-950/30 p-3 text-center text-[11px] text-rose-300">
                                                    <i className="bi bi-image-alt mb-1 text-lg" aria-hidden="true" />
                                                    <span>Falha ao carregar imagem no navegador</span>
                                                </div>
                                            ) : (
                                                <img
                                                    src={fotoFallback.url}
                                                    crossOrigin="anonymous"
                                                    alt="Imagem representativa da obra"
                                                    loading="lazy"
                                                    onError={() =>
                                                        setUrlsComFalha((prev) => ({
                                                            ...prev,
                                                            "fallback-capa": true,
                                                        }))
                                                    }
                                                    className="h-full w-full object-cover"
                                                />
                                            )}
                                        </div>
                                        <div className="p-2.5 text-[11px]">
                                            <p className="font-semibold text-[var(--lp-text-primary)]">
                                                Imagem representativa do empreendimento
                                            </p>
                                            <p className="mt-0.5 text-[10px] text-[var(--lp-text-muted)]">
                                                {fotoFallback.origem === "capa"
                                                    ? "Capa cadastrada na ficha da obra"
                                                    : "Ilustração do estágio atual da obra"}
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            ) : (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {evidenciasVisiveis.map((ev, index) => (
                        <article
                            key={ev.id}
                            className="flex flex-col overflow-hidden rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] break-inside-avoid"
                        >
                            <button
                                type="button"
                                onClick={() => setSelecionada(ev)}
                                className="group relative aspect-[16/10] w-full cursor-pointer overflow-hidden border-b border-[var(--lp-border-soft)] bg-black/20 p-0 text-left"
                            >
                                {urlsComFalha[ev.id] ? (
                                    <div className="flex h-full w-full flex-col items-center justify-center bg-rose-950/30 p-3 text-center text-[11px] text-rose-300">
                                        <i className="bi bi-image-alt mb-1 text-lg" aria-hidden="true" />
                                        <span>Falha ao carregar imagem no navegador</span>
                                    </div>
                                ) : (
                                    <img
                                        src={resolverUrlEvidencia(ev.arquivo_url)}
                                        crossOrigin="anonymous"
                                        alt={`Foto ${index + 1}: ${ev.marco_nome} — ${ev.local_nome}`}
                                        loading="lazy"
                                        onError={() =>
                                            setUrlsComFalha((prev) => ({ ...prev, [ev.id]: true }))
                                        }
                                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                    />
                                )}
                                <div className="absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-2">
                                    <span className="rounded-full bg-black/70 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
                                        Foto #{index + 1} · {ev.etapa_nome}
                                    </span>
                                    {ev.na_competencia && (
                                        <span className="rounded-full bg-[#16A34A]/90 px-2 py-0.5 text-[10px] font-semibold text-white">
                                            Na competência
                                        </span>
                                    )}
                                </div>
                            </button>

                            <div className="flex flex-1 flex-col justify-between gap-2 p-3.5 text-xs">
                                <div>
                                    <p className="font-semibold text-[var(--lp-text-primary)]">
                                        {ev.marco_nome}
                                    </p>
                                    <p className="mt-0.5 text-[11px] font-medium text-[var(--lp-gold-text)]">
                                        {ev.local_nome} ({ev.local_tipo})
                                    </p>
                                    {ev.item_protocolo_nome && (
                                        <p className="mt-1 text-[11px] text-[#22C55E]">
                                            <i className="bi bi-check2-circle mr-1" aria-hidden="true" />
                                            Item: {ev.item_protocolo_nome}
                                        </p>
                                    )}
                                    <p className="mt-2 line-clamp-3 text-[11px] leading-relaxed text-[var(--lp-text-body)]">
                                        {ev.descricao_tecnica || "Registro técnico de inspeção em obra."}
                                    </p>
                                </div>

                                <div className="flex items-center justify-between border-t border-[var(--lp-border-soft)] pt-2 text-[10px] text-[var(--lp-text-muted)]">
                                    <span>{ev.responsavel_nome}</span>
                                    <span>{formatarDataCaptura(ev.capturado_em)}</span>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            )}

            {selecionada && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={`${selecionada.marco_nome} — ${selecionada.local_nome}`}
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) setSelecionada(null);
                    }}
                    className="print:hidden fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
                >
                    <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] shadow-2xl">
                        <div className="flex items-start justify-between gap-3 border-b border-[var(--lp-border-soft)] px-5 py-3.5">
                            <div>
                                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--lp-gold-text)]">
                                    {selecionada.etapa_nome} &middot; {selecionada.local_nome}
                                </p>
                                <h4 className="mt-0.5 text-base font-semibold text-[var(--lp-text-primary)]">
                                    {selecionada.marco_nome}
                                </h4>
                            </div>
                            <button
                                type="button"
                                aria-label="Fechar foto"
                                onClick={() => setSelecionada(null)}
                                className="cursor-pointer rounded-lg p-1.5 text-[var(--lp-text-muted)] hover:bg-[var(--lp-surface-hover)] hover:text-[var(--lp-text-primary)]"
                            >
                                <i className="bi bi-x-lg text-sm" aria-hidden="true" />
                            </button>
                        </div>
                        <div className="bg-black/40">
                            <img
                                src={resolverUrlEvidencia(selecionada.arquivo_url)}
                                alt={selecionada.marco_nome}
                                className="max-h-[60dvh] w-full object-contain"
                            />
                        </div>
                        <div className="grid gap-2 p-5 text-xs">
                            <p className="leading-relaxed text-[var(--lp-text-body)]">
                                {selecionada.descricao_tecnica || "Sem descrição técnica complementar."}
                            </p>
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--lp-border-soft)] pt-3 text-[11px] text-[var(--lp-text-muted)]">
                                <span>Responsável: {selecionada.responsavel_nome}</span>
                                <span>Capturada em {formatarDataCaptura(selecionada.capturado_em)}</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
