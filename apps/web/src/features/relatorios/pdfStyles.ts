import type { Palette } from "./pdfTypes";

/**
 * Constantes editoriais em pontos tipográficos (1 pt = 1/72 in) para A4 retrato.
 * Adaptado da arquitetura editorial do CIGMA para o domínio de engenharia do Constructo.
 */
export const PAGE = {
    width: 595.28,
    height: 841.89,
    margin: 40,
} as const;

export const SECTION = {
    top: 122,
    bottom: 734,
    gap: 18,
    colGap: 16,
    headingReserve: 52,
    paddingX: 12,
    paddingBottom: 12,
    radius: 5,
    stripeWidth: 3.5,
} as const;

export const COVER = {
    accentPolygon: [
        [360, 0],
        [595.28, 0],
        [595.28, 841.89],
        [240, 841.89],
    ] as ReadonlyArray<readonly [number, number]>,
    logo: { x: 40, y: 36, size: 22 },
    moduleY: 82,
    titleY: 138,
    titleSize: 27,
    titleLeading: 32,
    titleWidth: 300,
    subtitleSize: 12,
    subtitleLeading: 17,
    subtitleWidth: 295,
    periodOffset: 16,
    ruleLength: 108,
    statsX: 40,
    statsBottom: 760,
    statHeight: 54,
    statValueSize: 16,
    statLabelSize: 8.5,
    footerBottom: 804,
} as const;

export const HEADER = {
    stripeHeight: 4,
    brandY: 30,
    titleY: 48,
    titleSize: 14,
    rightSize: 8.5,
    ruleY: 62,
} as const;

export const SECTION_HEADING = {
    y: 78,
    pillHeight: 16,
    pillPaddingX: 8,
    pillSize: 7.5,
    ruleY: 103,
} as const;

export const FOOTER = {
    ruleY: 758,
    sourceY: 771,
    filterY: 785,
    brandY: 804,
    logoSize: 14,
    fontSize: 7.2,
} as const;

export const TABLE = {
    minRows: 4,
    maxRows: 600,
    headerHeight: 20,
    rowHeight: 18,
    minColumnWidth: 36,
    maxColumnWidth: 280,
    cellPaddingX: 6,
    fontSize: 8,
    headerFontSize: 7.8,
} as const;

export const BOX_TITLE = {
    fontSize: 10.5,
    lineHeight: 13,
    subtitleSize: 8.2,
    subtitleLeading: 11,
    sourceSize: 7.2,
} as const;

export const CHART = {
    barWidthRatio: 0.56,
    minTickSpacing: 34,
    lineStrokeWidth: 1.8,
    pointRadius: 2.3,
    axisFontSize: 7.5,
    valueFontSize: 7.5,
} as const;

export const INK = {
    text: "#0F172A",
    muted: "#475569",
    subtle: "#64748B",
    faint: "#CBD5E1",
    border: "#E2E8F0",
    surface: "#FFFFFF",
    surfaceAlt: "#F8FAFC",
    surfaceWarm: "#FFFBEB",
    obsidian: "#0F1115",
    charcoal: "#1E293B",
    white: "#FFFFFF",
    positive: "#15803D",
    warning: "#B45309",
    danger: "#B91C1C",
    info: "#0F766E",
} as const;

export const CONSTRUCTO_PALETTES = {
    dossie: {
        primary: "#8C5E14",
        dark: "#111827",
        accent: "#C59B3E",
        secondary: "#0F766E",
        muted: "#64748B",
        soft: "#FBF6EA",
    } satisfies Palette,
    painel: {
        primary: "#9A6B16",
        dark: "#0F172A",
        accent: "#D4AF37",
        secondary: "#1D7874",
        muted: "#64748B",
        soft: "#F8FAFC",
    } satisfies Palette,
} as const;

export const FONT_WEIGHT = {
    regular: "normal",
    bold: "bold",
} as const;
