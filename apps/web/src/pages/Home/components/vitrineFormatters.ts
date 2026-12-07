import type { EmpreendimentoVitrine } from "../../../features/vitrine/vitrine.service";
import { API_URL } from "../../../services/api";

export function formatarBadgeStatusObra(obra: EmpreendimentoVitrine): string {
    const pct = Math.round(Number(obra.percentual_fisico || 0));
    if (obra.status === "CONCLUIDO") return "Entrega concluída";
    if (obra.status === "PLANEJADO") return "Lançamento auditado";
    return `Em execução • ${pct}%`;
}

export function formatarAreaM2(area: string | null): string {
    if (!area) return "Projeto sob medida";
    const num = Number(area);
    if (!Number.isFinite(num) || num <= 0) return "Projeto sob medida";
    return `${Math.round(num).toLocaleString("pt-BR")} m²`;
}

export function resolverImagemCapaObra(capaUrl: string | null): string {
    if (!capaUrl) return "/images/obra-horizon.jpg";
    if (capaUrl.startsWith("/uploads/")) return `${API_URL}${capaUrl}`;
    return capaUrl;
}

export function clampPercentual(valor: string | number | null | undefined): number {
    const num = Number(valor ?? 0);
    if (!Number.isFinite(num)) return 0;
    return Math.max(0, Math.min(100, Math.round(num)));
}
