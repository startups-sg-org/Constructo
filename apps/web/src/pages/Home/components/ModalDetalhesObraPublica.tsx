import { useEffect } from "react";
import type { EmpreendimentoVitrine } from "../../../features/vitrine/vitrine.service";
import { IconeEscudoCheckDourado, IconePinDourado } from "./LuxuryIcons";
import {
    clampPercentual,
    formatarAreaM2,
    formatarBadgeStatusObra,
    resolverImagemCapaObra,
} from "./vitrineFormatters";

interface ModalDetalhesObraPublicaProps {
    obra: EmpreendimentoVitrine | null;
    onFechar: () => void;
    onContatarConstrutora: (obra: EmpreendimentoVitrine) => void;
}

export default function ModalDetalhesObraPublica({
    obra,
    onFechar,
    onContatarConstrutora,
}: ModalDetalhesObraPublicaProps) {
    useEffect(() => {
        if (!obra) return;
        function onKeyDown(e: KeyboardEvent) {
            if (e.key === "Escape") onFechar();
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [obra, onFechar]);

    if (!obra) return null;

    const percentual = clampPercentual(obra.percentual_fisico);

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--lp-backdrop)] p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-obra-titulo"
            onClick={(e) => {
                if (e.target === e.currentTarget) onFechar();
            }}
        >
            <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] shadow-[var(--lp-dropdown-shadow)]">
                {/* Capa arquitetônica em destaque */}
                <div className="relative h-60 w-full overflow-hidden border-b border-[var(--lp-border-soft)] bg-[var(--lp-surface-muted)] sm:h-72">
                    <img
                        src={resolverImagemCapaObra(obra.capa_url)}
                        alt={`Imagem de ${obra.nome}`}
                        className="h-full w-full object-cover"
                    />
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#0F1115]/40 to-transparent"
                    />

                    <div className="absolute inset-x-5 top-5 flex items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-2 rounded-full border border-[#262A34] bg-[#0F1115]/85 px-3 py-1 text-xs font-medium text-[#F5F5F7] backdrop-blur-md">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#C5A059]" />
                                {formatarBadgeStatusObra(obra)}
                            </span>

                            {obra.auditoria_em_dia ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C5A059]/40 bg-[#0F1115]/85 px-3 py-1 text-xs font-medium text-[#D8B673] backdrop-blur-md">
                                    <IconeEscudoCheckDourado className="h-3.5 w-3.5 text-[#C5A059]" />
                                    Auditoria em dia
                                </span>
                            ) : null}
                        </div>

                        <button
                            type="button"
                            onClick={onFechar}
                            aria-label="Fechar detalhes do empreendimento"
                            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#262A34] bg-[#0F1115]/85 text-[#F5F5F7] backdrop-blur-md transition-colors hover:border-[#C5A059] hover:text-[#D8B673] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5A059]"
                        >
                            ✕
                        </button>
                    </div>
                </div>

                {/* Corpo estruturado */}
                <div className="space-y-6 p-6 sm:p-8">
                    {/* Bloco institucional */}
                    <div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--lp-text-muted)]">
                            <span className="font-medium text-[var(--lp-gold-text)]">
                                {obra.construtora_nome}
                            </span>
                            {obra.cidade_uf ? (
                                <span className="inline-flex items-center gap-1">
                                    <IconePinDourado className="h-3.5 w-3.5 text-[var(--lp-text-muted)]" />
                                    {obra.cidade_uf}
                                </span>
                            ) : null}
                        </div>

                        <h2
                            id="modal-obra-titulo"
                            className="mt-2 font-[var(--font-luxury-display)] text-2xl font-semibold tracking-[-0.02em] text-[var(--lp-text-primary)] sm:text-[26px]"
                        >
                            {obra.nome}
                        </h2>

                        {obra.endereco ? (
                            <p className="mt-1 text-xs text-[var(--lp-text-muted)]">{obra.endereco}</p>
                        ) : null}

                        {obra.descricao ? (
                            <p className="mt-4 text-sm leading-[1.65] text-[var(--lp-text-body)]">
                                {obra.descricao}
                            </p>
                        ) : null}
                    </div>

                    {/* Progresso físico registrado em destaque */}
                    <div className="rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <p className="text-xs font-medium text-[var(--lp-text-muted)]">
                                    Avanço físico registrado
                                </p>
                                <p className="mt-1 text-sm font-medium text-[var(--lp-text-primary)]">
                                    {obra.etapa_atual ||
                                        "Acompanhamento de etapas e marcos ativo"}
                                </p>
                            </div>
                            <span className="font-[var(--font-luxury-display)] text-2xl font-semibold tabular-nums text-[var(--lp-gold-text)]">
                                {percentual}%
                            </span>
                        </div>

                        <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-[var(--lp-border)]">
                            <div
                                className="h-full rounded-full bg-[var(--lp-gold)] transition-all duration-500"
                                style={{ width: `${percentual}%` }}
                            />
                        </div>

                        {obra.previsao_entrega ? (
                            <p className="mt-3 text-xs text-[var(--lp-text-muted)]">
                                Previsão oficial de entrega:{" "}
                                <span className="font-medium text-[var(--lp-text-primary)]">
                                    {obra.previsao_entrega}
                                </span>
                            </p>
                        ) : null}
                    </div>

                    {/* Métricas técnicas separadas */}
                    <div>
                        <h3 className="text-xs font-medium text-[var(--lp-text-muted)]">
                            Ficha técnica do empreendimento
                        </h3>
                        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                            <div className="rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] p-3.5">
                                <dt className="text-xs text-[var(--lp-text-muted)]">Tipologia</dt>
                                <dd className="mt-1 text-sm font-medium text-[var(--lp-text-primary)]">
                                    {obra.tipologia || "Empreendimento"}
                                </dd>
                            </div>
                            <div className="rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] p-3.5">
                                <dt className="text-xs text-[var(--lp-text-muted)]">Área total</dt>
                                <dd className="mt-1 text-sm font-medium tabular-nums text-[var(--lp-text-primary)]">
                                    {formatarAreaM2(obra.area_total_m2)}
                                </dd>
                            </div>
                            <div className="rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] p-3.5">
                                <dt className="text-xs text-[var(--lp-text-muted)]">Torres</dt>
                                <dd className="mt-1 text-sm font-medium tabular-nums text-[var(--lp-text-primary)]">
                                    {obra.total_torres ?? "—"}
                                </dd>
                            </div>
                            <div className="rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] p-3.5">
                                <dt className="text-xs text-[var(--lp-text-muted)]">Pavimentos</dt>
                                <dd className="mt-1 text-sm font-medium tabular-nums text-[var(--lp-text-primary)]">
                                    {obra.total_pavimentos ?? "—"}
                                </dd>
                            </div>
                            <div className="col-span-2 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] p-3.5 sm:col-span-1">
                                <dt className="text-xs text-[var(--lp-text-muted)]">Unidades</dt>
                                <dd className="mt-1 text-sm font-medium tabular-nums text-[var(--lp-text-primary)]">
                                    {obra.total_unidades ?? "—"}
                                </dd>
                            </div>
                        </dl>
                    </div>

                    {/* Rodapé de contato comercial */}
                    <div className="flex flex-col justify-between gap-4 border-t border-[var(--lp-border)] pt-5 sm:flex-row sm:items-center">
                        <div className="text-xs text-[var(--lp-text-muted)]">
                            {obra.contato_comercial ? (
                                <>
                                    Canal direto da construtora:{" "}
                                    <span className="font-medium text-[var(--lp-text-primary)]">
                                        {obra.contato_comercial}
                                    </span>
                                </>
                            ) : (
                                "Atendimento comercial intermediado pelo Constructo."
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={() => onContatarConstrutora(obra)}
                            className="cursor-pointer rounded-xl bg-[var(--lp-gold)] px-5 py-3 text-sm font-semibold text-[var(--lp-btn-gold-text)] transition-colors hover:bg-[var(--lp-gold-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)]"
                        >
                            Tenho interesse neste empreendimento
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
