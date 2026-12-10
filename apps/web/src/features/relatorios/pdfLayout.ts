import type { jsPDF } from "jspdf";
import {
    ellipsize,
    fillPolygon,
    fitSize,
    hairline,
    isLight,
    pdfText,
    roundRect,
    tint,
    wrap,
} from "./pdfCanvas";
import {
    COVER,
    FOOTER,
    HEADER,
    INK,
    PAGE,
    SECTION,
    SECTION_HEADING,
    TABLE,
} from "./pdfStyles";
import type {
    BackCoverInfo,
    ChartImage,
    CoverInfo,
    NoteItem,
    PaginaRelatorio,
    Palette,
    SecaoLayout,
    SecaoRelatorio,
    TableColumnSpec,
} from "./pdfTypes";

export interface PositionedBox {
    x: number;
    y: number;
    w: number;
    h: number;
    section: SecaoRelatorio;
}

const LAYOUT_SPAN: Record<SecaoLayout, number> = {
    full: 12,
    "two-thirds": 8,
    half: 6,
    third: 4,
    quarter: 3,
};

const WEIGHT_BY_KIND: Record<SecaoRelatorio["kind"], number> = {
    highlight: 145,
    facts: 155,
    notes: 195,
    composition: 165,
    columns: 185,
    line: 185,
    bars: 195,
    ranking: 195,
    chart: 225,
    table: 220,
    photos: 250,
    signatures: 155,
};

/** Calcula quantos pontos de altura uma seção idealmente precisa antes da distribuição de página. */
export function estimateSectionWeight(section: SecaoRelatorio): number {
    switch (section.kind) {
        case "table": {
            const hasWrappedCols = section.columns.some((c) => c.wrap);
            const avgRowH = hasWrappedCols ? TABLE.rowHeight * 1.45 : TABLE.rowHeight;
            const rows = Math.min(section.rows.length, 32);
            return 72 + TABLE.headerHeight + rows * avgRowH;
        }
        case "facts": {
            const cols = section.columns ?? 2;
            const rows = Math.ceil(section.items.length / cols);
            return 56 + rows * 34;
        }
        case "notes": {
            const chars = section.items.reduce(
                (acc, item) => acc + item.title.length + item.body.length,
                0,
            );
            const estLines = Math.max(section.items.length * 2, Math.ceil(chars / 72));
            return 58 + section.items.length * 22 + estLines * 11;
        }
        case "bars":
        case "ranking": {
            return 64 + Math.min(section.items.length, 14) * 20;
        }
        case "photos": {
            const cols = section.columns ?? 2;
            const rows = Math.ceil(section.items.length / cols);
            return 58 + rows * 168;
        }
        case "signatures": {
            const rows = Math.ceil(section.items.length / 2);
            return 56 + rows * 68;
        }
        case "highlight": {
            const pills = section.data.breakdown?.length ?? 0;
            return 135 + (pills > 0 ? 44 : 0);
        }
        default:
            return WEIGHT_BY_KIND[section.kind];
    }
}

/** Calcula quantas linhas de tabela cabem numa altura disponível em pt, respeitando o mínimo anti-órfã. */
export function rowsThatFit(availableHeight: number): number {
    const bodyHeight = availableHeight - SECTION_HEADING.ruleY - 40 - TABLE.headerHeight;
    if (bodyHeight <= 0) return 0;
    const count = Math.floor(bodyHeight / TABLE.rowHeight);
    return count >= TABLE.minRows ? Math.min(count, TABLE.maxRows) : 0;
}

/** Quebra notas extensas entre páginas quando o texto acumulado ultrapassa o orçamento da página. */
export function splitNote(item: NoteItem, maxCharsPerBlock = 620): NoteItem[] {
    const clean = pdfText(item.body).trim();
    if (clean.length <= maxCharsPerBlock) return [item];

    const sentences = clean.split(/(?<=[.!?])\s+/);
    const parts: NoteItem[] = [];
    let buffer = "";

    for (const sentence of sentences) {
        if ((buffer + " " + sentence).trim().length > maxCharsPerBlock && buffer) {
            parts.push({
                ...item,
                title: parts.length === 0 ? item.title : `${item.title} (cont.)`,
                body: buffer.trim(),
            });
            buffer = sentence;
        } else {
            buffer = (buffer + " " + sentence).trim();
        }
    }
    if (buffer) {
        parts.push({
            ...item,
            title: parts.length === 0 ? item.title : `${item.title} (cont.)`,
            body: buffer.trim(),
        });
    }
    return parts.length > 0 ? parts : [item];
}

/** Quebra uma tabela extensa em fatias de páginas sem linhas órfãs no rodapé. */
export function tableBlock(
    base: Omit<Extract<SecaoRelatorio, { kind: "table" }>, "rows">,
    rows: string[][],
    rowsPerPage = 24,
): Array<Extract<SecaoRelatorio, { kind: "table" }>> {
    if (rows.length <= rowsPerPage) {
        return [{ ...base, rows }];
    }
    const chunks: Array<Extract<SecaoRelatorio, { kind: "table" }>> = [];
    for (let i = 0; i < rows.length; i += rowsPerPage) {
        const slice = rows.slice(i, i + rowsPerPage);
        const isLast = i + rowsPerPage >= rows.length;
        chunks.push({
            ...base,
            id: `${base.id}-p${chunks.length + 1}`,
            title: chunks.length === 0 ? base.title : `${base.title} (cont.)`,
            rows: slice,
            highlightLastRow: isLast ? base.highlightLastRow : false,
        });
    }
    return chunks;
}

/**
 * Fluxo automático de paginação para painéis e dossiês em formato retrato A4.
 * Garante que seções lado a lado compartilhem a linha e que seções maiores abram nova página
 * quando o espaço restante fica abaixo do mínimo confortável.
 */
export class PageFlow {
    private pages: PaginaRelatorio[] = [];
    private current: SecaoRelatorio[] = [];
    private currentTag = "Análise";
    private usedY = 0;
    private readonly usableHeight = SECTION.bottom - SECTION.top;

    constructor(initialTag = "Visão Executiva") {
        this.currentTag = initialTag;
    }

    /** Adiciona uma seção isolada ou um par lado a lado (`half` + `half`) na página atual ou na seguinte. */
    add(section: SecaoRelatorio, sectionTag?: string): this {
        if (sectionTag && this.current.length === 0) {
            this.currentTag = sectionTag;
        }

        const span = LAYOUT_SPAN[section.layout ?? "full"];
        const weight = estimateSectionWeight(section);

        // Verifica se a seção cabe junto à última linha em aberto (grade 12 colunas)
        const lastRowRemaining = this.openRowRemainingSpan();
        if (span <= lastRowRemaining && this.current.length > 0) {
            const last = this.current[this.current.length - 1];
            const prevWeight = estimateSectionWeight(last);
            const delta = Math.max(0, weight - prevWeight);
            if (this.usedY + delta <= this.usableHeight + 18) {
                this.current.push(section);
                this.usedY += delta;
                return this;
            }
        }

        const needed = weight + (this.current.length > 0 ? SECTION.gap : 0);
        if (this.current.length > 0 && this.usedY + needed > this.usableHeight + 14) {
            this.flush(sectionTag ?? this.currentTag);
        } else if (sectionTag && this.current.length === 0) {
            this.currentTag = sectionTag;
        }

        this.current.push(section);
        this.usedY += (this.current.length > 1 ? SECTION.gap : 0) + weight;
        return this;
    }

    /** Inicia explicitamente uma nova página com etiqueta própria (mantendo páginas limpas e temáticas). */
    nextPage(sectionTag: string): this {
        if (this.current.length > 0) {
            this.flush(sectionTag);
        } else {
            this.currentTag = sectionTag;
        }
        return this;
    }

    private openRowRemainingSpan(): number {
        if (this.current.length === 0) return 12;
        let rowSpan = 0;
        for (const s of this.current) {
            const sp = LAYOUT_SPAN[s.layout ?? "full"];
            if (rowSpan + sp > 12) {
                rowSpan = sp;
            } else {
                rowSpan += sp;
            }
        }
        return rowSpan === 12 ? 0 : 12 - rowSpan;
    }

    private flush(nextTag: string): void {
        if (this.current.length > 0) {
            this.pages.push({
                sectionTag: this.currentTag,
                sections: this.current,
            });
            this.current = [];
            this.usedY = 0;
        }
        this.currentTag = nextTag;
    }

    build(): PaginaRelatorio[] {
        if (this.current.length > 0) {
            this.pages.push({
                sectionTag: this.currentTag,
                sections: this.current,
            });
            this.current = [];
            this.usedY = 0;
        }
        return this.pages;
    }
}

/** Calcula os retângulos `(x, y, w, h)` proporcionais das seções de uma página. */
export function sectionBoxes(sections: SecaoRelatorio[]): PositionedBox[] {
    if (sections.length === 0) return [];

    type RowGroup = SecaoRelatorio[];
    const rows: RowGroup[] = [];
    let currentRow: RowGroup = [];
    let currentSpan = 0;

    for (const sec of sections) {
        const span = LAYOUT_SPAN[sec.layout ?? "full"];
        if (currentRow.length > 0 && currentSpan + span > 12) {
            rows.push(currentRow);
            currentRow = [sec];
            currentSpan = span;
        } else {
            currentRow.push(sec);
            currentSpan += span;
        }
    }
    if (currentRow.length > 0) rows.push(currentRow);

    const usableWidth = PAGE.width - PAGE.margin * 2;
    const totalAvailableHeight =
        SECTION.bottom - SECTION.top - SECTION.gap * Math.max(0, rows.length - 1);

    const rowWeights = rows.map((row) =>
        Math.max(...row.map((sec) => estimateSectionWeight(sec))),
    );
    const sumWeights = rowWeights.reduce((a, b) => a + b, 0) || 1;

    // Se a página estiver folgada, evita esticar excessivamente cartões curtos
    const naturalTotal = rowWeights.reduce((a, b) => a + b, 0);
    const effectiveHeight =
        naturalTotal < totalAvailableHeight * 0.78
            ? Math.min(totalAvailableHeight, naturalTotal * 1.15)
            : totalAvailableHeight;

    const boxes: PositionedBox[] = [];
    let cursorY = SECTION.top;

    rows.forEach((row, rIdx) => {
        const rowH = Math.max(
            78,
            (rowWeights[rIdx] / sumWeights) * effectiveHeight,
        );
        const totalRowSpan = row.reduce(
            (acc, sec) => acc + LAYOUT_SPAN[sec.layout ?? "full"],
            0,
        );
        const gapCount = Math.max(0, row.length - 1);
        const availRowW = usableWidth - gapCount * SECTION.colGap;
        let cursorX = PAGE.margin;

        for (const sec of row) {
            const secSpan = LAYOUT_SPAN[sec.layout ?? "full"];
            const secW = (secSpan / Math.max(1, totalRowSpan)) * availRowW;
            boxes.push({
                x: cursorX,
                y: cursorY,
                w: secW,
                h: rowH,
                section: sec,
            });
            cursorX += secW + SECTION.colGap;
        }
        cursorY += rowH + SECTION.gap;
    });

    return boxes;
}

/** Mede larguras proporcionais para colunas de tabela garantindo largura integral às colunas numéricas. */
export function computeTableColumnWidths(
    doc: jsPDF,
    columns: TableColumnSpec[],
    rows: string[][],
    availableWidth: number,
): number[] {
    if (columns.length === 0) return [];
    const sampleRows = rows.slice(0, 80);

    const measured = columns.map((col, idx) => {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(TABLE.headerFontSize);
        let maxW = doc.getTextWidth(pdfText(col.label)) + TABLE.cellPaddingX * 2 + 4;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(TABLE.fontSize);
        for (const r of sampleRows) {
            const lines = pdfText(r[idx] ?? "").split("\n");
            for (const part of lines) {
                const w = doc.getTextWidth(part) + TABLE.cellPaddingX * 2 + 4;
                if (w > maxW) maxW = w;
            }
        }
        const minW = col.minWidth ?? TABLE.minColumnWidth;
        const capW = col.noEllipsize ? Math.max(minW, maxW) : (col.maxWidth ?? TABLE.maxColumnWidth);
        return {
            col,
            desired: Math.max(minW, Math.min(capW, maxW)),
            minW,
        };
    });

    const fixedIndices = new Set<number>();
    let reservedW = 0;
    measured.forEach((m, idx) => {
        if (m.col.noEllipsize) {
            fixedIndices.add(idx);
            reservedW += m.desired;
        }
    });

    // Se todas as colunas fixas juntas excederem a largura útil, escalona proporcionalmente
    if (reservedW >= availableWidth * 0.86 || fixedIndices.size === columns.length) {
        const sum = measured.reduce((acc, m) => acc + m.desired, 0) || 1;
        return measured.map((m) => (m.desired / sum) * availableWidth);
    }

    const remainingW = Math.max(40, availableWidth - reservedW);
    const flexDesiredSum =
        measured.reduce(
            (acc, m, idx) => (fixedIndices.has(idx) ? acc : acc + m.desired),
            0,
        ) || 1;

    return measured.map((m, idx) =>
        fixedIndices.has(idx)
            ? m.desired
            : Math.max(m.minW * 0.85, (m.desired / flexDesiredSum) * remainingW),
    );
}

/** Desenha a capa editorial A4 com faixa geométrica, foto do empreendimento e métricas-chave. */
export function drawCover(
    doc: jsPDF,
    cover: CoverInfo,
    palette: Palette,
    logoBrandPng: ChartImage | null,
    logoWhitePng: ChartImage | null,
): void {
    // Fundo claro limpo + faixa geométrica lateral escura + filete dourado
    doc.setFillColor(INK.surface);
    doc.rect(0, 0, PAGE.width, PAGE.height, "F");

    fillPolygon(doc, COVER.accentPolygon, palette.dark);
    fillPolygon(
        doc,
        [
            [351, 0],
            [360, 0],
            [240, 841.89],
            [231, 841.89],
        ],
        palette.accent,
    );

    // Anéis concêntricos arquitetônicos sutis no painel escuro
    doc.saveGraphicsState();
    doc.setDrawColor(tint(palette.dark, 0.12));
    doc.setLineWidth(1.2);
    doc.circle(475, 580, 120, "S");
    doc.circle(475, 580, 175, "S");
    doc.circle(475, 580, 230, "S");
    doc.restoreGraphicsState();

    // Foto de capa do empreendimento à direita com moldura editorial
    if (cover.photo) {
        const cardX = 338;
        const cardY = 128;
        const cardW = 216;
        const cardH = 278;

        roundRect(doc, cardX - 4, cardY - 4, cardW + 8, cardH + 8, 8, INK.white);
        const ratio = cover.photo.width / Math.max(1, cover.photo.height);
        let drawW = cardW;
        let drawH = cardW / ratio;
        if (drawH < cardH) {
            drawH = cardH;
            drawW = cardH * ratio;
        }
        const offsetX = cardX - (drawW - cardW) / 2;
        const offsetY = cardY - (drawH - cardH) / 2;

        doc.saveGraphicsState();
        doc.roundedRect(cardX, cardY, cardW, cardH, 6, 6, null);
        // Usa recorte nativo via clip quando disponível ou desenha ajustado à moldura
        doc.addImage(cover.photo.dataUrl, "JPEG", cardX, cardY, cardW, cardH);
        void offsetX;
        void offsetY;
        doc.restoreGraphicsState();

        // Legenda sobre a base da moldura
        if (cover.photoCaption) {
            roundRect(
                doc,
                cardX,
                cardY + cardH + 10,
                cardW,
                22,
                4,
                tint(palette.dark, 0.08),
            );
            doc.setFont("helvetica", "bold");
            doc.setFontSize(7.5);
            doc.setTextColor(INK.white);
            doc.text(
                ellipsize(doc, cover.photoCaption, cardW - 14),
                cardX + 7,
                cardY + cardH + 23.5,
            );
        }
    }

    // Marca Constructo no topo esquerdo
    if (logoBrandPng) {
        doc.addImage(
            logoBrandPng.dataUrl,
            "PNG",
            COVER.logo.x,
            COVER.logo.y,
            COVER.logo.size,
            COVER.logo.size,
        );
    } else if (logoWhitePng) {
        doc.addImage(
            logoWhitePng.dataUrl,
            "PNG",
            COVER.logo.x,
            COVER.logo.y,
            COVER.logo.size,
            COVER.logo.size,
        );
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(palette.dark);
    doc.text("CONSTRUCTO", COVER.logo.x + COVER.logo.size + 8, COVER.logo.y + 11);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(INK.muted);
    doc.text(
        pdfText("Engenharia, Medicoes & Controle Financeiro"),
        COVER.logo.x + COVER.logo.size + 8,
        COVER.logo.y + 21,
    );

    // Eyebrow / Tag do módulo
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(palette.primary);
    doc.text(pdfText(cover.module.toUpperCase()), PAGE.margin, COVER.moduleY + 12);

    // Título principal da capa
    doc.setFont("helvetica", "bold");
    const titleLines = wrap(doc, cover.title, COVER.titleWidth);
    const titleSize = fitSize(
        doc,
        titleLines[0] ?? cover.title,
        COVER.titleWidth,
        COVER.titleSize,
        20,
    );
    doc.setFontSize(titleSize);
    doc.setTextColor(INK.text);
    let yCursor = COVER.titleY;
    for (const line of titleLines.slice(0, 4)) {
        doc.text(line, PAGE.margin, yCursor);
        yCursor += titleSize + 5;
    }

    // Subtítulo descritivo
    yCursor += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(COVER.subtitleSize);
    doc.setTextColor(INK.muted);
    const subLines = wrap(doc, cover.subtitle, COVER.subtitleWidth);
    for (const line of subLines.slice(0, 5)) {
        doc.text(line, PAGE.margin, yCursor);
        yCursor += COVER.subtitleLeading;
    }

    // Filete dourado + período/status
    yCursor += 10;
    doc.setDrawColor(palette.accent);
    doc.setLineWidth(2.4);
    doc.line(PAGE.margin, yCursor, PAGE.margin + COVER.ruleLength, yCursor);

    if (cover.period || cover.tag) {
        yCursor += 20;
        if (cover.tag) {
            const pillW = Math.min(260, doc.getTextWidth(pdfText(cover.tag)) + 18);
            const pillBg = palette.primary;
            roundRect(doc, PAGE.margin, yCursor - 11, pillW, 18, 4, pillBg);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(8);
            doc.setTextColor(isLight(pillBg) ? INK.text : INK.white);
            doc.text(pdfText(cover.tag), PAGE.margin + 9, yCursor + 0.5);
            yCursor += 20;
        }
        if (cover.period) {
            doc.setFont("helvetica", "bold");
            doc.setFontSize(9.5);
            doc.setTextColor(INK.text);
            doc.text(pdfText(cover.period), PAGE.margin, yCursor);
        }
    }

    // Faixa de KPIs na base da capa
    const stats = cover.stats ?? [];
    if (stats.length > 0) {
        const maxStats = stats.slice(0, 4);
        const totalW = PAGE.width - PAGE.margin * 2;
        const gap = 10;
        const cardW = (totalW - gap * (maxStats.length - 1)) / maxStats.length;
        const cardY = COVER.statsBottom - COVER.statHeight;

        maxStats.forEach((st, idx) => {
            const cardX = COVER.statsX + idx * (cardW + gap);
            roundRect(
                doc,
                cardX,
                cardY,
                cardW,
                COVER.statHeight,
                6,
                INK.white,
                INK.border,
                0.8,
            );
            // Barra superior dourada no card da capa
            roundRect(doc, cardX, cardY, cardW, 3, 1.5, palette.accent);

            doc.setFont("helvetica", "bold");
            doc.setFontSize(7.2);
            doc.setTextColor(INK.subtle);
            doc.text(
                ellipsize(doc, st.label.toUpperCase(), cardW - 14),
                cardX + 8,
                cardY + 17,
            );

            doc.setFont("helvetica", "bold");
            const valSize = fitSize(
                doc,
                st.value,
                cardW - 14,
                COVER.statValueSize,
                10,
            );
            doc.setFontSize(valSize);
            doc.setTextColor(INK.text);
            doc.text(ellipsize(doc, st.value, cardW - 14), cardX + 8, cardY + 39);
        });
    }

    // Rodapé da capa
    hairline(doc, PAGE.margin, COVER.footerBottom - 18, PAGE.width - PAGE.margin, COVER.footerBottom - 18, INK.border);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(INK.subtle);
    doc.text(
        pdfText("Documento técnico oficial gerado eletronicamente pelo sistema Constructo."),
        PAGE.margin,
        COVER.footerBottom,
    );
}

/** Cabeçalho institucional de páginas internas. */
export function drawHeader(
    doc: jsPDF,
    title: string,
    sectionTag: string,
    pageNum: number,
    totalPages: number,
    palette: Palette,
): void {
    // Faixa superior
    doc.setFillColor(palette.dark);
    doc.rect(0, 0, PAGE.width, HEADER.stripeHeight, "F");
    doc.setFillColor(palette.accent);
    doc.rect(PAGE.width * 0.65, 0, PAGE.width * 0.35, HEADER.stripeHeight, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(palette.primary);
    doc.text("CONSTRUCTO  |  RELATORIO EXECUTIVO", PAGE.margin, HEADER.brandY);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(HEADER.titleSize);
    doc.setTextColor(INK.text);
    doc.text(
        ellipsize(doc, title, PAGE.width - PAGE.margin * 2 - 90),
        PAGE.margin,
        HEADER.titleY,
    );

    doc.setFont("helvetica", "normal");
    doc.setFontSize(HEADER.rightSize);
    doc.setTextColor(INK.subtle);
    doc.text(
        pdfText(`Pagina ${pageNum} de ${totalPages}`),
        PAGE.width - PAGE.margin,
        HEADER.titleY,
        { align: "right" },
    );

    hairline(doc, PAGE.margin, HEADER.ruleY, PAGE.width - PAGE.margin, HEADER.ruleY, INK.border);

    // Pílula de seção + linha horizontal
    const tagClean = pdfText(sectionTag.toUpperCase());
    doc.setFont("helvetica", "bold");
    doc.setFontSize(SECTION_HEADING.pillSize);
    const pillW = Math.min(260, doc.getTextWidth(tagClean) + SECTION_HEADING.pillPaddingX * 2);
    roundRect(
        doc,
        PAGE.margin,
        SECTION_HEADING.y,
        pillW,
        SECTION_HEADING.pillHeight,
        3.5,
        palette.primary,
    );
    doc.setTextColor(isLight(palette.primary) ? INK.text : INK.white);
    doc.text(tagClean, PAGE.margin + SECTION_HEADING.pillPaddingX, SECTION_HEADING.y + 10.5);

    hairline(
        doc,
        PAGE.margin + pillW + 8,
        SECTION_HEADING.y + SECTION_HEADING.pillHeight / 2,
        PAGE.width - PAGE.margin,
        SECTION_HEADING.y + SECTION_HEADING.pillHeight / 2,
        INK.faint,
    );
}

/** Rodapé editorial com fontes, filtros aplicados e assinatura institucional. */
export function drawFooter(
    doc: jsPDF,
    sources: string[],
    filterSummary: string,
    logoBrandPng: ChartImage | null,
    attribution: string,
): void {
    hairline(doc, PAGE.margin, FOOTER.ruleY, PAGE.width - PAGE.margin, FOOTER.ruleY, INK.border);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(FOOTER.fontSize);
    doc.setTextColor(INK.subtle);

    const srcText = `Fontes: ${sources.join(" • ")}`;
    doc.text(
        ellipsize(doc, srcText, PAGE.width - PAGE.margin * 2),
        PAGE.margin,
        FOOTER.sourceY,
    );

    const fltText = `Parametros: ${filterSummary}`;
    doc.text(
        ellipsize(doc, fltText, PAGE.width - PAGE.margin * 2),
        PAGE.margin,
        FOOTER.filterY,
    );

    if (logoBrandPng) {
        doc.addImage(
            logoBrandPng.dataUrl,
            "PNG",
            PAGE.margin,
            FOOTER.brandY - 10,
            FOOTER.logoSize,
            FOOTER.logoSize,
        );
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(INK.text);
    doc.text("CONSTRUCTO", PAGE.margin + (logoBrandPng ? FOOTER.logoSize + 6 : 0), FOOTER.brandY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(FOOTER.fontSize);
    doc.setTextColor(INK.subtle);
    doc.text(
        pdfText(attribution),
        PAGE.width - PAGE.margin,
        FOOTER.brandY,
        { align: "right" },
    );
}

/** Contracapa institucional com resumo completo de filtros, parâmetros e rastreabilidade. */
export function drawBackCover(
    doc: jsPDF,
    backCover: BackCoverInfo,
    palette: Palette,
    logoWhitePng: ChartImage | null,
): void {
    doc.setFillColor(palette.dark);
    doc.rect(0, 0, PAGE.width, PAGE.height, "F");

    // Acento geométrico superior direito
    fillPolygon(
        doc,
        [
            [390, 0],
            [595.28, 0],
            [595.28, 220],
        ],
        tint(palette.dark, 0.08),
    );
    doc.setDrawColor(palette.accent);
    doc.setLineWidth(1.5);
    doc.circle(490, 740, 120, "S");
    doc.circle(490, 740, 170, "S");

    if (logoWhitePng) {
        doc.addImage(logoWhitePng.dataUrl, "PNG", PAGE.margin, 54, 24, 24);
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(INK.white);
    doc.text("CONSTRUCTO", PAGE.margin + (logoWhitePng ? 32 : 0), 70);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(palette.accent);
    doc.text(pdfText(backCover.module.toUpperCase()), PAGE.margin, 126);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(INK.white);
    const titleLines = wrap(doc, backCover.title, PAGE.width - PAGE.margin * 2);
    let y = 154;
    for (const line of titleLines) {
        doc.text(line, PAGE.margin, y);
        y += 26;
    }

    if (backCover.subtitle) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10.5);
        doc.setTextColor(INK.faint);
        const subLines = wrap(doc, backCover.subtitle, PAGE.width - PAGE.margin * 2);
        for (const line of subLines) {
            doc.text(line, PAGE.margin, y);
            y += 15;
        }
    }

    y += 18;
    roundRect(
        doc,
        PAGE.margin,
        y,
        PAGE.width - PAGE.margin * 2,
        Math.min(440, Math.max(120, 48 + backCover.filters.length * 28)),
        6,
        tint(palette.dark, 0.07),
        tint(palette.dark, 0.18),
        0.8,
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(palette.accent);
    doc.text(pdfText("RASTREABILIDADE E PARAMETROS APLICADOS"), PAGE.margin + 16, y + 22);

    let rowY = y + 42;
    for (const item of backCover.filters) {
        if (rowY > 730) break;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.2);
        doc.setTextColor(INK.faint);
        doc.text(pdfText(item.label), PAGE.margin + 16, rowY);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.8);
        doc.setTextColor(INK.white);
        doc.text(
            ellipsize(doc, item.value, PAGE.width - PAGE.margin * 2 - 180),
            PAGE.margin + 160,
            rowY,
        );
        hairline(
            doc,
            PAGE.margin + 16,
            rowY + 8,
            PAGE.width - PAGE.margin - 16,
            rowY + 8,
            tint(palette.dark, 0.14),
        );
        rowY += 26;
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(INK.subtle);
    doc.text(
        pdfText(`Emitido em ${backCover.generatedAt} • Sistema Constructo de Engenharia e Incorporacao`),
        PAGE.margin,
        792,
    );
}
