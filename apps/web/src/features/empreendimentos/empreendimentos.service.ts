import type {
    AtualizacaoEmpreendimentoData,
    AtualizacaoLocalData,
    Empreendimento,
    EmpreendimentoFormData,
    EstruturaLocal,
    LocalObra,
    LocalRaizFormData,
    PavimentoFormData,
    UnidadeFormData,
} from "@constructo/shared";

import { apiRequest, type ServiceRequestOptions } from "../../services/api";

export type Marco = {
    id: number;
    etapa_id: number;
    nome: string;
    ordem: number;
    descricao_tecnica?: string | null;
    descricao_cliente?: string | null;
};

export type Etapa = {
    id: number;
    taxonomia_id: number;
    parent_id?: number | null;
    nome: string;
    ordem: number;
    descricao_tecnica?: string | null;
    descricao_cliente?: string | null;
    marcos?: Marco[];
    subetapas?: Etapa[];
};

export type Taxonomia = {
    id: number;
    nome: string;
    descricao?: string | null;
    empreendimento_id?: number | null;
    origem_taxonomia_id?: number | null;
    is_padrao: boolean;
    etapas?: Etapa[];
};

export type VinculoCompradorUnidade = {
    usuario_id: number;
    local_obra_id: number;
};

export type ProgressoLocal = {
    local: Pick<LocalObra, "id" | "nome" | "tipo">;
    progresso: number;
    total_marcos: number;
    concluidos: number;
    em_andamento: number;
    nao_iniciados: number;
    quantidade_pavimentos: number;
    quantidade_unidades: number;
    progresso_por_etapa: Array<{
        etapa_id: number;
        nome: string;
        total_marcos: number;
        concluidos: number;
        em_andamento: number;
        nao_iniciados: number;
        percentual: number;
    }>;
};

export function obterProgressoLocal(localId: number, options?: ServiceRequestOptions) {
    return apiRequest<ProgressoLocal>(`/api/admin/locais/${localId}/progresso`, {
        signal: options?.signal,
    });
}

export function obterTaxonomia(empreendimentoId: number, options?: ServiceRequestOptions) {
    return apiRequest<Taxonomia>(`/empreendimentos/${empreendimentoId}/taxonomia`, {
        signal: options?.signal,
    });
}

export function listarTaxonomiasDisponiveis(options?: ServiceRequestOptions) {
    return apiRequest<Taxonomia[]>("/empreendimentos/taxonomias/disponiveis", {
        signal: options?.signal,
    });
}

export function configurarTaxonomia(
    empreendimentoId: number,
    dados: { origem_taxonomia_id: number; nome?: string; descricao?: string },
    options?: ServiceRequestOptions,
) {
    return apiRequest<Taxonomia>(`/empreendimentos/${empreendimentoId}/taxonomia/configurar`, {
        method: "POST",
        body: JSON.stringify(dados),
        signal: options?.signal,
    });
}

export function listarEtapasTaxonomia(
    empreendimentoId: number,
    parentId?: number,
    options?: ServiceRequestOptions,
) {
    const query = parentId === undefined ? "" : `?parent_id=${parentId}`;
    return apiRequest<Etapa[]>(
        `/empreendimentos/${empreendimentoId}/taxonomia/etapas${query}`,
        { signal: options?.signal },
    );
}

export function listarMarcosTaxonomia(
    empreendimentoId: number,
    etapaId: number,
    options?: ServiceRequestOptions,
) {
    return apiRequest<Marco[]>(
        `/empreendimentos/${empreendimentoId}/taxonomia/etapas/${etapaId}/marcos`,
        { signal: options?.signal },
    );
}

export function criarEtapaTaxonomia(
    empreendimentoId: number,
    dados: Omit<Etapa, "id" | "taxonomia_id" | "marcos" | "subetapas">,
    options?: ServiceRequestOptions,
) {
    return apiRequest<Etapa>(`/empreendimentos/${empreendimentoId}/taxonomia/etapas`, {
        method: "POST",
        body: JSON.stringify(dados),
        signal: options?.signal,
    });
}

export function atualizarEtapaTaxonomia(
    empreendimentoId: number,
    etapaId: number,
    dados: Partial<Omit<Etapa, "id" | "taxonomia_id" | "marcos" | "subetapas">>,
    options?: ServiceRequestOptions,
) {
    return apiRequest<Etapa>(
        `/empreendimentos/${empreendimentoId}/taxonomia/etapas/${etapaId}`,
        { method: "PATCH", body: JSON.stringify(dados), signal: options?.signal },
    );
}

export function criarMarcoTaxonomia(
    empreendimentoId: number,
    etapaId: number,
    dados: Omit<Marco, "id" | "etapa_id">,
    options?: ServiceRequestOptions,
) {
    return apiRequest<Marco>(
        `/empreendimentos/${empreendimentoId}/taxonomia/etapas/${etapaId}/marcos`,
        { method: "POST", body: JSON.stringify(dados), signal: options?.signal },
    );
}

export function atualizarMarcoTaxonomia(
    empreendimentoId: number,
    marcoId: number,
    dados: Partial<Omit<Marco, "id" | "etapa_id">>,
    options?: ServiceRequestOptions,
) {
    return apiRequest<Marco>(`/empreendimentos/${empreendimentoId}/taxonomia/marcos/${marcoId}`, {
        method: "PATCH",
        body: JSON.stringify(dados),
        signal: options?.signal,
    });
}

export function criarEmpreendimento(
    dados: EmpreendimentoFormData,
    options?: ServiceRequestOptions,
): Promise<Empreendimento> {
    return apiRequest<Empreendimento>("/empreendimentos/", {
        method: "POST",
        body: JSON.stringify(dados),
        signal: options?.signal,
    });
}

export function listarEmpreendimentos(
    options?: ServiceRequestOptions,
): Promise<Empreendimento[]> {
    return apiRequest<Empreendimento[]>("/empreendimentos/", {
        signal: options?.signal,
    });
}

export function obterEmpreendimento(
    empreendimentoId: number,
    options?: ServiceRequestOptions,
): Promise<Empreendimento> {
    return apiRequest<Empreendimento>(`/empreendimentos/${empreendimentoId}`, {
        signal: options?.signal,
    });
}

export function atualizarEmpreendimento(
    empreendimentoId: number,
    dados: AtualizacaoEmpreendimentoData,
    options?: ServiceRequestOptions,
): Promise<Empreendimento> {
    return apiRequest<Empreendimento>(`/empreendimentos/${empreendimentoId}`, {
        method: "PATCH",
        body: JSON.stringify(dados),
        signal: options?.signal,
    });
}

export function listarLocaisRaiz(
    empreendimentoId: number,
    options?: ServiceRequestOptions,
): Promise<LocalObra[]> {
    return apiRequest<LocalObra[]>(`/empreendimentos/${empreendimentoId}/locais`, {
        signal: options?.signal,
    });
}

export function obterEstruturaFisica(
    empreendimentoId: number,
    options?: ServiceRequestOptions,
): Promise<EstruturaLocal[]> {
    return apiRequest<EstruturaLocal[]>(
        `/empreendimentos/${empreendimentoId}/estrutura-fisica`,
        { signal: options?.signal },
    );
}

export function atualizarLocal(
    empreendimentoId: number,
    localId: number,
    dados: AtualizacaoLocalData,
    options?: ServiceRequestOptions,
): Promise<LocalObra> {
    return apiRequest<LocalObra>(`/empreendimentos/${empreendimentoId}/locais/${localId}`, {
        method: "PATCH",
        body: JSON.stringify(dados),
        signal: options?.signal,
    });
}

export function criarLocalRaiz(
    empreendimentoId: number,
    dados: LocalRaizFormData,
    options?: ServiceRequestOptions,
): Promise<LocalObra> {
    return apiRequest<LocalObra>(`/empreendimentos/${empreendimentoId}/locais`, {
        method: "POST",
        body: JSON.stringify(dados),
        signal: options?.signal,
    });
}

export function listarPavimentos(
    empreendimentoId: number,
    parentId: number,
    options?: ServiceRequestOptions,
): Promise<LocalObra[]> {
    return apiRequest<LocalObra[]>(
        `/empreendimentos/${empreendimentoId}/locais/${parentId}/pavimentos`,
        { signal: options?.signal },
    );
}

export function criarPavimento(
    empreendimentoId: number,
    parentId: number,
    dados: PavimentoFormData,
    options?: ServiceRequestOptions,
): Promise<LocalObra> {
    return apiRequest<LocalObra>(
        `/empreendimentos/${empreendimentoId}/locais/${parentId}/pavimentos`,
        {
            method: "POST",
            body: JSON.stringify(dados),
            signal: options?.signal,
        },
    );
}

export function listarUnidades(
    empreendimentoId: number,
    parentId: number,
    options?: ServiceRequestOptions,
): Promise<LocalObra[]> {
    return apiRequest<LocalObra[]>(
        `/empreendimentos/${empreendimentoId}/locais/${parentId}/unidades`,
        { signal: options?.signal },
    );
}

export function criarUnidade(
    empreendimentoId: number,
    parentId: number,
    dados: UnidadeFormData,
    options?: ServiceRequestOptions,
): Promise<LocalObra> {
    return apiRequest<LocalObra>(
        `/empreendimentos/${empreendimentoId}/locais/${parentId}/unidades`,
        {
            method: "POST",
            body: JSON.stringify(dados),
            signal: options?.signal,
        },
    );
}

export function vincularCompradorAUnidade(
    empreendimentoId: number,
    unidadeId: number,
    usuarioId: number,
    options?: ServiceRequestOptions,
): Promise<VinculoCompradorUnidade> {
    return apiRequest<VinculoCompradorUnidade>(
        `/empreendimentos/${empreendimentoId}/locais/${unidadeId}/compradores`,
        {
            method: "POST",
            body: JSON.stringify({ usuario_id: usuarioId }),
            signal: options?.signal,
        },
    );
}

export function listarCompradoresDaUnidade(
    empreendimentoId: number,
    unidadeId: number,
    options?: ServiceRequestOptions,
): Promise<VinculoCompradorUnidade[]> {
    return apiRequest<VinculoCompradorUnidade[]>(
        `/empreendimentos/${empreendimentoId}/locais/${unidadeId}/compradores`,
        { signal: options?.signal },
    );
}

export type MarcoProgressoUnidade = {
    marco_id: number;
    etapa_id: number;
    etapa_nome: string;
    marco_nome: string;
    ordem: number;
    progresso_id: number | null;
    status: "NAO_INICIADO" | "EM_ANDAMENTO" | "CONCLUIDO";
    iniciado_em: string | null;
    concluido_em: string | null;
};

export type ProgressoMarcoRegistro = {
    id: number;
    local_obra_id: number;
    marco_id: number;
    status: "NAO_INICIADO" | "EM_ANDAMENTO" | "CONCLUIDO";
    iniciado_em: string | null;
    concluido_em: string | null;
    criado_em: string;
    atualizado_em: string;
};

export function listarMarcosProgressoUnidade(
    empreendimentoId: number,
    localId: number,
    options?: ServiceRequestOptions,
): Promise<MarcoProgressoUnidade[]> {
    return apiRequest<MarcoProgressoUnidade[]>(
        `/empreendimentos/${empreendimentoId}/locais/${localId}/marcos-progresso`,
        { signal: options?.signal },
    );
}

export function criarProgressoMarco(
    empreendimentoId: number,
    dados: { local_obra_id: number; marco_id: number },
    options?: ServiceRequestOptions,
): Promise<ProgressoMarcoRegistro> {
    return apiRequest<ProgressoMarcoRegistro>(
        `/empreendimentos/${empreendimentoId}/progressos`,
        {
            method: "POST",
            body: JSON.stringify(dados),
            signal: options?.signal,
        },
    );
}

export function iniciarProgressoMarco(
    empreendimentoId: number,
    progressoId: number,
    options?: ServiceRequestOptions,
): Promise<ProgressoMarcoRegistro> {
    return apiRequest<ProgressoMarcoRegistro>(
        `/empreendimentos/${empreendimentoId}/progressos/${progressoId}/iniciar`,
        { method: "POST", signal: options?.signal },
    );
}

export function concluirProgressoMarco(
    empreendimentoId: number,
    progressoId: number,
    options?: ServiceRequestOptions,
): Promise<ProgressoMarcoRegistro> {
    return apiRequest<ProgressoMarcoRegistro>(
        `/empreendimentos/${empreendimentoId}/progressos/${progressoId}/concluir`,
        { method: "POST", signal: options?.signal },
    );
}

export function reabrirProgressoMarco(
    empreendimentoId: number,
    progressoId: number,
    options?: ServiceRequestOptions,
): Promise<ProgressoMarcoRegistro> {
    return apiRequest<ProgressoMarcoRegistro>(
        `/empreendimentos/${empreendimentoId}/progressos/${progressoId}/reabrir`,
        { method: "POST", signal: options?.signal },
    );
}
