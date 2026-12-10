export type ChartOrientation = "horizontal" | "vertical";
export type LegendPosition = "right" | "bottom" | "top";

export interface ChartImage {
    dataUrl: string;
    width: number;
    height: number;
}

export interface Palette {
    primary: string;
    dark: string;
    accent: string;
    secondary: string;
    muted?: string;
    soft?: string;
}

export interface CoverStat {
    label: string;
    value: string;
}

export interface CoverInfo {
    module: string;
    title: string;
    subtitle: string;
    period?: string;
    tag?: string;
    stats?: CoverStat[];
    photo?: ChartImage | null;
    photoCaption?: string;
}

export interface BackCoverInfo {
    module: string;
    title: string;
    subtitle?: string;
    filters: Array<{ label: string; value: string }>;
    generatedAt: string;
}

export interface HighlightData {
    label: string;
    value: string;
    unit?: string;
    note?: string;
    breakdown?: Array<{ label: string; value: string; share?: number; color?: string }>;
}

export interface FactItem {
    label: string;
    value: string;
    hint?: string;
}

export interface NoteItem {
    title: string;
    body: string;
    badge?: string;
    tone?: "padrao" | "positivo" | "alerta" | "critico";
}

export interface CompositionSegment {
    label: string;
    value: number;
    formatted?: string;
    color: string;
}

export interface SeriesPoint {
    label: string;
    value: number;
    secondary?: number;
}

export interface RankedEntry {
    label: string;
    value: number;
    formatted?: string;
    color?: string;
}

export interface PhotoEvidenceItem {
    title: string;
    subtitle?: string;
    badge?: string;
    meta?: string;
    url?: string;
    image?: ChartImage | null;
}

export interface SignatureEntry {
    role: string;
    name: string;
    credential?: string;
    signedAt?: string;
    status: string;
}

export type TextAlign = "left" | "right" | "center";

export interface TableColumnSpec {
    label: string;
    align?: TextAlign;
    minWidth?: number;
    maxWidth?: number;
    wrap?: boolean;
    noEllipsize?: boolean;
}

export type SecaoLayout =
    | "full"
    | "half"
    | "third"
    | "two-thirds"
    | "quarter";

export type SecaoRelatorio =
    | {
        id: string;
        kind: "highlight";
        title: string;
        subtitle?: string;
        source?: string;
        layout?: SecaoLayout;
        data: HighlightData;
    }
    | {
        id: string;
        kind: "facts";
        title: string;
        subtitle?: string;
        source?: string;
        layout?: SecaoLayout;
        columns?: 1 | 2 | 3;
        items: FactItem[];
    }
    | {
        id: string;
        kind: "notes";
        title: string;
        subtitle?: string;
        source?: string;
        layout?: SecaoLayout;
        items: NoteItem[];
    }
    | {
        id: string;
        kind: "composition";
        title: string;
        subtitle?: string;
        source?: string;
        layout?: SecaoLayout;
        unit?: string;
        format?: (v: number) => string;
        segments: CompositionSegment[];
    }
    | {
        id: string;
        kind: "columns";
        title: string;
        subtitle?: string;
        source?: string;
        layout?: SecaoLayout;
        unit?: string;
        color?: string;
        secondaryLabel?: string;
        secondaryColor?: string;
        format?: (v: number) => string;
        points: SeriesPoint[];
    }
    | {
        id: string;
        kind: "line";
        title: string;
        subtitle?: string;
        source?: string;
        layout?: SecaoLayout;
        unit?: string;
        color?: string;
        secondaryLabel?: string;
        secondaryColor?: string;
        baseline?: number;
        baselineLabel?: string;
        format?: (v: number) => string;
        points: SeriesPoint[];
    }
    | {
        id: string;
        kind: "bars";
        title: string;
        subtitle?: string;
        source?: string;
        layout?: SecaoLayout;
        color?: string;
        unit?: string;
        format?: (v: number) => string;
        items: RankedEntry[];
    }
    | {
        id: string;
        kind: "ranking";
        title: string;
        subtitle?: string;
        source?: string;
        layout?: SecaoLayout;
        color?: string;
        unit?: string;
        format?: (v: number) => string;
        items: RankedEntry[];
    }
    | {
        id: string;
        kind: "table";
        title: string;
        subtitle?: string;
        source?: string;
        layout?: SecaoLayout;
        columns: TableColumnSpec[];
        rows: string[][];
        highlightLastRow?: boolean;
    }
    | {
        id: string;
        kind: "chart";
        title: string;
        subtitle?: string;
        source?: string;
        layout?: SecaoLayout;
        image: ChartImage;
    }
    | {
        id: string;
        kind: "photos";
        title: string;
        subtitle?: string;
        source?: string;
        layout?: SecaoLayout;
        columns?: 2 | 3;
        items: PhotoEvidenceItem[];
    }
    | {
        id: string;
        kind: "signatures";
        title: string;
        subtitle?: string;
        source?: string;
        layout?: SecaoLayout;
        items: SignatureEntry[];
    };

export interface PaginaRelatorio {
    /** Rótulo curto da faixa superior da página (ex.: "Visão Executiva & Financeira"). */
    sectionTag: string;
    sections: SecaoRelatorio[];
}

export interface RelatorioSpec {
    filename: string;
    palette: Palette;
    cover: CoverInfo;
    pages: PaginaRelatorio[];
    backCover?: BackCoverInfo;
    sources: string[];
    filterSummary: string;
    attribution?: string;
    requireAllPhotos?: boolean;
}
