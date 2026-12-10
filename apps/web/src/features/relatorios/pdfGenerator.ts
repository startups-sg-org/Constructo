import { useCallback, useState } from "react";
import * as pdfCanvas from "./pdfCanvas";
import { pdfText } from "./pdfCanvas";
import { drawSection } from "./pdfDraw";
import {
    drawBackCover,
    drawCover,
    drawFooter,
    drawHeader,
    sectionBoxes,
} from "./pdfLayout";
import { INK } from "./pdfStyles";
import type { ChartImage, RelatorioSpec } from "./pdfTypes";

export interface OpcoesGeracaoPdf {
    /** URL opcional de foto de capa do empreendimento (ex.: fachada ou evidência principal). */
    coverPhotoUrl?: string | null;
}

const DEFAULT_ATTRIBUTION = "Constructo • Sistema de Gestão de Engenharia e Incorporação";

/** Pré-carrega fotos declaradas nas seções do tipo `photos` identificando falhas reais de carregamento. */
async function hidratarImagensRelatorio(
    spec: RelatorioSpec,
    coverPhotoUrl?: string | null,
): Promise<{
    logoBrandPng: ChartImage | null;
    logoWhitePng: ChartImage | null;
    coverPhoto: ChartImage | null;
    photoMap: Map<string, ChartImage>;
    failedUrls: Set<string>;
}> {
    const urlsFotos = new Set<string>();
    for (const page of spec.pages) {
        for (const sec of page.sections) {
            if (sec.kind === "photos") {
                for (const item of sec.items) {
                    if (item.url && !item.image) {
                        urlsFotos.add(item.url);
                    }
                }
            }
        }
    }

    const canvasDisponivel =
        typeof document !== "undefined" &&
        Boolean(document.createElement("canvas").getContext("2d"));

    const [logoBrandPng, logoWhitePng, coverPhoto, ...photoEntries] = await Promise.all([
        pdfCanvas.rasterizeSvgStringToPng(
            pdfCanvas.constructoLogoSvg(spec.palette.accent, spec.palette.dark),
            120,
            120,
        ),
        pdfCanvas.rasterizeSvgStringToPng(
            pdfCanvas.constructoLogoSvg(spec.palette.accent, INK.white),
            120,
            120,
        ),
        coverPhotoUrl
            ? pdfCanvas.rasterizeUrlToPng(coverPhotoUrl, 1200)
            : Promise.resolve(null),
        ...Array.from(urlsFotos).map(async (url) => {
            const img = await pdfCanvas.rasterizeUrlToPng(url, 900);
            return [url, img] as const;
        }),
    ]);

    const photoMap = new Map<string, ChartImage>();
    const failedUrls = new Set<string>();
    for (const [url, img] of photoEntries) {
        if (img) {
            photoMap.set(url, img);
        } else if (canvasDisponivel) {
            failedUrls.add(url);
        }
    }

    return { logoBrandPng, logoWhitePng, coverPhoto, photoMap, failedUrls };
}

/**
 * Compila o documento `jsPDF` A4 em memória sem acionar download imediato, permitindo
 * pré-visualização, obtenção do blob ou inspeção em testes automatizados.
 */
export async function compilarDocumentoPdf(
    spec: RelatorioSpec,
    opcoes: OpcoesGeracaoPdf = {},
) {
    const [{ jsPDF }, assets] = await Promise.all([
        import("jspdf"),
        hidratarImagensRelatorio(spec, opcoes.coverPhotoUrl),
    ]);

    const doc = new jsPDF({
        orientation: "portrait",
        unit: "pt",
        format: "a4",
        compress: true,
    });

    doc.setProperties({
        title: pdfText(spec.cover.title),
        subject: pdfText(spec.cover.subtitle),
        author: "Constructo Engenharia",
        creator: "Constructo PDF Engine",
    });

    const falhaImagemCritica = Boolean(spec.requireAllPhotos && assets.failedUrls.size > 0);
    const baseCover = assets.coverPhoto
        ? { ...spec.cover, photo: assets.coverPhoto }
        : spec.cover;
    const coverInfo = falhaImagemCritica
        ? {
              ...baseCover,
              stats: (baseCover.stats ?? []).map((st) =>
                  st.label.toLowerCase().includes("auditoria")
                      ? { ...st, value: "PENDENTE (IMAGEM)" }
                      : st,
              ),
          }
        : baseCover;
    drawCover(doc, coverInfo, spec.palette, assets.logoBrandPng, assets.logoWhitePng);

    // Páginas internas
    const totalContentPages = spec.pages.length;
    const totalPages =
        1 + totalContentPages + (spec.backCover ? 1 : 0);

    spec.pages.forEach((page, pageIdx) => {
        doc.addPage("a4", "portrait");
        const pageNumber = pageIdx + 2;

        drawHeader(
            doc,
            spec.cover.title,
            page.sectionTag,
            pageNumber,
            totalPages,
            spec.palette,
        );

        const hydratedSections = page.sections.map((sec) => {
            if (sec.kind === "notes" && sec.id === "bm-verificacoes-4pontos" && falhaImagemCritica) {
                return {
                    ...sec,
                    items: [
                        {
                            title: "FALHA DE CARREGAMENTO — Evidências Fotográficas",
                            badge: "BLOQUEANTE",
                            tone: "critico" as const,
                            body: `${assets.failedUrls.size} imagem(ns) do anexo fotográfico não pôde(puderam) ser carregada(s) no momento da geração do PDF. Status rebaixado para PENDENTE DE REVISÃO até restabelecer o lastro visual.`,
                        },
                        ...sec.items,
                    ],
                };
            }
            if (sec.kind !== "photos") return sec;
            return {
                ...sec,
                items: sec.items.map((item) => ({
                    ...item,
                    image: item.image ?? (item.url ? assets.photoMap.get(item.url) ?? null : null),
                })),
            };
        });

        const boxes = sectionBoxes(hydratedSections);
        for (const box of boxes) {
            drawSection(doc, box, spec.palette);
        }

        drawFooter(
            doc,
            spec.sources,
            spec.filterSummary,
            assets.logoBrandPng,
            spec.attribution ?? DEFAULT_ATTRIBUTION,
        );
    });

    // Contracapa opcional
    if (spec.backCover) {
        doc.addPage("a4", "portrait");
        drawBackCover(doc, spec.backCover, spec.palette, assets.logoWhitePng);
    }

    const safeFilename = spec.filename.endsWith(".pdf")
        ? spec.filename
        : `${spec.filename}.pdf`;
    return {
        doc,
        filename: safeFilename,
        falhaImagemCritica,
        failedPhotosCount: assets.failedUrls.size,
    };
}

/**
 * Monta e faz o download do PDF A4 completo diretamente no cliente usando importação
 * sob demanda de `jspdf` (não impacta o bundle inicial da aplicação).
 */
export async function gerarEBaixarRelatorioPdf(
    spec: RelatorioSpec,
    opcoes: OpcoesGeracaoPdf = {},
): Promise<void> {
    const { doc, filename } = await compilarDocumentoPdf(spec, opcoes);
    doc.save(filename);
}

/**
 * Hook single-flight para acionar a geração de PDF a partir de botões da interface,
 * evitando múltiplos cliques simultâneos enquanto imagens e gráficos estão sendo rasterizados.
 */
export function useGeradorRelatorioPdf() {
    const [gerando, setGerando] = useState(false);
    const [erroPdf, setErroPdf] = useState<string | null>(null);

    const baixarPdf = useCallback(
        async (
            montarSpec: () => RelatorioSpec | Promise<RelatorioSpec>,
            opcoes: OpcoesGeracaoPdf = {},
        ) => {
            if (gerando) return;
            setGerando(true);
            setErroPdf(null);
            try {
                const spec = await montarSpec();
                await gerarEBaixarRelatorioPdf(spec, opcoes);
            } catch (err) {
                setErroPdf(
                    err instanceof Error
                        ? err.message
                        : "Não foi possível gerar o arquivo PDF.",
                );
            } finally {
                setGerando(false);
            }
        },
        [gerando],
    );

    return { gerando, erroPdf, baixarPdf };
}
