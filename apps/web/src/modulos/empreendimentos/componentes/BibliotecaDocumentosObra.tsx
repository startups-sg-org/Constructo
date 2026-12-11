import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Empreendimento } from "@constructo/shared";

import BarraFiltrosRetratil, {
    type FiltroChipAtivo,
} from "../../../componentes/observatorio/BarraFiltrosRetratil";
import CabecalhoPainelObservatorio from "../../../componentes/observatorio/CabecalhoPainelObservatorio";
import {
    formatarMoedaDecimal,
    listarBoletinsMedicao,
    listarContratosEmpreendimento,
    obterDossieBoletimMedicao,
    resolverCapaDossiePdf,
    type BoletimMedicao,
    type ContratoResumo,
} from "../../../features/contratos/contratos.service";
import {
    resolverFotoEstagioAtualObra,
    type FotoEstagioObra,
} from "../../../features/empreendimentos/resolverFotoEstagioObra";
import {
    listarProtocolosRecentes,
    resolverUrlEvidencia,
    type ProtocoloEvidenciaResumo,
} from "../../../features/evidencias/evidencias.service";
import { formatarCompetenciaMMYYYY } from "../../../features/financeiro/financeiro.service";
import {
    buildDocumentoBibliotecaReport,
    buildDossieBoletimReport,
} from "../../../features/relatorios/constructoReports";
import { gerarEBaixarRelatorioPdf } from "../../../features/relatorios/pdfGenerator";
import { cn } from "../../../utils/classes";
import { formatarDataCaptura } from "../../evidencias/evidenciaFormatters";
import type { Evidencia } from "../../evidencias/types";
import { formatarDataEmpreendimento } from "./empreendimentoFormatters";

type BibliotecaDocumentosObraProps = {
    empreendimento: Empreendimento;
    evidencias: Evidencia[];
    fotoEstagio?: FotoEstagioObra | null;
};

type CategoriaDocumento = "TODOS" | "MEDICAO" | "CONTRATO" | "EVIDENCIA" | "PROTOCOLO";
type ModoExibicao = "grade" | "lista";

type DocumentoBiblioteca = {
    id: string;
    categoria: Exclude<CategoriaDocumento, "TODOS">;
    categoriaEtiqueta: string;
    codigoNumero?: string;
    titulo: string;
    subtitulo: string;
    dataExibicao: string;
    detalheMeta: string;
    imagemUrl?: string;
    corCapa: "gold" | "teal" | "slate" | "emerald";
    descricaoCompleta: string;
    rotaDossie?: string;
    contratoId?: string;
    boletimId?: string;
};

const PALETAS_CAPA = {
    gold: {
        acento: "from-[#9A6B16] via-[#C59B3E] to-[#E2C27A]",
        faixa: "bg-[#C59B3E]",
        texto: "text-[#9A6B16]",
    },
    teal: {
        acento: "from-[#0F4C5C] via-[#1D7874] to-[#2DD4BF]",
        faixa: "bg-[#1D7874]",
        texto: "text-[#0F4C5C]",
    },
    slate: {
        acento: "from-[#1E293B] via-[#334155] to-[#64748B]",
        faixa: "bg-[#334155]",
        texto: "text-[#1E293B]",
    },
    emerald: {
        acento: "from-[#065F46] via-[#15803D] to-[#22C55E]",
        faixa: "bg-[#15803D]",
        texto: "text-[#065F46]",
    },
} as const;

export default function BibliotecaDocumentosObra({
    empreendimento,
    evidencias,
    fotoEstagio = null,
}: BibliotecaDocumentosObraProps) {
    const [filtrosAbertos, setFiltrosAbertos] = useState(false);
    const navigate = useNavigate();
    const [categoria, setCategoria] = useState<CategoriaDocumento>("TODOS");
    const [busca, setBusca] = useState("");
    const [modoExibicao, setModoExibicao] = useState<ModoExibicao>("grade");
    const [documentoAtivo, setDocumentoAtivo] = useState<DocumentoBiblioteca | null>(null);
    const [baixandoId, setBaixandoId] = useState<string | null>(null);

    const [contratos, setContratos] = useState<ContratoResumo[]>([]);
    const [boletins, setBoletins] = useState<BoletimMedicao[]>([]);
    const [protocolos, setProtocolos] = useState<ProtocoloEvidenciaResumo[]>([]);

    useEffect(() => {
        const controller = new AbortController();

        listarContratosEmpreendimento(empreendimento.id, { signal: controller.signal })
            .then(async (listaContratos) => {
                if (controller.signal.aborted) return;
                setContratos(listaContratos);

                const res = await Promise.allSettled(
                    listaContratos.map((c) =>
                        listarBoletinsMedicao(c.id, { signal: controller.signal }),
                    ),
                );
                if (controller.signal.aborted) return;
                setBoletins(
                    res.flatMap((r) => (r.status === "fulfilled" ? r.value : [])),
                );
            })
            .catch(() => undefined);

        listarProtocolosRecentes(empreendimento.id, { signal: controller.signal })
            .then((lista) => {
                if (!controller.signal.aborted) setProtocolos(lista);
            })
            .catch(() => undefined);

        return () => controller.abort();
    }, [empreendimento.id]);

    const documentos = useMemo<DocumentoBiblioteca[]>(() => {
        const itensBoletins: DocumentoBiblioteca[] = boletins.map((b) => ({
            id: `bm-${b.id}`,
            categoria: "MEDICAO",
            categoriaEtiqueta: "MEDIÇÃO",
            codigoNumero: `Nº ${String(b.numero_sequencial).padStart(2, "0")}`,
            titulo: `Boletim de Medição Nº ${String(b.numero_sequencial).padStart(2, "0")} | ${formatarCompetenciaMMYYYY(b.competencia)}`,
            subtitulo: b.status,
            dataExibicao: formatarDataEmpreendimento(b.atualizado_em),
            detalheMeta: formatarMoedaDecimal(b.valor_liquido),
            corCapa: "gold",
            descricaoCompleta: `Boletim de medição referente à competência ${formatarCompetenciaMMYYYY(b.competencia)}. Valor bruto: ${formatarMoedaDecimal(b.valor_bruto)} · Líquido: ${formatarMoedaDecimal(b.valor_liquido)} (${b.itens.length} item(ns)).`,
            rotaDossie: `/admin/empreendimentos/${empreendimento.id}/contratos/${b.contrato_id}/medicoes/${b.id}`,
            contratoId: b.contrato_id,
            boletimId: b.id,
        }));

        const itensContratos: DocumentoBiblioteca[] = contratos.map((c) => ({
            id: `contrato-${c.id}`,
            categoria: "CONTRATO",
            categoriaEtiqueta: "CONTRATO",
            codigoNumero: c.status.toUpperCase(),
            titulo: c.objeto,
            subtitulo: `${c.contratante.nome_fantasia} × ${c.contratado.nome_fantasia}`,
            dataExibicao: formatarDataEmpreendimento(c.iniciado_em),
            detalheMeta: formatarMoedaDecimal(c.valor_total),
            corCapa: "slate",
            descricaoCompleta: `${c.descricao || c.objeto}. Contratante: ${c.contratante.nome_fantasia} · Contratada: ${c.contratado.nome_fantasia} · BDI padrão: ${c.bdi_padrao ?? "0.00"}%.`,
        }));

        const itensEvidencias: DocumentoBiblioteca[] = evidencias.map((ev) => ({
            id: `ev-${ev.id}`,
            categoria: "EVIDENCIA",
            categoriaEtiqueta: "EVIDÊNCIA",
            titulo: `${ev.marco.nome} — ${ev.local_obra.nome}`,
            subtitulo: ev.responsavel.nome,
            dataExibicao: formatarDataCaptura(ev.capturado_em),
            detalheMeta: ev.local_obra.tipo,
            imagemUrl: resolverUrlEvidencia(ev.arquivo_url),
            corCapa: "teal",
            descricaoCompleta:
                ev.descricao_tecnica ||
                `Registro fotográfico de campo vinculado ao marco "${ev.marco.nome}" em ${ev.local_obra.nome}.`,
        }));

        const itensProtocolos: DocumentoBiblioteca[] = protocolos.map((p) => ({
            id: `prot-${p.id}`,
            categoria: "PROTOCOLO",
            categoriaEtiqueta: "PROTOCOLO",
            codigoNumero: `MIN ${p.quantidade_minima}x`,
            titulo: p.nome,
            subtitulo: `Mínimo ${p.quantidade_minima} evidência(s)`,
            dataExibicao: formatarDataEmpreendimento(p.atualizado_em),
            detalheMeta: "Checklist técnico",
            corCapa: "emerald",
            descricaoCompleta:
                p.descricao ||
                `Protocolo técnico de validação de marco exigindo ao menos ${p.quantidade_minima} registro(s).`,
        }));

        return [...itensBoletins, ...itensContratos, ...itensEvidencias, ...itensProtocolos];
    }, [boletins, contratos, empreendimento.id, evidencias, protocolos]);

    const documentosFiltrados = useMemo(() => {
        const termo = busca.trim().toLocaleLowerCase("pt-BR");
        return documentos.filter((doc) => {
            if (categoria !== "TODOS" && doc.categoria !== categoria) return false;
            if (!termo) return true;
            return (
                doc.titulo.toLocaleLowerCase("pt-BR").includes(termo) ||
                doc.subtitulo.toLocaleLowerCase("pt-BR").includes(termo) ||
                doc.categoriaEtiqueta.toLocaleLowerCase("pt-BR").includes(termo)
            );
        });
    }, [busca, categoria, documentos]);

    const chipsAtivos = useMemo<FiltroChipAtivo[]>(() => {
        const chips: FiltroChipAtivo[] = [];
        if (categoria !== "TODOS") {
            chips.push({
                id: "cat",
                rotulo: `Tipo: ${categoria}`,
                aoRemover: () => setCategoria("TODOS"),
            });
        }
        if (busca.trim()) {
            chips.push({
                id: "busca",
                rotulo: `Busca: "${busca.trim()}"`,
                aoRemover: () => setBusca(""),
            });
        }
        return chips;
    }, [busca, categoria]);

    function abrirDocumento(doc: DocumentoBiblioteca) {
        if (doc.rotaDossie) {
            navigate(doc.rotaDossie);
            return;
        }
        setDocumentoAtivo(doc);
    }

    async function baixarDocumento(doc: DocumentoBiblioteca) {
        if (doc.imagemUrl) {
            const link = document.createElement("a");
            link.href = doc.imagemUrl;
            link.target = "_blank";
            link.rel = "noreferrer";
            link.download = `${doc.id}.jpg`;
            link.click();
            return;
        }
        if (baixandoId) return;
        setBaixandoId(doc.id);
        try {
            if (doc.contratoId && doc.boletimId) {
                const dossie = await obterDossieBoletimMedicao(
                    doc.contratoId,
                    doc.boletimId,
                );
                await gerarEBaixarRelatorioPdf(buildDossieBoletimReport(dossie), {
                    coverPhotoUrl: resolverCapaDossiePdf(dossie),
                });
                return;
            }
            const capaDocUrl =
                fotoEstagio?.url ??
                resolverFotoEstagioAtualObra({
                    empreendimentoId: empreendimento.id,
                    evidencias,
                }).url;
            await gerarEBaixarRelatorioPdf(
                buildDocumentoBibliotecaReport({
                    id: doc.id,
                    categoriaEtiqueta: doc.categoriaEtiqueta,
                    titulo: doc.titulo,
                    subtitulo: doc.subtitulo,
                    dataExibicao: doc.dataExibicao,
                    detalheMeta: doc.detalheMeta,
                    descricaoCompleta: doc.descricaoCompleta,
                    empreendimentoNome: empreendimento.nome,
                }),
                { coverPhotoUrl: capaDocUrl },
            );
        } finally {
            setBaixandoId(null);
        }
    }

    return (
        <div className="grid gap-5 pb-20">
            {/* Barra de Filtros Retrátil (CIGMA Print 7) */}
            <BarraFiltrosRetratil
                quantidadeAplicada={chipsAtivos.length}
                resumoInline={
                    categoria === "TODOS"
                        ? `${empreendimento.nome} · ${documentosFiltrados.length} documento(s)`
                        : `${categoria} · ${documentosFiltrados.length} documento(s)`
                }
                aberto={filtrosAbertos}
                onAlternar={() => setFiltrosAbertos((v) => !v)}
                onLimparTodos={() => {
                    setCategoria("TODOS");
                    setBusca("");
                }}
            >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="grid gap-1 text-xs text-[var(--lp-text-muted)]">
                        Buscar documento
                        <input
                            type="search"
                            value={busca}
                            onChange={(e) => setBusca(e.target.value)}
                            placeholder="Boletim, contrato, local ou protocolo..."
                            className="h-9 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] px-3 text-xs text-[var(--lp-text-primary)]"
                        />
                    </label>
                    <label className="grid gap-1 text-xs text-[var(--lp-text-muted)]">
                        Categoria do acervo
                        <select
                            value={categoria}
                            onChange={(e) => setCategoria(e.target.value as CategoriaDocumento)}
                            className="h-9 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] px-3 text-xs text-[var(--lp-text-primary)]"
                        >
                            <option value="TODOS">Todos os documentos</option>
                            <option value="MEDICAO">Boletins de Medição</option>
                            <option value="CONTRATO">Contratos</option>
                            <option value="EVIDENCIA">Evidências Fotográficas</option>
                            <option value="PROTOCOLO">Protocolos</option>
                        </select>
                    </label>
                </div>
            </BarraFiltrosRetratil>

            {/* Cabeçalho da Biblioteca com alternador Grade | Lista (CIGMA Print 7) */}
            <CabecalhoPainelObservatorio
                eyebrow="BIBLIOTECA"
                titulo="Biblioteca de documentos"
                subtitulo={`Boletins, contratos, protocolos e evidências de ${empreendimento.nome}.`}
                chipsAtivos={chipsAtivos}
                acoes={
                    <div className="flex flex-wrap items-center gap-2">
                        <div
                            role="group"
                            aria-label="Modo de exibição dos documentos"
                            className="inline-flex items-center rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] p-0.5"
                        >
                            <button
                                type="button"
                                aria-pressed={modoExibicao === "grade"}
                                onClick={() => setModoExibicao("grade")}
                                className={cn(
                                    "cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                                    modoExibicao === "grade"
                                        ? "bg-[var(--lp-surface-hover)] font-semibold text-[var(--lp-text-primary)]"
                                        : "text-[var(--lp-text-muted)] hover:text-[var(--lp-text-primary)]",
                                )}
                            >
                                Grade
                            </button>
                            <button
                                type="button"
                                aria-pressed={modoExibicao === "lista"}
                                onClick={() => setModoExibicao("lista")}
                                className={cn(
                                    "cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                                    modoExibicao === "lista"
                                        ? "bg-[var(--lp-surface-hover)] font-semibold text-[var(--lp-text-primary)]"
                                        : "text-[var(--lp-text-muted)] hover:text-[var(--lp-text-primary)]",
                                )}
                            >
                                Lista
                            </button>
                        </div>

                        <Link
                            to={`/admin/empreendimentos/${empreendimento.id}/documentos`}
                            className="inline-flex h-8 items-center rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] px-3 text-xs font-medium text-[var(--lp-text-muted)] no-underline transition-colors hover:border-[var(--lp-gold-border)] hover:text-[var(--lp-text-primary)]"
                        >
                            Galeria de campo &rarr;
                        </Link>
                    </div>
                }
            />

            {documentosFiltrados.length === 0 ? (
                <div className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] px-6 py-12 text-center shadow-[var(--lp-card-shadow)]">
                    <i className="bi bi-folder2-open text-3xl text-[var(--lp-text-muted)]" aria-hidden="true" />
                    <h3 className="mt-3 text-base font-semibold text-[var(--lp-text-primary)]">
                        Nenhum documento encontrado
                    </h3>
                    <p className="mt-1 text-xs text-[var(--lp-text-muted)]">
                        Ajuste os filtros ou cadastre boletins, contratos e evidências nesta obra.
                    </p>
                </div>
            ) : modoExibicao === "grade" ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                    {documentosFiltrados.map((doc) => {
                        const paleta = PALETAS_CAPA[doc.corCapa];
                        return (
                            <article
                                key={doc.id}
                                className="flex flex-col overflow-hidden rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] shadow-[var(--lp-card-shadow)] transition-transform duration-200 hover:-translate-y-0.5 hover:border-[var(--lp-gold-border)]"
                            >
                                {/* Capa vertical estilo boletim / documento técnico */}
                                <div className="relative aspect-[3/4] w-full overflow-hidden border-b border-[var(--lp-border-soft)] bg-white text-[#111827]">
                                    {doc.imagemUrl ? (
                                        <>
                                            <img
                                                src={doc.imagemUrl}
                                                alt={doc.titulo}
                                                loading="lazy"
                                                className="h-full w-full object-cover"
                                            />
                                            <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-black/55 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur-xs">
                                                <span>CONSTRUCTO</span>
                                                <span>{doc.categoriaEtiqueta}</span>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="relative flex h-full w-full flex-col justify-between p-4">
                                            <div
                                                className={cn(
                                                    "absolute -right-10 -bottom-10 h-44 w-44 rounded-full bg-gradient-to-br opacity-90",
                                                    paleta.acento,
                                                )}
                                                aria-hidden="true"
                                            />
                                            <div
                                                className={cn("absolute left-0 top-0 h-full w-2", paleta.faixa)}
                                                aria-hidden="true"
                                            />
                                            <div className="relative z-10 flex items-center justify-between pl-2">
                                                <span className="text-[10px] font-bold tracking-[0.14em] text-[#374151]">
                                                    CONSTRUCTO
                                                </span>
                                                {doc.codigoNumero && (
                                                    <span className={cn("text-xs font-extrabold", paleta.texto)}>
                                                        {doc.codigoNumero}
                                                    </span>
                                                )}
                                            </div>

                                            <div className="relative z-10 my-auto pl-2 pr-4">
                                                <p className={cn("text-[10px] font-bold uppercase tracking-[0.12em]", paleta.texto)}>
                                                    {doc.categoriaEtiqueta}
                                                </p>
                                                <h4 className="mt-1 line-clamp-3 font-[var(--font-luxury-display)] text-base font-extrabold leading-tight text-[#111827]">
                                                    {doc.titulo}
                                                </h4>
                                                <p className="mt-2 line-clamp-2 text-[11px] font-medium text-[#4B5563]">
                                                    {empreendimento.nome}
                                                </p>
                                            </div>

                                            <div className="relative z-10 flex items-center justify-between pl-2 text-[10px] font-semibold text-[#4B5563]">
                                                <span>{doc.dataExibicao}</span>
                                                <span className="rounded bg-white/85 px-1.5 py-0.5 text-[#111827] shadow-xs">
                                                    {doc.detalheMeta}
                                                </span>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Rodapé do Card (idêntico ao Print 7) */}
                                <div className="flex flex-1 flex-col justify-between p-3.5">
                                    <div>
                                        <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--lp-text-muted)]">
                                            {doc.categoriaEtiqueta}
                                        </p>
                                        <h3 className="mt-1 line-clamp-2 text-xs font-semibold leading-snug text-[var(--lp-text-primary)]">
                                            {doc.titulo}
                                        </h3>
                                        <p className="mt-1 text-[11px] text-[var(--lp-text-muted)]">
                                            {doc.dataExibicao} &middot; {doc.detalheMeta}
                                        </p>
                                    </div>

                                    <div className="mt-3 flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => abrirDocumento(doc)}
                                            className="cursor-pointer rounded-md border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] px-3 py-1 text-[11px] font-medium text-[var(--lp-text-primary)] transition-colors hover:border-[var(--lp-gold-border)] hover:bg-[var(--lp-surface-hover)]"
                                        >
                                            Ver
                                        </button>
                                        <button
                                            type="button"
                                            disabled={baixandoId === doc.id}
                                            onClick={() => void baixarDocumento(doc)}
                                            className="cursor-pointer rounded-md bg-[#16A34A] px-3 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#15803D] disabled:cursor-wait disabled:opacity-65"
                                        >
                                            {baixandoId === doc.id ? "Gerando..." : "Baixar"}
                                        </button>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            ) : (
                <div className="overflow-hidden rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] shadow-[var(--lp-card-shadow)]">
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-xs">
                            <thead>
                                <tr className="border-b border-[var(--lp-border)] bg-[var(--lp-surface-muted)] text-[11px] uppercase tracking-wider text-[var(--lp-text-muted)]">
                                    <th className="px-4 py-3 font-medium">Tipo</th>
                                    <th className="px-4 py-3 font-medium">Documento</th>
                                    <th className="px-4 py-3 font-medium">Referência</th>
                                    <th className="px-4 py-3 font-medium">Data</th>
                                    <th className="px-4 py-3 text-right font-medium">Ações</th>
                                </tr>
                            </thead>
                            <tbody>
                                {documentosFiltrados.map((doc) => (
                                    <tr
                                        key={doc.id}
                                        className="border-b border-[var(--lp-border-soft)] last:border-b-0 hover:bg-[var(--lp-surface-hover)]/50"
                                    >
                                        <td className="px-4 py-3 font-semibold text-[var(--lp-gold-text)]">
                                            {doc.categoriaEtiqueta}
                                        </td>
                                        <td className="px-4 py-3 font-medium text-[var(--lp-text-primary)]">
                                            {doc.titulo}
                                        </td>
                                        <td className="px-4 py-3 text-[var(--lp-text-muted)]">
                                            {doc.detalheMeta}
                                        </td>
                                        <td className="px-4 py-3 text-[var(--lp-text-muted)]">
                                            {doc.dataExibicao}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="inline-flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => abrirDocumento(doc)}
                                                    className="cursor-pointer rounded border border-[var(--lp-border)] px-2.5 py-1 text-[11px] font-medium text-[var(--lp-text-primary)]"
                                                >
                                                    Ver
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={baixandoId === doc.id}
                                                    onClick={() => void baixarDocumento(doc)}
                                                    className="cursor-pointer rounded bg-[#16A34A] px-2.5 py-1 text-[11px] font-semibold text-white disabled:cursor-wait disabled:opacity-65"
                                                >
                                                    {baixandoId === doc.id ? "Gerando..." : "Baixar"}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Modal simples de visualização rápida do documento */}
            {documentoAtivo && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={documentoAtivo.titulo}
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) setDocumentoAtivo(null);
                    }}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
                >
                    <div className="w-full max-w-lg rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-5 shadow-2xl">
                        <div className="flex items-start justify-between gap-3 border-b border-[var(--lp-border-soft)] pb-3">
                            <div>
                                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--lp-gold-text)]">
                                    {documentoAtivo.categoriaEtiqueta}
                                </p>
                                <h3 className="mt-0.5 text-base font-semibold text-[var(--lp-text-primary)]">
                                    {documentoAtivo.titulo}
                                </h3>
                            </div>
                            <button
                                type="button"
                                aria-label="Fechar visualização"
                                onClick={() => setDocumentoAtivo(null)}
                                className="cursor-pointer rounded-lg p-1.5 text-[var(--lp-text-muted)] hover:bg-[var(--lp-surface-hover)] hover:text-[var(--lp-text-primary)]"
                            >
                                <i className="bi bi-x-lg text-sm" aria-hidden="true" />
                            </button>
                        </div>

                        {documentoAtivo.imagemUrl && (
                            <img
                                src={documentoAtivo.imagemUrl}
                                alt={documentoAtivo.titulo}
                                className="mt-4 max-h-72 w-full rounded-xl object-cover"
                            />
                        )}

                        <p className="mt-4 text-xs leading-relaxed text-[var(--lp-text-body)]">
                            {documentoAtivo.descricaoCompleta}
                        </p>

                        <div className="mt-4 flex items-center justify-between border-t border-[var(--lp-border-soft)] pt-3 text-xs text-[var(--lp-text-muted)]">
                            <span>
                                {documentoAtivo.dataExibicao} &middot; {documentoAtivo.detalheMeta}
                            </span>
                            <button
                                type="button"
                                onClick={() => setDocumentoAtivo(null)}
                                className="cursor-pointer rounded-lg bg-[var(--lp-gold)] px-4 py-1.5 text-xs font-semibold text-[var(--lp-btn-gold-text)]"
                            >
                                Fechar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
