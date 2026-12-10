import { useEffect, useState, type FormEvent } from "react";
import { Link, useLoaderData, useRevalidator, useSearchParams } from "react-router-dom";

import { FeedbackBanner } from "../../../../componentes/ui";
import { PROGRESS_UPDATED_EVENT } from "../../../../componentes/ProgressOverview/ProgressOverview";
import type { carregarDossieBoletim } from "../../../../features/contratos/contratos.loader";
import {
    aprovarBoletimMedicao,
    enviarBoletimParaAnalise,
    faturarBoletimMedicao,
    formatarCnpj,
    formatarMoedaDecimal,
    type StatusBoletim,
} from "../../../../features/contratos/contratos.service";
import { resolverUrlEvidencia } from "../../../../features/evidencias/evidencias.service";
import {
    formatarCompetenciaMMYYYY,
    ROTULOS_CATEGORIA_DRE,
    type CategoriaDre,
} from "../../../../features/financeiro/financeiro.service";
import { buildDossieBoletimReport } from "../../../../features/relatorios/constructoReports";
import { useGeradorRelatorioPdf } from "../../../../features/relatorios/pdfGenerator";
import { ApiError } from "../../../../services/api";
import { cn } from "../../../../utils/classes";
import { formatarDataCaptura } from "../../../evidencias/evidenciaFormatters";
import { formatarDataEmpreendimento } from "../empreendimentoFormatters";
import DossieAnexoFotografico from "./DossieAnexoFotografico";
import DossieGraficos from "./DossieGraficos";

const ROTULOS_STATUS: Record<StatusBoletim, string> = {
    RASCUNHO: "Rascunho",
    EM_ANALISE: "Em análise técnica",
    APROVADO: "Aprovado",
    FATURADO: "Faturado",
    ESTORNADO: "Estornado",
};

const CLASSES_STATUS: Record<StatusBoletim, string> = {
    RASCUNHO: "ds-status ds-status--neutro",
    EM_ANALISE: "ds-status ds-status--alerta",
    APROVADO: "ds-status ds-status--sucesso",
    FATURADO: "ds-status ds-status--informativo",
    ESTORNADO: "ds-status ds-status--neutro",
};

export default function DossieBoletimMedicao() {
    const { empreendimentoId, contratoId, boletimId, dossie } =
        useLoaderData<typeof carregarDossieBoletim>();
    const [searchParams, setSearchParams] = useSearchParams();
    const revalidator = useRevalidator();

    const [ocupado, setOcupado] = useState(false);
    const [erro, setErro] = useState<string | null>(null);
    const [sucesso, setSucesso] = useState<string | null>(null);
    const [parecerGestor, setParecerGestor] = useState("");
    const [mostrarFormFaturar, setMostrarFormFaturar] = useState(false);
    const [numeroNf, setNumeroNf] = useState("");
    const { gerando: gerandoPdf, erroPdf, baixarPdf } = useGeradorRelatorioPdf();

    const {
        empreendimento,
        contrato,
        boletim,
        itens,
        aditivos,
        macroetapas_lastro,
        protocolos_conformidade,
        evidencias,
        lancamentos_financeiros,
        historico_eventos,
        analise_auditoria,
    } = dossie;

    // Dispara impressão caso usuário tenha clicado em "Baixar" diretamente da Biblioteca
    useEffect(() => {
        if (searchParams.get("imprimir") !== "1") return;
        const timer = window.setTimeout(() => {
            window.print();
            const proximo = new URLSearchParams(searchParams);
            proximo.delete("imprimir");
            setSearchParams(proximo, { replace: true });
        }, 250);
        return () => window.clearTimeout(timer);
    }, [searchParams, setSearchParams]);

    async function executarAcao(acao: () => Promise<unknown>, mensagemSucesso: string) {
        setErro(null);
        setSucesso(null);
        setOcupado(true);
        try {
            await acao();
            await revalidator.revalidate();
            window.dispatchEvent(new Event(PROGRESS_UPDATED_EVENT));
            setSucesso(mensagemSucesso);
        } catch (err) {
            setErro(
                err instanceof ApiError && err.message
                    ? err.message
                    : "Não foi possível atualizar a situação do boletim.",
            );
        } finally {
            setOcupado(false);
        }
    }

    async function aoFaturar(evento: FormEvent) {
        evento.preventDefault();
        if (!numeroNf.trim()) return;
        await executarAcao(async () => {
            await faturarBoletimMedicao(contratoId, boletimId, numeroNf.trim());
            setMostrarFormFaturar(false);
            setNumeroNf("");
        }, `Nota Fiscal ${numeroNf.trim()} vinculada com sucesso.`);
    }

    const pctContratoNum = Math.max(
        0,
        Math.min(100, Math.round(Number(contrato.percentual_executado) || 0)),
    );
    const numBoletimFormatado = String(boletim.numero_sequencial).padStart(2, "0");

    return (
        <article className="grid gap-6 pb-16 text-[var(--lp-text-primary)]">
            {/* Barra de Navegação e Ações do Dossiê (oculta na impressão PDF) */}
            <div className="print:hidden flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] px-5 py-3 shadow-[var(--lp-card-shadow)]">
                <div className="flex flex-wrap items-center gap-3">
                    <Link
                        to={`/admin/empreendimentos/${empreendimentoId}/contratos`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] px-3 py-1.5 text-xs font-medium text-[var(--lp-text-primary)] no-underline hover:border-[var(--lp-gold-border)]"
                    >
                        <i className="bi bi-arrow-left" aria-hidden="true" />
                        Voltar para Contratos
                    </Link>
                    <Link
                        to={`/admin/empreendimentos/${empreendimentoId}?visao=documentos`}
                        className="text-xs font-medium text-[var(--lp-text-muted)] no-underline hover:text-[var(--lp-gold-text)]"
                    >
                        Biblioteca de documentos
                    </Link>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        disabled={gerandoPdf}
                        onClick={() =>
                            void baixarPdf(
                                () => buildDossieBoletimReport(dossie, { parecerGestor }),
                                {
                                    coverPhotoUrl: evidencias[0]
                                        ? resolverUrlEvidencia(evidencias[0].arquivo_url)
                                        : undefined,
                                },
                            )
                        }
                        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-[#DC2626] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:cursor-wait disabled:opacity-65"
                    >
                        <i className="bi bi-file-earmark-pdf" aria-hidden="true" />
                        {gerandoPdf ? "Gerando PDF..." : "Baixar Dossiê (PDF)"}
                    </button>
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] px-3 text-xs font-medium text-[var(--lp-text-primary)] transition-colors hover:border-[var(--lp-gold-border)]"
                    >
                        <i className="bi bi-printer" aria-hidden="true" />
                        Imprimir
                    </button>
                    {erroPdf ? (
                        <span className="text-xs font-medium text-rose-500">{erroPdf}</span>
                    ) : null}

                    {boletim.status === "RASCUNHO" && itens.length > 0 && (
                        <button
                            type="button"
                            disabled={ocupado}
                            onClick={() =>
                                executarAcao(
                                    () => enviarBoletimParaAnalise(contratoId, boletimId),
                                    "Boletim enviado para análise técnica.",
                                )
                            }
                            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] px-3.5 text-xs font-semibold text-[var(--lp-text-primary)] hover:border-[var(--lp-gold-border)]"
                        >
                            Enviar para análise
                        </button>
                    )}

                    {boletim.status === "EM_ANALISE" && (
                        <button
                            type="button"
                            disabled={ocupado}
                            onClick={() =>
                                executarAcao(
                                    () => aprovarBoletimMedicao(contratoId, boletimId),
                                    `Boletim de Medição Nº ${numBoletimFormatado} aprovado com sucesso.`,
                                )
                            }
                            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-[#16A34A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#15803D]"
                        >
                            <i className="bi bi-check2-circle" aria-hidden="true" />
                            Aprovar Medição
                        </button>
                    )}

                    {boletim.status === "APROVADO" && (
                        <button
                            type="button"
                            disabled={ocupado}
                            onClick={() => setMostrarFormFaturar((v) => !v)}
                            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-[var(--lp-gold)] px-4 text-xs font-semibold text-[var(--lp-btn-gold-text)]"
                        >
                            <i className="bi bi-receipt" aria-hidden="true" />
                            Faturar (Nota Fiscal)
                        </button>
                    )}
                </div>
            </div>

            {erro && <FeedbackBanner variant="error" message={erro} />}
            {sucesso && <FeedbackBanner variant="success" message={sucesso} />}

            {mostrarFormFaturar && (
                <form
                    onSubmit={aoFaturar}
                    className="print:hidden flex flex-wrap items-end gap-3 rounded-2xl border border-[var(--lp-gold-border)] bg-[var(--lp-gold-soft)] p-4"
                >
                    <label className="grid gap-1 text-xs font-medium text-[var(--lp-text-primary)]">
                        Número da Nota Fiscal / Documento Fiscal
                        <input
                            type="text"
                            value={numeroNf}
                            onChange={(e) => setNumeroNf(e.target.value)}
                            placeholder="Ex.: NF-00458"
                            required
                            className="h-9 w-56 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] px-3 text-xs text-[var(--lp-text-primary)]"
                        />
                    </label>
                    <button
                        type="submit"
                        disabled={ocupado}
                        className="h-9 cursor-pointer rounded-lg bg-[var(--lp-gold)] px-4 text-xs font-semibold text-[var(--lp-btn-gold-text)]"
                    >
                        Confirmar Faturamento
                    </button>
                    <button
                        type="button"
                        onClick={() => setMostrarFormFaturar(false)}
                        className="h-9 cursor-pointer rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] px-3 text-xs text-[var(--lp-text-muted)]"
                    >
                        Cancelar
                    </button>
                </form>
            )}

            {/* 1. Cabeçalho Executivo Institucional (Estilo Laudo Oficial) */}
            <header className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-6 shadow-[var(--lp-card-shadow)] break-inside-avoid">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--lp-border-soft)] pb-5">
                    <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--lp-gold-text)]">
                            Dossiê Técnico &amp; Financeiro de Medição · {empreendimento.nome}
                        </p>
                        <h2 className="mt-1 font-[var(--font-luxury-display)] text-2xl font-semibold tracking-[-0.02em] text-[var(--lp-text-primary)] sm:text-3xl">
                            Boletim de Medição Nº {numBoletimFormatado} &mdash;{" "}
                            {formatarCompetenciaMMYYYY(boletim.competencia)}
                        </h2>
                        <p className="mt-1.5 text-xs text-[var(--lp-text-muted)]">
                            Contrato: <strong className="text-[var(--lp-text-primary)]">{contrato.objeto}</strong>
                            {empreendimento.endereco ? ` · ${empreendimento.endereco}` : ""}
                        </p>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                        <span className={CLASSES_STATUS[boletim.status]}>
                            {ROTULOS_STATUS[boletim.status]}
                        </span>
                        <div className="text-right text-[11px] text-[var(--lp-text-muted)]">
                            <p>Abertura: {formatarDataEmpreendimento(boletim.criado_em)}</p>
                            {boletim.aprovado_em && (
                                <p>Aprovado em: {formatarDataCaptura(boletim.aprovado_em)}</p>
                            )}
                            {boletim.faturado_em && (
                                <p>
                                    Faturado em: {formatarDataCaptura(boletim.faturado_em)}
                                    {boletim.numero_nota_fiscal ? ` · ${boletim.numero_nota_fiscal}` : ""}
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-[var(--lp-border-soft)] bg-[var(--lp-surface-muted)] p-4">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--lp-text-muted)]">
                            Contratante (Incorporadora)
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[var(--lp-text-primary)]">
                            {contrato.contratante.razao_social}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--lp-text-muted)]">
                            {contrato.contratante.nome_fantasia} &middot; CNPJ: {formatarCnpj(contrato.contratante.cnpj)}
                        </p>
                        <p className="mt-1 text-[11px] text-[var(--lp-text-muted)]">
                            {contrato.contratante.email} &middot; {contrato.contratante.telefone}
                        </p>
                    </div>

                    <div className="rounded-xl border border-[var(--lp-border-soft)] bg-[var(--lp-surface-muted)] p-4">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--lp-text-muted)]">
                            Contratada (Executora)
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[var(--lp-text-primary)]">
                            {contrato.contratado.razao_social}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--lp-text-muted)]">
                            {contrato.contratado.nome_fantasia} &middot; CNPJ: {formatarCnpj(contrato.contratado.cnpj)}
                        </p>
                        <p className="mt-1 text-[11px] text-[var(--lp-text-muted)]">
                            {contrato.contratado.email} &middot; {contrato.contratado.telefone}
                        </p>
                    </div>
                </div>
            </header>

            {/* 2. Resumo Numérico & Saldo Global do Contrato */}
            <section className="grid gap-4 break-inside-avoid" aria-label="Resumo financeiro do boletim">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    <CardKpiDossie
                        rotulo="Valor Bruto Medido"
                        valor={formatarMoedaDecimal(boletim.valor_bruto)}
                        detalhe={`BDI padrão ${contrato.bdi_padrao}%`}
                    />
                    <CardKpiDossie
                        rotulo="Glosas / Deduções"
                        valor={formatarMoedaDecimal(boletim.valor_glosa)}
                        detalhe="Abatimentos por item"
                        destaque="danger"
                    />
                    <CardKpiDossie
                        rotulo={`Reajuste (${boletim.percentual_reajuste}%)`}
                        valor={`+ ${formatarMoedaDecimal(boletim.valor_reajuste)}`}
                        detalhe="Sobre base líquida de glosa"
                        destaque="success"
                    />
                    <CardKpiDossie
                        rotulo={`Retenção (${boletim.percentual_retencao}%)`}
                        valor={`- ${formatarMoedaDecimal(boletim.valor_retencao)}`}
                        detalhe="Garantia contratual retida"
                        destaque="warning"
                    />
                    <CardKpiDossie
                        rotulo="Valor Líquido a Liberar"
                        valor={formatarMoedaDecimal(boletim.valor_liquido)}
                        detalhe="Consolidado do boletim"
                        destaque="gold"
                    />
                </div>

                <div className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-5 shadow-[var(--lp-card-shadow)]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h3 className="text-sm font-semibold text-[var(--lp-text-primary)]">
                                Posição Financeira Acumulada do Contrato
                            </h3>
                            <p className="text-xs text-[var(--lp-text-muted)]">
                                {contrato.descricao}
                            </p>
                        </div>
                        <span className="rounded-full border border-[var(--lp-gold-border)] bg-[var(--lp-gold-soft)] px-3 py-1 text-xs font-semibold tabular-nums text-[var(--lp-gold-text)]">
                            {pctContratoNum}% medido acumulado
                        </span>
                    </div>

                    <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--lp-surface-muted)]">
                        <div
                            className="h-full rounded-full bg-[var(--lp-gold)] transition-all duration-500"
                            style={{ width: `${pctContratoNum}%` }}
                        />
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
                        <div>
                            <dt className="text-[var(--lp-text-muted)]">Valor Global Contratado</dt>
                            <dd className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                {formatarMoedaDecimal(contrato.valor_total)}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-[var(--lp-text-muted)]">Acumulado Anterior</dt>
                            <dd className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                {formatarMoedaDecimal(contrato.valor_medido_anterior)}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-[var(--lp-text-muted)]">Medição Atual (Base)</dt>
                            <dd className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--lp-gold-text)]">
                                {formatarMoedaDecimal(contrato.valor_medido_atual)}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-[var(--lp-text-muted)]">Saldo Contratual a Medir</dt>
                            <dd className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                {formatarMoedaDecimal(contrato.saldo_contratual)}
                            </dd>
                        </div>
                    </dl>
                </div>
            </section>

            {/* 3. Parecer Técnico Automatizado & Semáforo de Auditoria */}
            <section
                aria-labelledby="dossie-parecer-titulo"
                className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-6 shadow-[var(--lp-card-shadow)] break-inside-avoid"
            >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--lp-border-soft)] pb-4">
                    <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--lp-gold-text)]">
                            Auditoria &amp; Parecer Técnico Estruturado
                        </p>
                        <h3
                            id="dossie-parecer-titulo"
                            className="mt-0.5 font-[var(--font-luxury-display)] text-lg font-semibold text-[var(--lp-text-primary)]"
                        >
                            Análise de Prontidão para Aprovação da Medição
                        </h3>
                    </div>

                    <span
                        className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
                            analise_auditoria.status_geral === "APTO"
                                ? "border-[#16A34A]/40 bg-[#16A34A]/15 text-[#22C55E]"
                                : analise_auditoria.status_geral === "APTO_COM_RESSALVAS"
                                  ? "border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#F59E0B]"
                                  : "border-[#EF4444]/40 bg-[#EF4444]/15 text-[#F87171]",
                        )}
                    >
                        <i
                            className={
                                analise_auditoria.status_geral === "APTO"
                                    ? "bi bi-shield-check"
                                    : analise_auditoria.status_geral === "APTO_COM_RESSALVAS"
                                      ? "bi bi-exclamation-triangle"
                                      : "bi bi-shield-exclamation"
                            }
                            aria-hidden="true"
                        />
                        {analise_auditoria.status_geral === "APTO"
                            ? "Dossiê Apto para Aprovação"
                            : analise_auditoria.status_geral === "APTO_COM_RESSALVAS"
                              ? "Apto com Ressalvas"
                              : "Pendente de Revisão"}
                    </span>
                </div>

                {/* Semáforo de verificações objetivas */}
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {analise_auditoria.verificacoes.map((v) => {
                        const bloqueante = v.severidade === "BLOQUEANTE";
                        return (
                            <div
                                key={v.codigo}
                                className={cn(
                                    "rounded-xl border p-3.5 text-xs",
                                    v.aprovado
                                        ? "border-[#16A34A]/30 bg-[#16A34A]/5"
                                        : bloqueante
                                          ? "border-[#EF4444]/40 bg-[#EF4444]/10"
                                          : "border-[#F59E0B]/40 bg-[#F59E0B]/10",
                                )}
                            >
                                <div className="flex items-center gap-2 font-semibold text-[var(--lp-text-primary)]">
                                    <i
                                        className={cn(
                                            "bi text-sm",
                                            v.aprovado
                                                ? "bi-check-circle-fill text-[#22C55E]"
                                                : bloqueante
                                                  ? "bi-x-octagon-fill text-[#EF4444]"
                                                  : "bi-exclamation-circle-fill text-[#F59E0B]",
                                        )}
                                        aria-hidden="true"
                                    />
                                    <span>{v.titulo}</span>
                                </div>
                                <p className="mt-1.5 leading-relaxed text-[var(--lp-text-muted)]">
                                    {v.detalhe}
                                </p>
                            </div>
                        );
                    })}
                </div>

                {/* Explicações textuais detalhadas */}
                <div className="mt-5 grid grid-cols-1 gap-4 text-xs leading-relaxed text-[var(--lp-text-body)] md:grid-cols-2">
                    <div className="rounded-xl border border-[var(--lp-border-soft)] bg-[var(--lp-surface-muted)] p-4">
                        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--lp-gold-text)]">
                            1. Síntese do Escopo Medido
                        </h4>
                        <p className="mt-1.5">{analise_auditoria.resumo_escopo}</p>
                    </div>

                    <div className="rounded-xl border border-[var(--lp-border-soft)] bg-[var(--lp-surface-muted)] p-4">
                        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--lp-gold-text)]">
                            2. Memória de Cálculo &amp; Ajustes Contratuais
                        </h4>
                        <p className="mt-1.5">{analise_auditoria.memoria_calculo_texto}</p>
                    </div>

                    <div className="rounded-xl border border-[var(--lp-border-soft)] bg-[var(--lp-surface-muted)] p-4">
                        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--lp-gold-text)]">
                            3. Lastro Físico &amp; Evidências de Campo
                        </h4>
                        <p className="mt-1.5">{analise_auditoria.lastro_fisico_texto}</p>
                    </div>

                    <div className="rounded-xl border border-[var(--lp-border-soft)] bg-[var(--lp-surface-muted)] p-4">
                        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--lp-gold-text)]">
                            4. Parecer &amp; Recomendação de Auditoria
                        </h4>
                        <p className="mt-1.5 font-medium text-[var(--lp-text-primary)]">
                            {analise_auditoria.recomendacao_final}
                        </p>
                    </div>
                </div>
            </section>

            {/* 4. Gráficos Analíticos do Boletim */}
            <DossieGraficos dossie={dossie} />

            {/* 5. Planilha Orçamentária (EAP) Item a Item + Aditivos */}
            <section
                aria-labelledby="dossie-eap-titulo"
                className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-5 shadow-[var(--lp-card-shadow)]"
            >
                <div className="border-b border-[var(--lp-border-soft)] pb-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--lp-gold-text)]">
                        Memória Quantitativa e Financeira (EAP)
                    </p>
                    <h3
                        id="dossie-eap-titulo"
                        className="mt-0.5 font-[var(--font-luxury-display)] text-lg font-semibold text-[var(--lp-text-primary)]"
                    >
                        Detalhamento Item a Item do Boletim
                    </h3>
                </div>

                {itens.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[var(--lp-text-muted)]">
                        Este boletim ainda não possui quantitativos lançados.
                    </p>
                ) : (
                    <div className="mt-4 overflow-x-auto">
                        <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                            <thead>
                                <tr className="border-b border-[var(--lp-border)] text-[10px] uppercase tracking-wider text-[var(--lp-text-muted)]">
                                    <th className="py-2.5 pr-3 font-semibold">Macroetapa / Item</th>
                                    <th className="px-2 py-2.5 text-right font-semibold">Contratado</th>
                                    <th className="px-2 py-2.5 text-right font-semibold">Acum. Ant.</th>
                                    <th className="px-2 py-2.5 text-right font-semibold">Medido Atual</th>
                                    <th className="px-2 py-2.5 text-right font-semibold">Saldo</th>
                                    <th className="px-2 py-2.5 text-right font-semibold">Unit. c/ BDI</th>
                                    <th className="px-2 py-2.5 text-right font-semibold">Glosa</th>
                                    <th className="py-2.5 pl-2 text-right font-semibold">Bruto Item</th>
                                </tr>
                            </thead>
                            <tbody>
                                {itens.map((item) => (
                                    <tr
                                        key={item.id}
                                        className="border-b border-[var(--lp-border-soft)] last:border-b-0"
                                    >
                                        <td className="py-3 pr-3">
                                            <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--lp-gold-text)]">
                                                {item.etapa_nome ?? "Geral do contrato"}
                                            </span>
                                            <span className="font-medium text-[var(--lp-text-primary)]">
                                                {item.descricao_item}
                                            </span>
                                            <span className="mt-0.5 block text-[10px] text-[var(--lp-text-muted)]">
                                                Sem BDI: {formatarMoedaDecimal(item.preco_unitario_sem_bdi)} &middot; BDI:{" "}
                                                {item.bdi_snapshot}% &middot; Físico acumulado: {item.percentual_fisico_acumulado}%
                                            </span>
                                        </td>
                                        <td className="px-2 py-3 text-right tabular-nums text-[var(--lp-text-muted)]">
                                            {Number(item.quantidade_contratada).toFixed(2)} {item.unidade}
                                        </td>
                                        <td className="px-2 py-3 text-right tabular-nums text-[var(--lp-text-muted)]">
                                            {Number(item.quantidade_acumulada_anterior).toFixed(2)} {item.unidade}
                                        </td>
                                        <td className="px-2 py-3 text-right font-semibold tabular-nums text-[var(--lp-gold-text)]">
                                            {Number(item.quantidade_medida).toFixed(2)} {item.unidade}
                                        </td>
                                        <td className="px-2 py-3 text-right tabular-nums text-[var(--lp-text-muted)]">
                                            <span className="block">
                                                {Number(item.saldo_restante).toFixed(2)} {item.unidade}
                                            </span>
                                            <span className="block text-[10px]">
                                                {formatarMoedaDecimal(
                                                    item.saldo_restante_valor ??
                                                        (
                                                            Number(item.saldo_restante) *
                                                            Number(item.valor_unitario_snapshot)
                                                        ).toFixed(2),
                                                )}
                                            </span>
                                        </td>
                                        <td className="px-2 py-3 text-right tabular-nums text-[var(--lp-text-primary)]">
                                            {formatarMoedaDecimal(item.valor_unitario_snapshot)}
                                        </td>
                                        <td className="px-2 py-3 text-right tabular-nums text-[#EF4444]">
                                            {formatarMoedaDecimal(item.valor_glosa_item)}
                                        </td>
                                        <td className="py-3 pl-2 text-right font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                            {formatarMoedaDecimal(item.valor_bruto_item)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {aditivos.length > 0 && (
                    <div className="mt-5 rounded-xl border border-[var(--lp-border-soft)] bg-[var(--lp-surface-muted)] p-4">
                        <h4 className="text-xs font-semibold text-[var(--lp-text-primary)]">
                            Termos Aditivos Considerados na Planilha ({aditivos.length})
                        </h4>
                        <ul className="mt-2 grid gap-2 text-xs">
                            {aditivos.map((ad) => (
                                <li
                                    key={ad.id}
                                    className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--lp-border-soft)] pb-2 last:border-b-0 last:pb-0"
                                >
                                    <div>
                                        <strong className="text-[var(--lp-gold-text)]">{ad.numero_termo}</strong>{" "}
                                        &middot; <span className="text-[var(--lp-text-primary)]">{ad.item_descricao}</span>
                                        <p className="text-[11px] text-[var(--lp-text-muted)]">{ad.justificativa}</p>
                                    </div>
                                    <div className="text-right">
                                        <span className="font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                            {Number(ad.delta_quantidade) >= 0 ? "+" : ""}
                                            {Number(ad.delta_quantidade).toFixed(2)} {ad.unidade ?? "unid."}
                                        </span>
                                        {ad.impacto_financeiro !== undefined && (
                                            <p className="text-[11px] font-medium tabular-nums text-[var(--lp-gold-text)]">
                                                {Number(ad.impacto_financeiro) >= 0 ? "+" : ""}
                                                {formatarMoedaDecimal(ad.impacto_financeiro)} no contrato
                                            </p>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </section>

            {/* 6. Lastro Físico em Campo & Conformidade de Protocolos */}
            <section
                aria-label="Lastro físico e protocolos de campo"
                className="grid grid-cols-1 gap-5 lg:grid-cols-2"
            >
                <div className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-5 shadow-[var(--lp-card-shadow)] break-inside-avoid">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--lp-gold-text)]">
                        Progresso em Campo
                    </p>
                    <h3 className="mt-0.5 font-[var(--font-luxury-display)] text-lg font-semibold text-[var(--lp-text-primary)]">
                        Avanço dos Marcos nas Macroetapas Medidas
                    </h3>

                    {macroetapas_lastro.length === 0 ? (
                        <p className="py-8 text-center text-xs text-[var(--lp-text-muted)]">
                            Nenhuma macroetapa associada aos itens deste contrato.
                        </p>
                    ) : (
                        <div className="mt-4 grid gap-4">
                            {macroetapas_lastro.map((etapa) => (
                                <div
                                    key={etapa.etapa_id}
                                    className="rounded-xl border border-[var(--lp-border-soft)] bg-[var(--lp-surface-muted)] p-3.5"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <strong className="text-xs text-[var(--lp-text-primary)]">
                                            {etapa.etapa_nome}
                                        </strong>
                                        <span
                                            className={cn(
                                                "text-xs font-semibold tabular-nums",
                                                etapa.divergencia_fisico_financeira
                                                    ? "text-[#EF4444]"
                                                    : "text-[var(--lp-gold-text)]",
                                            )}
                                        >
                                            Campo: {etapa.percentual_fisico_etapa}% · EAP:{" "}
                                            {etapa.percentual_financeiro_etapa ?? "0.00"}%
                                            {etapa.divergencia_fisico_financeira
                                                ? " (Divergência físico-financeira)"
                                                : ""}
                                        </span>
                                    </div>
                                    <ul className="mt-2.5 grid gap-2 text-[11px]">
                                        {etapa.marcos.map((m) => (
                                            <li
                                                key={m.marco_id}
                                                className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--lp-border-soft)] pt-2"
                                            >
                                                <span className="font-medium text-[var(--lp-text-body)]">
                                                    {m.marco_nome}
                                                </span>
                                                <span className="text-[var(--lp-text-muted)]">
                                                    {m.concluidos} concl. &middot; {m.em_andamento} andam. &middot;{" "}
                                                    {m.nao_iniciados} pend. ({m.percentual_concluido}%)
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-5 shadow-[var(--lp-card-shadow)] break-inside-avoid">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--lp-gold-text)]">
                        Controle de Qualidade
                    </p>
                    <h3 className="mt-0.5 font-[var(--font-luxury-display)] text-lg font-semibold text-[var(--lp-text-primary)]">
                        Conformidade de Protocolos Técnicos
                    </h3>

                    {protocolos_conformidade.length === 0 ? (
                        <p className="py-6 text-center text-xs text-[var(--lp-text-muted)]">
                            Nenhum protocolo FVS obrigatório cadastrado ou aplicável aos marcos
                            das macroetapas medidas neste contrato.
                        </p>
                    ) : (
                        <div className="mt-4 grid gap-3">
                            {protocolos_conformidade.map((prot) => (
                                <div
                                    key={prot.protocolo_id}
                                    className="rounded-xl border border-[var(--lp-border-soft)] bg-[var(--lp-surface-muted)] p-3.5 text-xs"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <p className="font-semibold text-[var(--lp-text-primary)]">
                                                {prot.protocolo_nome}
                                            </p>
                                            <p className="text-[11px] text-[var(--lp-text-muted)]">
                                                {prot.etapa_nome} &middot; {prot.marco_nome}
                                            </p>
                                        </div>
                                        <span
                                            className={cn(
                                                "shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold",
                                                prot.atendido
                                                    ? "bg-[#16A34A]/15 text-[#22C55E]"
                                                    : "bg-[#F59E0B]/15 text-[#F59E0B]",
                                            )}
                                        >
                                            {prot.atendido ? "Atendido" : "Pendente"} ({prot.evidencias_registradas}/
                                            {prot.quantidade_minima} mín.)
                                        </span>
                                    </div>

                                    {prot.itens.length > 0 && (
                                        <ul className="mt-2.5 grid gap-1 border-t border-[var(--lp-border-soft)] pt-2 text-[11px]">
                                            {prot.itens.map((ip) => (
                                                <li key={ip.id} className="flex items-center justify-between gap-2">
                                                    <span className="text-[var(--lp-text-body)]">
                                                        <i
                                                            className={cn(
                                                                "bi mr-1.5",
                                                                ip.atendido
                                                                    ? "bi-check-circle-fill text-[#22C55E]"
                                                                    : "bi-circle text-[var(--lp-text-muted)]",
                                                            )}
                                                            aria-hidden="true"
                                                        />
                                                        {ip.nome}
                                                    </span>
                                                    <span className="text-[10px] text-[var(--lp-text-muted)]">
                                                        {ip.obrigatorio ? "Obrigatório" : "Opcional"}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </section>

            {/* 7. Anexo Fotográfico Evidencial */}
            <DossieAnexoFotografico
                evidencias={evidencias}
                competencia={boletim.competencia}
                evidenciasForaEscopoCount={analise_auditoria.evidencias_fora_escopo_count}
            />

            {/* 8. Conciliação Financeira, Linha do Tempo & Quadro de Homologação */}
            <section
                aria-label="Conciliação financeira e trilha de auditoria"
                className="grid grid-cols-1 gap-5 lg:grid-cols-2"
            >
                <div className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-5 shadow-[var(--lp-card-shadow)] break-inside-avoid">
                    <h3 className="text-sm font-semibold text-[var(--lp-text-primary)]">
                        Conciliação Financeira Vinculada ({lancamentos_financeiros.length})
                    </h3>
                    {lancamentos_financeiros.length === 0 ? (
                        <p className="py-6 text-center text-xs text-[var(--lp-text-muted)]">
                            Nenhum lançamento financeiro vinculado diretamente a este contrato
                            (despesas e receitas gerais do empreendimento ficam segregadas no módulo Financeiro).
                        </p>
                    ) : (
                        <div className="mt-3 overflow-x-auto">
                            <table className="w-full border-collapse text-left text-xs">
                                <thead>
                                    <tr className="border-b border-[var(--lp-border)] text-[10px] uppercase tracking-wider text-[var(--lp-text-muted)]">
                                        <th className="py-2 pr-2 font-medium">Lançamento</th>
                                        <th className="px-2 py-2 font-medium">Situação</th>
                                        <th className="py-2 pl-2 text-right font-medium">Valor</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {lancamentos_financeiros.map((lanc) => (
                                        <tr
                                            key={lanc.id}
                                            className="border-b border-[var(--lp-border-soft)] last:border-b-0"
                                        >
                                            <td className="py-2 pr-2">
                                                <p className="font-medium text-[var(--lp-text-primary)]">
                                                    {lanc.descricao}
                                                </p>
                                                <p className="text-[10px] text-[var(--lp-text-muted)]">
                                                    {ROTULOS_CATEGORIA_DRE[lanc.categoria_dre as CategoriaDre] ??
                                                        lanc.categoria_dre}{" "}
                                                    &middot; {lanc.competencia}
                                                </p>
                                            </td>
                                            <td className="px-2 py-2 text-[11px] text-[var(--lp-text-muted)]">
                                                {lanc.status}
                                            </td>
                                            <td className="py-2 pl-2 text-right font-semibold tabular-nums text-[var(--lp-text-primary)]">
                                                {formatarMoedaDecimal(lanc.valor)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                <div className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-5 shadow-[var(--lp-card-shadow)] break-inside-avoid">
                    <h3 className="text-sm font-semibold text-[var(--lp-text-primary)]">
                        Linha do Tempo Auditável ({historico_eventos.length})
                    </h3>
                    <ol className="mt-3 grid gap-3 border-l border-[var(--lp-border)] pl-4 text-xs">
                        {historico_eventos.map((ev, idx) => (
                            <li key={`${ev.tipo}-${idx}`} className="relative">
                                <span
                                    aria-hidden="true"
                                    className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-[var(--lp-gold)]"
                                />
                                <p className="font-semibold text-[var(--lp-text-primary)]">{ev.titulo}</p>
                                {ev.detalhe && (
                                    <p className="text-[11px] text-[var(--lp-text-muted)]">{ev.detalhe}</p>
                                )}
                                <p className="mt-0.5 text-[10px] text-[var(--lp-text-muted)]">
                                    {formatarDataCaptura(ev.data_hora)}
                                    {ev.responsavel ? ` · ${ev.responsavel}` : ""}
                                </p>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>

            {/* Despacho / Parecer Final e Assinaturas (Tela + PDF) */}
            <section className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-6 shadow-[var(--lp-card-shadow)] break-inside-avoid">
                <h3 className="text-sm font-semibold text-[var(--lp-text-primary)]">
                    Observações de Homologação &amp; Quadro de Assinaturas
                </h3>
                <div className="mt-3 print:hidden">
                    <label className="grid gap-1.5 text-xs text-[var(--lp-text-muted)]">
                        Notas complementares para constar na impressão do dossiê (opcional)
                        <textarea
                            rows={2}
                            value={parecerGestor}
                            onChange={(e) => setParecerGestor(e.target.value)}
                            placeholder="Registre observações técnicas da fiscalização ou ressalvas de aprovação..."
                            className="w-full rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] p-3 text-xs text-[var(--lp-text-primary)]"
                        />
                    </label>
                </div>
                {parecerGestor.trim() && (
                    <p className="mt-3 rounded-xl border border-[var(--lp-border-soft)] bg-[var(--lp-surface-muted)] p-3 text-xs text-[var(--lp-text-body)]">
                        <strong>Notas da Fiscalização:</strong> {parecerGestor}
                    </p>
                )}

                <div className="mt-8 grid grid-cols-1 gap-8 pt-4 text-center text-xs sm:grid-cols-3">
                    <div className="border-t border-[var(--lp-border)] pt-2">
                        <p className="font-semibold text-[var(--lp-text-primary)]">
                            {contrato.contratado.nome_fantasia}
                        </p>
                        <p className="text-[11px] text-[var(--lp-text-muted)]">
                            Engenharia / Medição da Contratada
                        </p>
                    </div>
                    <div className="border-t border-[var(--lp-border)] pt-2">
                        <p className="font-semibold text-[var(--lp-text-primary)]">
                            Fiscalização de Obra
                        </p>
                        <p className="text-[11px] text-[var(--lp-text-muted)]">
                            {contrato.contratante.nome_fantasia}
                        </p>
                    </div>
                    <div className="border-t border-[var(--lp-border)] pt-2">
                        <p className="font-semibold text-[var(--lp-text-primary)]">
                            Homologação &amp; Pagamento
                        </p>
                        <p className="text-[11px] text-[var(--lp-text-muted)]">
                            Controladoria / Diretoria Executiva
                        </p>
                    </div>
                </div>
            </section>
        </article>
    );
}

function CardKpiDossie({
    rotulo,
    valor,
    detalhe,
    destaque = "neutro",
}: {
    rotulo: string;
    valor: string;
    detalhe: string;
    destaque?: "neutro" | "gold" | "success" | "warning" | "danger";
}) {
    const cores: Record<typeof destaque, string> = {
        neutro: "text-[var(--lp-text-primary)]",
        gold: "text-[var(--lp-gold-text)]",
        success: "text-[#22C55E]",
        warning: "text-[#F59E0B]",
        danger: "text-[#EF4444]",
    };
    return (
        <div className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-4 shadow-[var(--lp-card-shadow)]">
            <p className="text-[11px] font-medium text-[var(--lp-text-muted)]">{rotulo}</p>
            <p className={cn("mt-1.5 text-lg font-bold tabular-nums sm:text-xl", cores[destaque])}>
                {valor}
            </p>
            <p className="mt-1 text-[10px] text-[var(--lp-text-muted)]">{detalhe}</p>
        </div>
    );
}
