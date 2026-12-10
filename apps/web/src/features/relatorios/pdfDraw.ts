import type { jsPDF } from "jspdf";
import {
    circle,
    dashH,
    ellipsize,
    fitSize,
    formatCompactNumber,
    hairline,
    isLight,
    pdfText,
    roundRect,
    tint,
    wrap,
} from "./pdfCanvas";
import { computeTableColumnWidths, type PositionedBox } from "./pdfLayout";
import { BOX_TITLE, CHART, INK, SECTION, TABLE } from "./pdfStyles";
import type { Palette, SecaoRelatorio } from "./pdfTypes";

interface InnerBox {
    x: number;
    y: number;
    w: number;
    h: number;
}

const NOTE_TONE_COLOR: Record<string, string> = {
    padrao: "#9A6B16",
    positivo: "#15803D",
    alerta: "#B45309",
    critico: "#B91C1C",
};

/**
 * Desenha o contêiner padrão de cada seção (cartão branco, borda suave, filete colorido à esquerda,
 * título, subtítulo e fonte no rodapé do cartão) e devolve a área útil interna restante.
 */
function drawCardFrame(
    doc: jsPDF,
    box: PositionedBox,
    palette: Palette,
): InnerBox {
    roundRect(
        doc,
        box.x,
        box.y,
        box.w,
        box.h,
        SECTION.radius,
        INK.surface,
        INK.border,
        0.7,
    );
    roundRect(
        doc,
        box.x,
        box.y,
        SECTION.stripeWidth,
        box.h,
        1.5,
        palette.accent,
    );

    const innerX = box.x + SECTION.paddingX + 3;
    const innerW = box.w - SECTION.paddingX * 2 - 4;
    let cursorY = box.y + 18;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(BOX_TITLE.fontSize);
    doc.setTextColor(INK.text);
    doc.text(ellipsize(doc, box.section.title, innerW), innerX, cursorY);
    cursorY += 5;

    if (box.section.subtitle) {
        cursorY += 8;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(BOX_TITLE.subtitleSize);
        doc.setTextColor(INK.subtle);
        const subLines = wrap(doc, box.section.subtitle, innerW).slice(0, 2);
        for (const l of subLines) {
            doc.text(l, innerX, cursorY);
            cursorY += BOX_TITLE.subtitleLeading;
        }
    } else {
        cursorY += 6;
    }

    hairline(
        doc,
        innerX,
        cursorY,
        innerX + innerW,
        cursorY,
        INK.border,
    );
    cursorY += 10;

    let bottomReserve = SECTION.paddingBottom;
    if (box.section.source) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(BOX_TITLE.sourceSize);
        doc.setTextColor(INK.subtle);
        doc.text(
            ellipsize(doc, `Fonte: ${box.section.source}`, innerW),
            innerX,
            box.y + box.h - 7,
        );
        bottomReserve += 11;
    }

    return {
        x: innerX,
        y: cursorY,
        w: innerW,
        h: Math.max(24, box.y + box.h - bottomReserve - cursorY),
    };
}

function niceAxisRange(
    values: number[],
    includeZero = true,
): { min: number; max: number; ticks: number[] } {
    if (values.length === 0) return { min: 0, max: 100, ticks: [0, 50, 100] };
    let min = Math.min(...values);
    let max = Math.max(...values);
    if (includeZero) {
        min = Math.min(0, min);
        max = Math.max(0, max);
    }
    if (min === max) {
        max = min === 0 ? 10 : min * 1.2;
    }
    const span = max - min;
    const rawStep = span / 4;
    const pow = Math.pow(10, Math.floor(Math.log10(rawStep || 1)));
    const frac = rawStep / pow;
    const niceFrac = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 5 ? 5 : 10;
    const step = niceFrac * pow;
    const niceMin = Math.floor(min / step) * step;
    const niceMax = Math.ceil(max / step) * step;

    const ticks: number[] = [];
    for (let v = niceMin; v <= niceMax + step * 0.01; v += step) {
        ticks.push(Number(v.toFixed(6)));
    }
    return { min: niceMin, max: niceMax, ticks };
}

function drawHighlight(
    doc: jsPDF,
    inner: InnerBox,
    sec: Extract<SecaoRelatorio, { kind: "highlight" }>,
    palette: Palette,
): void {
    const { data } = sec;
    roundRect(
        doc,
        inner.x,
        inner.y,
        inner.w,
        Math.min(72, inner.h),
        5,
        palette.soft ?? tint(palette.primary, 0.92),
        tint(palette.primary, 0.65),
        0.6,
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(palette.primary);
    doc.text(ellipsize(doc, data.label.toUpperCase(), inner.w - 20), inner.x + 12, inner.y + 17);

    const hero = data.unit ? `${data.value} ${data.unit}` : data.value;
    doc.setFont("helvetica", "bold");
    const size = fitSize(doc, hero, inner.w - 24, 24, 14);
    doc.setFontSize(size);
    doc.setTextColor(INK.text);
    doc.text(hero, inner.x + 12, inner.y + 44);

    if (data.note) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(INK.muted);
        doc.text(ellipsize(doc, data.note, inner.w - 24), inner.x + 12, inner.y + 61);
    }

    const breakdown = data.breakdown ?? [];
    if (breakdown.length > 0 && inner.h > 88) {
        const yPill = inner.y + 80;
        const count = Math.min(breakdown.length, 4);
        const gap = 8;
        const pillW = (inner.w - gap * (count - 1)) / count;
        const pillH = Math.min(40, inner.y + inner.h - yPill);

        breakdown.slice(0, count).forEach((item, i) => {
            const px = inner.x + i * (pillW + gap);
            roundRect(doc, px, yPill, pillW, pillH, 4, INK.surfaceAlt, INK.border, 0.5);
            const dotColor = item.color ?? palette.secondary;
            circle(doc, px + 9, yPill + 12, 2.6, dotColor);

            doc.setFont("helvetica", "bold");
            doc.setFontSize(7.2);
            doc.setTextColor(INK.subtle);
            doc.text(ellipsize(doc, item.label, pillW - 18), px + 15, yPill + 14.5);

            doc.setFont("helvetica", "bold");
            doc.setFontSize(9.5);
            doc.setTextColor(INK.text);
            doc.text(ellipsize(doc, item.value, pillW - 14), px + 8, yPill + 31);
        });
    }
}

function drawFacts(
    doc: jsPDF,
    inner: InnerBox,
    sec: Extract<SecaoRelatorio, { kind: "facts" }>,
): void {
    const cols = sec.columns ?? 2;
    const gapX = 10;
    const gapY = 6;
    const colW = (inner.w - gapX * (cols - 1)) / cols;
    const rowCount = Math.max(1, Math.ceil(sec.items.length / cols));
    const cellH = Math.min(34, Math.max(24, (inner.h - gapY * (rowCount - 1)) / rowCount));

    sec.items.forEach((item, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = inner.x + col * (colW + gapX);
        const cy = inner.y + row * (cellH + gapY);
        if (cy + cellH > inner.y + inner.h + 2) return;

        roundRect(doc, cx, cy, colW, cellH, 3.5, INK.surfaceAlt, INK.border, 0.5);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.setTextColor(INK.subtle);
        doc.text(ellipsize(doc, item.label.toUpperCase(), colW - 12), cx + 7, cy + 10.5);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(fitSize(doc, item.value, colW - 12, 8.8, 6.2));
        doc.setTextColor(INK.text);
        doc.text(ellipsize(doc, item.value, colW - 12), cx + 7, cy + 22);

        if (item.hint && cellH >= 31) {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(fitSize(doc, item.hint, colW - 12, 6.8, 5.6));
            doc.setTextColor(INK.muted);
            doc.text(ellipsize(doc, item.hint, colW - 12), cx + 7, cy + 30.5);
        }
    });
}

function drawNotes(
    doc: jsPDF,
    inner: InnerBox,
    sec: Extract<SecaoRelatorio, { kind: "notes" }>,
    palette: Palette,
): void {
    let cursorY = inner.y;
    const maxBottom = inner.y + inner.h;

    for (const item of sec.items) {
        if (cursorY + 32 > maxBottom) break;
        const toneColor = NOTE_TONE_COLOR[item.tone ?? "padrao"] ?? palette.primary;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        const lines = wrap(doc, item.body, inner.w - 22);
        const neededH = 26 + lines.length * 10.5;
        const blockH = Math.min(neededH, maxBottom - cursorY);

        roundRect(doc, inner.x, cursorY, inner.w, blockH, 4, INK.surfaceAlt, INK.border, 0.5);
        roundRect(doc, inner.x, cursorY, 3, blockH, 1, toneColor);

        let badgeW = 0;
        if (item.badge) {
            const bText = pdfText(item.badge);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(6.8);
            badgeW = Math.min(92, doc.getTextWidth(bText) + 10);
            roundRect(
                doc,
                inner.x + inner.w - badgeW - 8,
                cursorY + 5,
                badgeW,
                12,
                3,
                tint(toneColor, 0.85),
            );
            doc.setTextColor(toneColor);
            doc.text(ellipsize(doc, bText, badgeW - 6), inner.x + inner.w - badgeW / 2 - 8, cursorY + 13, {
                align: "center",
            });
        }

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(INK.text);
        const titleMaxW = Math.max(60, inner.w - (badgeW > 0 ? badgeW + 24 : 20));
        doc.text(ellipsize(doc, item.title, titleMaxW), inner.x + 10, cursorY + 13);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(INK.muted);
        let ly = cursorY + 25;
        for (const line of lines) {
            if (ly > cursorY + blockH - 4) break;
            doc.text(line, inner.x + 10, ly);
            ly += 10.5;
        }
        cursorY += blockH + 7;
    }
}

function drawComposition(
    doc: jsPDF,
    inner: InnerBox,
    sec: Extract<SecaoRelatorio, { kind: "composition" }>,
): void {
    const total = sec.segments.reduce((acc, s) => acc + Math.max(0, s.value), 0) || 1;
    const barY = inner.y + 8;
    const barH = 22;

    roundRect(doc, inner.x, barY, inner.w, barH, 4, INK.surfaceAlt);

    let cursorX = inner.x;
    sec.segments.forEach((seg, idx) => {
        const val = Math.max(0, seg.value);
        if (val <= 0) return;
        const w = idx === sec.segments.length - 1
            ? Math.max(0, inner.x + inner.w - cursorX)
            : (val / total) * inner.w;
        if (w < 1) return;
        doc.setFillColor(seg.color);
        doc.rect(cursorX, barY, w, barH, "F");

        const pct = (val / total) * 100;
        if (w >= 26) {
            doc.setFont("helvetica", "bold");
            doc.setFontSize(7.5);
            doc.setTextColor(isLight(seg.color) ? INK.text : INK.white);
            doc.text(`${pct.toFixed(0)}%`, cursorX + w / 2, barY + 14, { align: "center" });
        }
        cursorX += w;
    });

    // Legenda em 2 colunas abaixo da barra
    const legendY = barY + barH + 14;
    const cols = sec.segments.length > 3 ? 2 : 1;
    const colW = (inner.w - (cols - 1) * 14) / cols;
    const fmt = sec.format ?? ((v: number) => formatCompactNumber(v, 1));

    sec.segments.forEach((seg, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const lx = inner.x + col * (colW + 14);
        const ly = legendY + row * 17;
        if (ly > inner.y + inner.h - 4) return;

        roundRect(doc, lx, ly - 6, 8, 8, 2, seg.color);
        const pct = ((Math.max(0, seg.value) / total) * 100).toFixed(1);
        const valLabel = seg.formatted ?? fmt(seg.value);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(INK.text);
        doc.text(ellipsize(doc, seg.label, colW - 86), lx + 13, ly + 0.5);

        doc.setFont("helvetica", "bold");
        doc.setTextColor(INK.muted);
        doc.text(
            pdfText(`${valLabel} (${pct}%)`),
            lx + colW,
            ly + 0.5,
            { align: "right" },
        );
    });
}

function drawColumns(
    doc: jsPDF,
    inner: InnerBox,
    sec: Extract<SecaoRelatorio, { kind: "columns" }>,
    palette: Palette,
): void {
    if (sec.points.length === 0) return;
    const padLeft = 42;
    const padBottom = 24;
    const padTop = sec.secondaryLabel ? 18 : 8;
    const plotX = inner.x + padLeft;
    const plotY = inner.y + padTop;
    const plotW = Math.max(60, inner.w - padLeft - 8);
    const plotH = Math.max(40, inner.h - padTop - padBottom);

    const allVals = sec.points.flatMap((p) =>
        p.secondary !== undefined ? [p.value, p.secondary] : [p.value],
    );
    const { min, max, ticks } = niceAxisRange(allVals, true);
    const span = Math.max(1e-6, max - min);
    const yFor = (v: number) => plotY + plotH - ((v - min) / span) * plotH;
    const fmt = sec.format ?? ((v: number) => formatCompactNumber(v, 1));

    // Legenda se houver série secundária
    if (sec.secondaryLabel) {
        const yLeg = inner.y + 6;
        roundRect(doc, inner.x, yLeg - 5, 8, 6, 1.5, sec.color ?? palette.primary);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.2);
        doc.setTextColor(INK.muted);
        doc.text(pdfText(sec.unit ? `${sec.unit}` : "Serie principal"), inner.x + 12, yLeg);

        const secColor = sec.secondaryColor ?? palette.secondary;
        hairline(doc, inner.x + 120, yLeg - 2, inner.x + 132, yLeg - 2, secColor, 1.6);
        circle(doc, inner.x + 126, yLeg - 2, 2, secColor);
        doc.text(pdfText(sec.secondaryLabel), inner.x + 136, yLeg);
    }

    // Linhas de grade Y
    for (const t of ticks) {
        const ty = yFor(t);
        if (Math.abs(t) < 1e-9) {
            hairline(doc, plotX, ty, plotX + plotW, ty, INK.subtle, 0.7);
        } else {
            dashH(doc, plotX, plotX + plotW, ty, INK.border);
        }
        doc.setFont("helvetica", "normal");
        doc.setFontSize(CHART.axisFontSize);
        doc.setTextColor(INK.subtle);
        doc.text(pdfText(fmt(t)), plotX - 5, ty + 2.5, { align: "right" });
    }

    const zeroY = yFor(0);
    const slotW = plotW / sec.points.length;
    const barW = Math.min(28, slotW * CHART.barWidthRatio);
    const tickStride = Math.max(1, Math.ceil((CHART.minTickSpacing * sec.points.length) / plotW));

    const secondaryPts: Array<[number, number]> = [];
    sec.points.forEach((pt, idx) => {
        const cx = plotX + slotW * (idx + 0.5);
        const bx = cx - barW / 2;
        const valY = yFor(pt.value);
        const top = Math.min(valY, zeroY);
        const bh = Math.max(1.5, Math.abs(zeroY - valY));

        doc.setFillColor(pt.value < 0 ? INK.danger : sec.color ?? palette.primary);
        doc.roundedRect(bx, top, barW, bh, 1.5, 1.5, "F");

        if (pt.secondary !== undefined) {
            secondaryPts.push([cx, yFor(pt.secondary)]);
        }

        if (idx % tickStride === 0 || idx === sec.points.length - 1) {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(7);
            doc.setTextColor(INK.muted);
            doc.text(ellipsize(doc, pt.label, slotW * tickStride - 2), cx, plotY + plotH + 12, {
                align: "center",
            });
        }
    });

    if (secondaryPts.length >= 2) {
        const secColor = sec.secondaryColor ?? palette.secondary;
        doc.setDrawColor(secColor);
        doc.setLineWidth(CHART.lineStrokeWidth);
        for (let i = 1; i < secondaryPts.length; i++) {
            doc.line(
                secondaryPts[i - 1][0],
                secondaryPts[i - 1][1],
                secondaryPts[i][0],
                secondaryPts[i][1],
            );
        }
        for (const [px, py] of secondaryPts) {
            circle(doc, px, py, CHART.pointRadius, secColor, INK.white, 0.7);
        }
    }
}

function drawLine(
    doc: jsPDF,
    inner: InnerBox,
    sec: Extract<SecaoRelatorio, { kind: "line" }>,
    palette: Palette,
): void {
    if (sec.points.length === 0) return;
    const padLeft = 42;
    const padBottom = 22;
    const padTop = sec.secondaryLabel || sec.baseline !== undefined ? 18 : 8;
    const plotX = inner.x + padLeft;
    const plotY = inner.y + padTop;
    const plotW = Math.max(60, inner.w - padLeft - 8);
    const plotH = Math.max(40, inner.h - padTop - padBottom);

    const allVals = sec.points.flatMap((p) => {
        const list = [p.value];
        if (p.secondary !== undefined) list.push(p.secondary);
        if (sec.baseline !== undefined) list.push(sec.baseline);
        return list;
    });
    const { min, max, ticks } = niceAxisRange(allVals, true);
    const span = Math.max(1e-6, max - min);
    const yFor = (v: number) => plotY + plotH - ((v - min) / span) * plotH;
    const fmt = sec.format ?? ((v: number) => formatCompactNumber(v, 1));

    for (const t of ticks) {
        const ty = yFor(t);
        dashH(doc, plotX, plotX + plotW, ty, INK.border);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(CHART.axisFontSize);
        doc.setTextColor(INK.subtle);
        doc.text(pdfText(fmt(t)), plotX - 5, ty + 2.5, { align: "right" });
    }

    if (sec.baseline !== undefined) {
        const by = yFor(sec.baseline);
        dashH(doc, plotX, plotX + plotW, by, INK.warning);
        if (sec.baselineLabel) {
            doc.setFont("helvetica", "bold");
            doc.setFontSize(7);
            doc.setTextColor(INK.warning);
            doc.text(pdfText(sec.baselineLabel), plotX + plotW, by - 3, { align: "right" });
        }
    }

    const lineColor = sec.color ?? palette.primary;
    const stepX = sec.points.length > 1 ? plotW / (sec.points.length - 1) : 0;
    const pts = sec.points.map((p, i): [number, number] => [
        sec.points.length === 1 ? plotX + plotW / 2 : plotX + i * stepX,
        yFor(p.value),
    ]);

    if (pts.length >= 2) {
        doc.setDrawColor(lineColor);
        doc.setLineWidth(CHART.lineStrokeWidth);
        for (let i = 1; i < pts.length; i++) {
            doc.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
        }

        if (sec.points.some((p) => p.secondary !== undefined)) {
            const secColor = sec.secondaryColor ?? palette.secondary;
            const secPts = sec.points
                .map((p, i) =>
                    p.secondary !== undefined
                        ? ([pts[i][0], yFor(p.secondary)] as [number, number])
                        : null,
                )
                .filter((x): x is [number, number] => x !== null);
            doc.setDrawColor(secColor);
            doc.setLineWidth(1.4);
            for (let i = 1; i < secPts.length; i++) {
                doc.line(secPts[i - 1][0], secPts[i - 1][1], secPts[i][0], secPts[i][1]);
            }
            for (const [sx, sy] of secPts) {
                circle(doc, sx, sy, 1.9, secColor, INK.white, 0.5);
            }
        }
    }

    const tickStride = Math.max(1, Math.ceil((CHART.minTickSpacing * sec.points.length) / plotW));
    pts.forEach(([px, py], i) => {
        circle(doc, px, py, CHART.pointRadius, lineColor, INK.white, 0.7);
        if (i % tickStride === 0 || i === pts.length - 1) {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(7);
            doc.setTextColor(INK.muted);
            doc.text(ellipsize(doc, sec.points[i].label, 48), px, plotY + plotH + 12, {
                align: "center",
            });
        }
    });

    if (sec.secondaryLabel) {
        const yLeg = inner.y + 6;
        hairline(doc, inner.x, yLeg - 2, inner.x + 12, yLeg - 2, lineColor, 1.8);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.2);
        doc.setTextColor(INK.muted);
        doc.text(pdfText(sec.unit ?? "Realizado"), inner.x + 16, yLeg);

        const secColor = sec.secondaryColor ?? palette.secondary;
        hairline(doc, inner.x + 92, yLeg - 2, inner.x + 104, yLeg - 2, secColor, 1.6);
        doc.text(pdfText(sec.secondaryLabel), inner.x + 108, yLeg);
    }
}

function drawBarsOrRanking(
    doc: jsPDF,
    inner: InnerBox,
    sec: Extract<SecaoRelatorio, { kind: "bars" | "ranking" }>,
    palette: Palette,
): void {
    const items = sec.items.slice(0, 14);
    if (items.length === 0) return;

    const maxVal = Math.max(1, ...items.map((i) => Math.abs(i.value)));
    const rowH = Math.min(24, Math.max(15, inner.h / items.length));
    const labelW = Math.min(148, inner.w * 0.38);
    const valW = 66;
    const barTrackX = inner.x + labelW + 8;
    const barTrackW = Math.max(40, inner.w - labelW - valW - 14);
    const fmt = sec.format ?? ((v: number) => formatCompactNumber(v, 1));

    items.forEach((item, idx) => {
        const cy = inner.y + idx * rowH + rowH * 0.5;
        if (cy > inner.y + inner.h - 2) return;

        const barColor = item.color ?? sec.color ?? palette.primary;

        if (sec.kind === "ranking") {
            doc.setFont("helvetica", "bold");
            doc.setFontSize(7);
            doc.setTextColor(INK.subtle);
            doc.text(`${idx + 1}.`, inner.x, cy + 2.5);
        }

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(INK.text);
        doc.text(
            ellipsize(doc, item.label, labelW - (sec.kind === "ranking" ? 16 : 2)),
            inner.x + (sec.kind === "ranking" ? 14 : 0),
            cy + 2.5,
        );

        // Trilho
        const trackH = sec.kind === "bars" ? Math.min(10, rowH * 0.5) : 3;
        roundRect(doc, barTrackX, cy - trackH / 2, barTrackW, trackH, trackH / 2, INK.surfaceAlt);

        const fillW = Math.max(3, (Math.abs(item.value) / maxVal) * barTrackW);
        roundRect(doc, barTrackX, cy - trackH / 2, fillW, trackH, trackH / 2, barColor);

        if (sec.kind === "ranking") {
            circle(doc, barTrackX + fillW, cy, 3.2, barColor, INK.white, 0.7);
        }

        doc.setFont("helvetica", "bold");
        const barValStr = item.formatted ?? fmt(item.value);
        doc.setFontSize(fitSize(doc, barValStr, valW + 30, 7.8, 6));
        doc.setTextColor(INK.text);
        doc.text(
            pdfText(barValStr),
            inner.x + inner.w,
            cy + 2.5,
            { align: "right" },
        );
    });
}

function drawTable(
    doc: jsPDF,
    inner: InnerBox,
    sec: Extract<SecaoRelatorio, { kind: "table" }>,
    palette: Palette,
): void {
    if (sec.columns.length === 0) return;
    const colWidths = computeTableColumnWidths(doc, sec.columns, sec.rows, inner.w);
    const hdrY = inner.y;

    roundRect(doc, inner.x, hdrY, inner.w, TABLE.headerHeight, 3, palette.dark);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(INK.white);

    let cx = inner.x;
    sec.columns.forEach((col, i) => {
        const w = colWidths[i];
        const rawHdr = pdfText(col.label.toUpperCase());
        const hdrSize = fitSize(doc, rawHdr, w - TABLE.cellPaddingX * 2, TABLE.headerFontSize, 5.8);
        doc.setFontSize(hdrSize);
        const label = ellipsize(doc, rawHdr, w - TABLE.cellPaddingX * 2);
        const align = col.align ?? "left";
        const tx =
            align === "right"
                ? cx + w - TABLE.cellPaddingX
                : align === "center"
                  ? cx + w / 2
                  : cx + TABLE.cellPaddingX;
        doc.text(label, tx, hdrY + 13, { align });
        cx += w;
    });

    let ry = hdrY + TABLE.headerHeight;
    const maxY = inner.y + inner.h;
    const lineStep = 9.5;

    for (let rIdx = 0; rIdx < sec.rows.length; rIdx++) {
        const row = sec.rows[rIdx];
        const isLastHighlight = Boolean(sec.highlightLastRow && rIdx === sec.rows.length - 1);

        doc.setFont("helvetica", isLastHighlight ? "bold" : "normal");
        doc.setFontSize(TABLE.fontSize);

        // Prepara quebras de linha respeitando noEllipsize e wrap
        const cellLinesPerCol = sec.columns.map((col, cIdx) => {
            const w = colWidths[cIdx];
            const usableW = Math.max(12, w - TABLE.cellPaddingX * 2);
            const raw = pdfText(row[cIdx] ?? "");
            if (raw.includes("\n")) {
                const partes = raw.split("\n");
                return (
                    col.wrap && !col.noEllipsize
                        ? partes.flatMap((parte) => wrap(doc, parte, usableW))
                        : partes
                ).slice(0, 3);
            }
            if (col.wrap) {
                return wrap(doc, raw, usableW).slice(0, 3);
            }
            return [raw];
        });

        const maxLines = Math.max(1, ...cellLinesPerCol.map((l) => l.length));
        const rowH = Math.max(TABLE.rowHeight, maxLines * lineStep + 7);
        if (ry + rowH > maxY + 2) break;

        const bg = isLastHighlight
            ? tint(palette.accent, 0.82)
            : rIdx % 2 === 1
              ? INK.surfaceAlt
              : INK.white;

        doc.setFillColor(bg);
        doc.rect(inner.x, ry, inner.w, rowH, "F");
        hairline(doc, inner.x, ry + rowH, inner.x + inner.w, ry + rowH, INK.border, 0.35);

        doc.setFont("helvetica", isLastHighlight ? "bold" : "normal");
        doc.setTextColor(INK.text);

        let rx = inner.x;
        sec.columns.forEach((col, cIdx) => {
            const w = colWidths[cIdx];
            const usableW = Math.max(12, w - TABLE.cellPaddingX * 2);
            const lines = cellLinesPerCol[cIdx];
            const align = col.align ?? "left";
            const tx =
                align === "right"
                    ? rx + w - TABLE.cellPaddingX
                    : align === "center"
                      ? rx + w / 2
                      : rx + TABLE.cellPaddingX;

            lines.forEach((lineText, lIdx) => {
                const fontSize = col.noEllipsize
                    ? fitSize(doc, lineText, usableW, TABLE.fontSize, 5.6)
                    : TABLE.fontSize;
                doc.setFontSize(fontSize);
                const finalStr = col.noEllipsize
                    ? lineText
                    : ellipsize(doc, lineText, usableW);
                doc.text(finalStr, tx, ry + 11.5 + lIdx * lineStep, { align });
            });
            rx += w;
        });
        ry += rowH;
    }
}

function drawChartImage(
    doc: jsPDF,
    inner: InnerBox,
    sec: Extract<SecaoRelatorio, { kind: "chart" }>,
): void {
    const img = sec.image;
    const ratio = img.width / Math.max(1, img.height);
    let w = inner.w;
    let h = w / ratio;
    if (h > inner.h) {
        h = inner.h;
        w = h * ratio;
    }
    const x = inner.x + (inner.w - w) / 2;
    const y = inner.y + (inner.h - h) / 2;
    doc.addImage(img.dataUrl, "PNG", x, y, w, h);
}

function drawPhotos(
    doc: jsPDF,
    inner: InnerBox,
    sec: Extract<SecaoRelatorio, { kind: "photos" }>,
    palette: Palette,
): void {
    const cols = sec.columns ?? 2;
    const gap = 10;
    const cardW = (inner.w - gap * (cols - 1)) / cols;
    const rows = Math.max(1, Math.ceil(sec.items.length / cols));
    const cardH = Math.min(182, Math.max(115, (inner.h - gap * (rows - 1)) / rows));

    sec.items.forEach((item, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = inner.x + col * (cardW + gap);
        const cy = inner.y + row * (cardH + gap);
        if (cy + cardH > inner.y + inner.h + 4) return;

        roundRect(doc, cx, cy, cardW, cardH, 4, INK.surfaceAlt, INK.border, 0.6);

        const imgAreaH = Math.max(66, cardH - 44);
        const imgX = cx + 6;
        const imgY = cy + 6;
        const imgW = cardW - 12;

        if (item.image) {
            const ratio = item.image.width / Math.max(1, item.image.height);
            let dw = imgW;
            let dh = dw / ratio;
            if (dh > imgAreaH) {
                dh = imgAreaH;
                dw = dh * ratio;
            }
            const dx = imgX + (imgW - dw) / 2;
            const dy = imgY + (imgAreaH - dh) / 2;
            roundRect(doc, imgX, imgY, imgW, imgAreaH, 3, INK.obsidian);
            doc.addImage(item.image.dataUrl, "JPEG", dx, dy, dw, dh);
        } else {
            roundRect(doc, imgX, imgY, imgW, imgAreaH, 3, tint(INK.danger, 0.9), INK.danger, 0.8);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(7.5);
            doc.setTextColor(INK.danger);
            doc.text(
                pdfText("FALHA AO CARREGAR IMAGEM NA EXPORTAÇÃO"),
                imgX + imgW / 2,
                imgY + imgAreaH / 2 - 4,
                { align: "center" },
            );
            doc.setFont("helvetica", "normal");
            doc.setFontSize(6.8);
            doc.text(
                pdfText("Anexo fotográfico requer revisão antes da aprovação"),
                imgX + imgW / 2,
                imgY + imgAreaH / 2 + 8,
                { align: "center" },
            );
        }

        if (item.badge) {
            doc.setFont("helvetica", "bold");
            doc.setFontSize(6.5);
            const bw = Math.min(imgW - 8, doc.getTextWidth(pdfText(item.badge)) + 10);
            roundRect(doc, imgX + 4, imgY + 4, bw, 12, 2.5, palette.dark);
            doc.setTextColor(INK.white);
            doc.text(ellipsize(doc, item.badge, bw - 6), imgX + 9, imgY + 12);
        }

        const textY = imgY + imgAreaH + 12;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(INK.text);
        doc.text(ellipsize(doc, item.title, cardW - 12), cx + 6, textY);

        if (item.subtitle) {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(7.2);
            doc.setTextColor(INK.muted);
            doc.text(ellipsize(doc, item.subtitle, cardW - 12), cx + 6, textY + 10.5);
        }
        if (item.meta) {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(6.8);
            doc.setTextColor(INK.subtle);
            doc.text(ellipsize(doc, item.meta, cardW - 12), cx + 6, textY + 20.5);
        }
    });
}

function drawSignatures(
    doc: jsPDF,
    inner: InnerBox,
    sec: Extract<SecaoRelatorio, { kind: "signatures" }>,
    palette: Palette,
): void {
    const cols = 2;
    const gap = 12;
    const cardW = (inner.w - gap) / cols;
    const rows = Math.max(1, Math.ceil(sec.items.length / cols));
    const cardH = Math.min(82, Math.max(58, (inner.h - gap * (rows - 1)) / rows));

    sec.items.forEach((sig, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const sx = inner.x + col * (cardW + gap);
        const sy = inner.y + row * (cardH + gap);
        if (sy + cardH > inner.y + inner.h + 2) return;

        roundRect(doc, sx, sy, cardW, cardH, 4, INK.surfaceAlt, INK.border, 0.6);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.setTextColor(palette.primary);
        doc.text(ellipsize(doc, sig.role.toUpperCase(), cardW - 16), sx + 8, sy + 13);

        hairline(doc, sx + 8, sy + cardH - 30, sx + cardW - 8, sy + cardH - 30, INK.subtle, 0.5);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(fitSize(doc, sig.name, cardW - 16, 8.5, 6.8));
        doc.setTextColor(INK.text);
        doc.text(ellipsize(doc, sig.name, cardW - 16), sx + 8, sy + cardH - 20);

        if (sig.credential) {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(fitSize(doc, sig.credential, cardW - 16, 7, 5.8));
            doc.setTextColor(INK.muted);
            doc.text(ellipsize(doc, sig.credential, cardW - 16), sx + 8, sy + cardH - 11.5);
        }

        const statusLine = sig.signedAt ? `${sig.status} • ${sig.signedAt}` : sig.status;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(fitSize(doc, statusLine, cardW - 16, 6.8, 5.6));
        doc.setTextColor(INK.subtle);
        doc.text(ellipsize(doc, statusLine, cardW - 16), sx + 8, sy + cardH - 3.5);
    });
}

/** Renderiza uma seção posicionada dentro da página ativa do jsPDF. */
export function drawSection(
    doc: jsPDF,
    box: PositionedBox,
    palette: Palette,
): void {
    const inner = drawCardFrame(doc, box, palette);
    const sec = box.section;

    switch (sec.kind) {
        case "highlight":
            drawHighlight(doc, inner, sec, palette);
            break;
        case "facts":
            drawFacts(doc, inner, sec);
            break;
        case "notes":
            drawNotes(doc, inner, sec, palette);
            break;
        case "composition":
            drawComposition(doc, inner, sec);
            break;
        case "columns":
            drawColumns(doc, inner, sec, palette);
            break;
        case "line":
            drawLine(doc, inner, sec, palette);
            break;
        case "bars":
        case "ranking":
            drawBarsOrRanking(doc, inner, sec, palette);
            break;
        case "table":
            drawTable(doc, inner, sec, palette);
            break;
        case "chart":
            drawChartImage(doc, inner, sec);
            break;
        case "photos":
            drawPhotos(doc, inner, sec, palette);
            break;
        case "signatures":
            drawSignatures(doc, inner, sec, palette);
            break;
    }
}
