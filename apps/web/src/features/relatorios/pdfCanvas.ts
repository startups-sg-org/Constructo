import type { jsPDF } from "jspdf";
import type { ChartImage } from "./pdfTypes";

/** Traçados exatos do ícone isométrico em "C" da marca Constructo (grade 40×40). */
const LOGO_TOPO_PATH = "M20 2L35.56 10.95L26.51 16.11L11.05 7.16Z";
const LOGO_CORPO_PATH =
    "M7.25 9.33L16.29 14.57L13.49 16.2V31.31L26.51 23.8L35.56 29.05L20 38L4.44 29.05V10.95Z";

export const OUTSIDE_WIN_ANSI =
    /[^\n\x20-\x7E\xA0-\xFF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/gu;

const WIN_ANSI_SUBS: Record<string, string> = {
    "→": "->",
    "←": "<-",
    "↑": "+",
    "↓": "-",
    "≥": ">=",
    "≤": "<=",
    "≠": "!=",
    "≈": "~",
    "−": "-",
    "–": "-",
    "—": "-",
    "×": "x",
    "•": "-",
    "\u2009": " ",
    "\u202F": " ",
    "\u200B": "",
};

/**
 * Converte texto Unicode para o subconjunto WinAnsi suportado pelas fontes nativas
 * (Helvetica) do jsPDF, evitando glifos corrompidos em símbolos técnicos e espaços finos.
 */
export function pdfText(text: string): string {
    return text.replace(OUTSIDE_WIN_ANSI, (ch) => WIN_ANSI_SUBS[ch] ?? " ");
}

/** Calcula o maior tamanho de fonte que cabe dentro de `maxWidth` até o limite `minSize`. */
export function fitSize(
    doc: jsPDF,
    text: string,
    maxWidth: number,
    maxSize: number,
    minSize = 6.5,
): number {
    const clean = pdfText(text);
    for (let s = maxSize; s >= minSize; s -= 0.5) {
        doc.setFontSize(s);
        if (doc.getTextWidth(clean) <= maxWidth) return s;
    }
    return minSize;
}

/** Trunca com reticências caso `text` exceda `maxWidth` na fonte atual. */
export function ellipsize(doc: jsPDF, text: string, maxWidth: number): string {
    const clean = pdfText(text);
    if (doc.getTextWidth(clean) <= maxWidth) return clean;
    const ellipsis = "...";
    let lo = 0;
    let hi = clean.length;
    while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (doc.getTextWidth(clean.slice(0, mid) + ellipsis) <= maxWidth) {
            lo = mid;
        } else {
            hi = mid - 1;
        }
    }
    return lo > 0 ? clean.slice(0, lo).trimEnd() + ellipsis : ellipsis;
}

/** Quebra o texto em múltiplas linhas respeitando `maxWidth` em pontos. */
export function wrap(doc: jsPDF, text: string, maxWidth: number): string[] {
    const clean = pdfText(text);
    if (!clean) return [];
    return doc.splitTextToSize(clean, Math.max(20, maxWidth)) as string[];
}

export function hexRgb(hex: string): [number, number, number] {
    const clean = hex.replace("#", "").trim();
    if (clean.length === 3) {
        return [
            parseInt(clean[0] + clean[0], 16),
            parseInt(clean[1] + clean[1], 16),
            parseInt(clean[2] + clean[2], 16),
        ];
    }
    const n = parseInt(clean.slice(0, 6), 16);
    if (Number.isNaN(n)) return [15, 23, 42];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbHex(r: number, g: number, b: number): string {
    const clamp = (v: number) =>
        Math.max(0, Math.min(255, Math.round(v)))
            .toString(16)
            .padStart(2, "0");
    return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

/** Mistura duas cores hexadecimais (`t = 0` -> `hexA`, `t = 1` -> `hexB`). */
export function mix(hexA: string, hexB: string, t: number): string {
    const [r1, g1, b1] = hexRgb(hexA);
    const [r2, g2, b2] = hexRgb(hexB);
    return rgbHex(
        r1 + (r2 - r1) * t,
        g1 + (g2 - g1) * t,
        b1 + (b2 - b1) * t,
    );
}

/** Clareia a cor na direção do branco mantendo identidade cromática. */
export function tint(hex: string, amount: number): string {
    return mix(hex, "#FFFFFF", amount);
}

/** Verifica se a cor tem luminância relativa clara (útil para definir contraste do texto). */
export function isLight(hex: string): boolean {
    const [r, g, b] = hexRgb(hex);
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luma > 0.62;
}

export function formatCompactNumber(v: number, decimals = 1): string {
    const abs = Math.abs(v);
    if (abs >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(decimals)}B`;
    if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(decimals)}M`;
    if (abs >= 1_000) return `${(v / 1_000).toFixed(decimals)}k`;
    return v.toLocaleString("pt-BR", { maximumFractionDigits: decimals });
}

export function fillPolygon(
    doc: jsPDF,
    points: ReadonlyArray<readonly [number, number]>,
    color: string,
): void {
    if (points.length < 3) return;
    doc.setFillColor(color);
    const deltas = points
        .slice(1)
        .map(([x, y], i) => [x - points[i][0], y - points[i][1]] as [number, number]);
    doc.lines(deltas, points[0][0], points[0][1], [1, 1], "F", true);
}

export function roundRect(
    doc: jsPDF,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill?: string,
    stroke?: string,
    lineWidth = 0.6,
): void {
    const mode = fill && stroke ? "FD" : fill ? "F" : stroke ? "S" : null;
    if (!mode) return;
    if (fill) doc.setFillColor(fill);
    if (stroke) {
        doc.setDrawColor(stroke);
        doc.setLineWidth(lineWidth);
    }
    doc.roundedRect(x, y, w, h, r, r, mode);
}

export function hairline(
    doc: jsPDF,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color = "#E2E8F0",
    width = 0.5,
): void {
    doc.setDrawColor(color);
    doc.setLineWidth(width);
    doc.line(x1, y1, x2, y2);
}

export function dashH(
    doc: jsPDF,
    x1: number,
    x2: number,
    y: number,
    color = "#CBD5E1",
): void {
    doc.saveGraphicsState();
    doc.setDrawColor(color);
    doc.setLineWidth(0.45);
    const step = 4;
    for (let x = x1; x < x2; x += step * 2) {
        doc.line(x, y, Math.min(x + step, x2), y);
    }
    doc.restoreGraphicsState();
}

export function circle(
    doc: jsPDF,
    cx: number,
    cy: number,
    r: number,
    fill?: string,
    stroke?: string,
    lineWidth = 0.7,
): void {
    const mode = fill && stroke ? "FD" : fill ? "F" : stroke ? "S" : null;
    if (!mode) return;
    if (fill) doc.setFillColor(fill);
    if (stroke) {
        doc.setDrawColor(stroke);
        doc.setLineWidth(lineWidth);
    }
    doc.circle(cx, cy, r, mode);
}

export function constructoLogoSvg(topoColor: string, corpoColor: string): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="120" height="120" fill="none"><path d="${LOGO_TOPO_PATH}" fill="${topoColor}"/><path d="${LOGO_CORPO_PATH}" fill="${corpoColor}"/></svg>`;
}

/**
 * Converte uma string SVG para Data URL PNG via `<canvas>` no navegador.
 * Retorna `null` silenciosamente em ambientes sem suporte Canvas (ex.: jsdom).
 */
export async function rasterizeSvgStringToPng(
    svgMarkup: string,
    widthPx: number,
    heightPx: number,
): Promise<ChartImage | null> {
    if (typeof document === "undefined" || typeof Image === "undefined") {
        return null;
    }
    try {
        const canvas = document.createElement("canvas");
        canvas.width = widthPx;
        canvas.height = heightPx;
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;

        const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
        const img = new Image();
        img.decoding = "sync";
        await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error("Timeout SVG")), 2000);
            img.onload = () => {
                clearTimeout(timer);
                resolve();
            };
            img.onerror = () => {
                clearTimeout(timer);
                reject(new Error("Falha ao carregar SVG"));
            };
            img.src = encoded;
        });

        ctx.drawImage(img, 0, 0, widthPx, heightPx);
        return {
            dataUrl: canvas.toDataURL("image/png"),
            width: widthPx,
            height: heightPx,
        };
    } catch {
        return null;
    }
}

async function decodeImageToCanvas(
    src: string,
    maxDimension: number,
    crossOriginMode?: "anonymous",
): Promise<ChartImage | null> {
    const img = new Image();
    if (crossOriginMode) {
        img.crossOrigin = crossOriginMode;
    }
    await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Timeout imagem")), 6000);
        img.onload = () => {
            clearTimeout(timer);
            resolve();
        };
        img.onerror = () => {
            clearTimeout(timer);
            reject(new Error("Erro ao carregar imagem"));
        };
        img.src = src;
    });

    const natW = img.naturalWidth || 800;
    const natH = img.naturalHeight || 600;
    const scale = Math.min(1, maxDimension / Math.max(natW, natH));
    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return {
        dataUrl: canvas.toDataURL("image/jpeg", 0.88),
        width: w,
        height: h,
    };
}

/**
 * Carrega imagem HTTP/dataURL (ex.: foto da obra ou evidência de campo) e rasteriza para PNG/JPEG
 * preservando proporção original. Faz `fetch(..., { cache: "reload" })` em primeiro lugar para evitar
 * falhas de CORS em imagens cacheadas sem cabeçalho por tags `<img>` comuns.
 */
export async function rasterizeUrlToPng(
    url: string,
    maxDimension = 1100,
): Promise<ChartImage | null> {
    if (!url || typeof document === "undefined" || typeof Image === "undefined") {
        return null;
    }
    const probeCanvas = document.createElement("canvas");
    if (!probeCanvas.getContext("2d")) return null;

    // 1. Tentativa via fetch -> ObjectURL (ignora cache sem CORS da tag <img>)
    if (typeof fetch === "function" && typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
        try {
            const resp = await fetch(url, { mode: "cors", cache: "reload" });
            if (resp.ok) {
                const blob = await resp.blob();
                const objUrl = URL.createObjectURL(blob);
                try {
                    return await decodeImageToCanvas(objUrl, maxDimension);
                } finally {
                    URL.revokeObjectURL(objUrl);
                }
            }
        } catch {
            // Prossegue para fallback com <img>
        }
    }

    // 2. Fallback direto via <img> com bust de cache caso não seja data:/blob:
    const cacheBusted = /^(data:|blob:)/.test(url)
        ? url
        : `${url}${url.includes("?") ? "&" : "?"}pdf_cb=${Date.now()}`;
    try {
        return await decodeImageToCanvas(cacheBusted, maxDimension, "anonymous");
    } catch {
        try {
            return await decodeImageToCanvas(cacheBusted, maxDimension);
        } catch {
            return null;
        }
    }
}

const DARK_TEXT_VAR_REPLACEMENTS: Array<[RegExp, string]> = [
    [/var\(--lp-text-primary[^)]*\)/gi, "#0F172A"],
    [/var\(--lp-text-secondary[^)]*\)/gi, "#334155"],
    [/var\(--lp-text-muted[^)]*\)/gi, "#64748B"],
    [/var\(--lp-border-soft[^)]*\)/gi, "#E2E8F0"],
    [/var\(--lp-border[^)]*\)/gi, "#CBD5E1"],
    [/var\(--lp-surface-elevated[^)]*\)/gi, "#F8FAFC"],
    [/var\(--lp-surface[^)]*\)/gi, "#FFFFFF"],
    [/var\(--lp-accent[^)]*\)/gi, "#9A6B16"],
    [/currentColor/gi, "#334155"],
];

/**
 * Clona um `<svg>` visível na página (ex.: Recharts ou SVG analítico), força contraste claro
 * para papel A4 branco mesmo quando o aplicativo está em Dark Mode e converte em PNG 2x.
 */
export async function rasterizeDomSvgToPng(
    svg: SVGElement,
    targetWidthPx = 1100,
): Promise<ChartImage | null> {
    if (typeof document === "undefined" || typeof XMLSerializer === "undefined") {
        return null;
    }
    try {
        const rect = svg.getBoundingClientRect();
        const boxW = rect.width || Number(svg.getAttribute("width")) || 560;
        const boxH = rect.height || Number(svg.getAttribute("height")) || 260;
        const clone = svg.cloneNode(true) as SVGElement;
        clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        clone.setAttribute("width", String(boxW));
        clone.setAttribute("height", String(boxH));
        if (!clone.getAttribute("viewBox")) {
            clone.setAttribute("viewBox", `0 0 ${boxW} ${boxH}`);
        }

        let xml = new XMLSerializer().serializeToString(clone);
        for (const [pattern, replacement] of DARK_TEXT_VAR_REPLACEMENTS) {
            xml = xml.replace(pattern, replacement);
        }
        // Substitui traços/textos claros típicos do modo escuro por tons legíveis em papel
        xml = xml
            .replace(/#F8FAFC|#F1F5F9|#E2E8F0/gi, (m) =>
                m.toUpperCase() === "#F8FAFC" ? "#1E293B" : "#475569",
            )
            .replace(/#94A3B8/gi, "#64748B")
            .replace(/rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*0\.\d+\)/gi, "rgba(15,23,42,0.16)");

        const scale = targetWidthPx / Math.max(1, boxW);
        const outW = Math.round(boxW * scale);
        const outH = Math.round(boxH * scale);
        return await rasterizeSvgStringToPng(xml, outW, outH);
    } catch {
        return null;
    }
}
