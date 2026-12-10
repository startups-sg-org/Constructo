import type { Evidencia } from "../../modulos/evidencias/types";
import { resolverUrlEvidencia } from "../evidencias/evidencias.service";
import { API_URL } from "../../services/api";

const FOTOS_PADRAO_OBRA = [
    "/images/obra-horizon.jpg",
    "/images/obra-lumina.jpg",
    "/images/obra-vertice.jpg",
    "/images/obra-atrio.jpg",
    "/images/obra-parque-aguas.jpg",
    "/images/hero-architecture.jpg",
] as const;

export type OrigemFotoObra = "evidencia" | "capa" | "padrao";

export type FotoEstagioObra = {
    url: string;
    origem: OrigemFotoObra;
    legenda: string | null;
    capturadoEm: string | null;
};

function ehUrlImagem(url: string): boolean {
    return /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(url) || url.startsWith("data:image/");
}

/**
 * Resolve a fotografia do estágio atual da construção priorizando a evidência
 * fotográfica mais recente registrada em campo, depois a capa configurada
 * do empreendimento e, por fim, uma imagem arquitetônica padrão.
 */
export function resolverFotoEstagioAtualObra({
    empreendimentoId,
    capaUrl,
    evidencias = [],
}: {
    empreendimentoId: number;
    capaUrl?: string | null;
    evidencias?: Evidencia[];
}): FotoEstagioObra {
    const evidenciasImagem = evidencias
        .filter((item) => Boolean(item.arquivo_url) && ehUrlImagem(item.arquivo_url))
        .sort((a, b) => Date.parse(b.capturado_em) - Date.parse(a.capturado_em));

    const maisRecente = evidenciasImagem[0];
    if (maisRecente) {
        return {
            url: resolverUrlEvidencia(maisRecente.arquivo_url),
            origem: "evidencia",
            legenda:
                maisRecente.marco?.nome ||
                maisRecente.local_obra?.nome ||
                maisRecente.descricao_tecnica ||
                "Registro recente da obra",
            capturadoEm: maisRecente.capturado_em,
        };
    }

    if (capaUrl && capaUrl.trim()) {
        const normalizada = capaUrl.startsWith("/uploads/")
            ? `${API_URL}${capaUrl}`
            : capaUrl;
        return {
            url: normalizada,
            origem: "capa",
            legenda: "Capa do empreendimento",
            capturadoEm: null,
        };
    }

    const indiceFallback = Math.abs(empreendimentoId) % FOTOS_PADRAO_OBRA.length;
    return {
        url: FOTOS_PADRAO_OBRA[indiceFallback],
        origem: "padrao",
        legenda: null,
        capturadoEm: null,
    };
}
