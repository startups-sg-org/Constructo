import { apiRequest, type ServiceRequestOptions } from "../../services/api";

export type StatusObraPublica = "PLANEJADO" | "EM_ANDAMENTO" | "CONCLUIDO" | "INATIVO";

export type EmpreendimentoVitrine = {
    id: number;
    nome: string;
    descricao: string | null;
    endereco: string | null;
    cidade_uf: string | null;
    construtora_nome: string | null;
    tipologia: string | null;
    status: StatusObraPublica;
    previsao_entrega: string | null;
    area_total_m2: string | null;
    capa_url: string | null;
    contato_comercial: string | null;
    destaque_vitrine: boolean;
    total_torres: number;
    total_pavimentos: number;
    total_unidades: number;
    percentual_fisico: string;
    etapa_atual: string | null;
    auditoria_em_dia: boolean;
};

export type FiltrosVitrinePublica = {
    cidade?: string;
    construtora?: string;
    tipologia?: string;
    estagio?: string;
    progresso_min?: number;
    progresso_max?: number;
};

export type LeadConstrutoraPayload = {
    nome: string;
    empresa: string;
    email: string;
    telefone?: string | null;
    empreendimento_id?: number | null;
    mensagem?: string | null;
};

export type LeadConstrutoraResposta = {
    id: number;
    nome: string;
    empresa: string;
    email: string;
    telefone: string | null;
    empreendimento_id: number | null;
    mensagem: string | null;
    criado_em: string;
};

export function listarVitrinePublica(
    filtros: FiltrosVitrinePublica = {},
    options?: ServiceRequestOptions,
): Promise<EmpreendimentoVitrine[]> {
    const params = new URLSearchParams();
    if (filtros.cidade?.trim()) params.set("cidade", filtros.cidade.trim());
    if (filtros.construtora?.trim()) params.set("construtora", filtros.construtora.trim());
    if (filtros.tipologia?.trim()) params.set("tipologia", filtros.tipologia.trim());
    if (filtros.estagio?.trim()) params.set("estagio", filtros.estagio.trim());
    if (filtros.progresso_min !== undefined) {
        params.set("progresso_min", String(filtros.progresso_min));
    }
    if (filtros.progresso_max !== undefined) {
        params.set("progresso_max", String(filtros.progresso_max));
    }
    const qs = params.toString();
    return apiRequest<EmpreendimentoVitrine[]>(
        `/publico/empreendimentos${qs ? `?${qs}` : ""}`,
        { signal: options?.signal },
    );
}

export function registrarLeadConstrutora(
    payload: LeadConstrutoraPayload,
    options?: ServiceRequestOptions,
): Promise<LeadConstrutoraResposta> {
    return apiRequest<LeadConstrutoraResposta>("/publico/leads-construtoras", {
        method: "POST",
        body: JSON.stringify(payload),
        signal: options?.signal,
    });
}

export type VitrineEmpreendimentoConfig = {
    id: number;
    publico_vitrine: boolean;
    destaque_vitrine: boolean;
    construtora_nome: string | null;
    cidade_uf: string | null;
    tipologia: string | null;
    previsao_entrega: string | null;
    area_total_m2: string | null;
    capa_url: string | null;
    contato_comercial: string | null;
};

export type VitrineEmpreendimentoConfigUpdate = Partial<Omit<VitrineEmpreendimentoConfig, "id">>;

export function obterConfigVitrine(
    empreendimentoId: number,
    options?: ServiceRequestOptions,
): Promise<VitrineEmpreendimentoConfig> {
    return apiRequest<VitrineEmpreendimentoConfig>(
        `/empreendimentos/${empreendimentoId}/vitrine`,
        { signal: options?.signal },
    );
}

export function atualizarConfigVitrine(
    empreendimentoId: number,
    dados: VitrineEmpreendimentoConfigUpdate,
    options?: ServiceRequestOptions,
): Promise<VitrineEmpreendimentoConfig> {
    return apiRequest<VitrineEmpreendimentoConfig>(
        `/empreendimentos/${empreendimentoId}/vitrine`,
        {
            method: "PATCH",
            body: JSON.stringify(dados),
            signal: options?.signal,
        },
    );
}
