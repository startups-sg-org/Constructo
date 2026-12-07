import { apiRequest, type ServiceRequestOptions } from "../../services/api";

export type EstadoProtocolo = "SEM_PROTOCOLO" | "INCOMPLETO" | "COMPLETO";

export type ItemProtocolo = {
    id: number;
    protocolo_id: number;
    nome: string;
    descricao: string | null;
    obrigatorio: boolean;
    ordem: number;
    criado_em: string;
    atualizado_em: string;
};

export type ProtocoloEvidencia = {
    id: number;
    nome: string;
    descricao: string | null;
    quantidade_minima: number;
    criado_em: string;
    atualizado_em: string;
    itens: ItemProtocolo[];
};

export type ItemChecklist = {
    id: number;
    nome: string;
    descricao: string | null;
    obrigatorio: boolean;
    ordem: number;
    concluido: boolean;
    evidencias_registradas: number;
};

export type StatusProtocolo = {
    estado: EstadoProtocolo;
    protocolo: ProtocoloEvidencia | null;
    quantidade_registrada: number;
    quantidade_minima: number;
    quantidade_atendida: boolean;
    itens: ItemChecklist[];
    itens_obrigatorios_pendentes: ItemChecklist[];
    pendencias: string[];
};

export type DadosProtocolo = Pick<
    ProtocoloEvidencia,
    "nome" | "descricao" | "quantidade_minima"
>;

export type DadosItemProtocolo = Pick<
    ItemProtocolo,
    "nome" | "descricao" | "obrigatorio" | "ordem"
>;

const caminhoProtocolos = "/api/admin/protocolos-evidencia";

export function listarProtocolos(options?: ServiceRequestOptions) {
    return apiRequest<ProtocoloEvidencia[]>(caminhoProtocolos, {
        signal: options?.signal,
    });
}

export function obterProtocolo(id: number, options?: ServiceRequestOptions) {
    return apiRequest<ProtocoloEvidencia>(`${caminhoProtocolos}/${id}`, {
        signal: options?.signal,
    });
}

export function criarProtocolo(dados: DadosProtocolo, options?: ServiceRequestOptions) {
    return apiRequest<ProtocoloEvidencia>(caminhoProtocolos, {
        method: "POST",
        body: JSON.stringify(dados),
        signal: options?.signal,
    });
}

export function atualizarProtocolo(
    id: number,
    dados: Partial<DadosProtocolo>,
    options?: ServiceRequestOptions,
) {
    return apiRequest<ProtocoloEvidencia>(`${caminhoProtocolos}/${id}`, {
        method: "PATCH",
        body: JSON.stringify(dados),
        signal: options?.signal,
    });
}

export function criarItemProtocolo(
    protocoloId: number,
    dados: DadosItemProtocolo,
    options?: ServiceRequestOptions,
) {
    return apiRequest<ItemProtocolo>(`${caminhoProtocolos}/${protocoloId}/itens`, {
        method: "POST",
        body: JSON.stringify(dados),
        signal: options?.signal,
    });
}

export function atualizarItemProtocolo(
    protocoloId: number,
    itemId: number,
    dados: Partial<DadosItemProtocolo>,
    options?: ServiceRequestOptions,
) {
    return apiRequest<ItemProtocolo>(
        `${caminhoProtocolos}/${protocoloId}/itens/${itemId}`,
        {
            method: "PATCH",
            body: JSON.stringify(dados),
            signal: options?.signal,
        },
    );
}

export function removerItemProtocolo(
    protocoloId: number,
    itemId: number,
    options?: ServiceRequestOptions,
) {
    return apiRequest<void>(`${caminhoProtocolos}/${protocoloId}/itens/${itemId}`, {
        method: "DELETE",
        signal: options?.signal,
    });
}

export function obterStatusProtocolo(
    empreendimentoId: number,
    progressoId: number,
    options?: ServiceRequestOptions,
) {
    return apiRequest<StatusProtocolo>(
        `/empreendimentos/${empreendimentoId}/progressos/${progressoId}/protocolo`,
        { signal: options?.signal },
    );
}

export function registrarEvidencia(
    empreendimentoId: number,
    progressoId: number,
    dados: {
        arquivo_url: string;
        descricao?: string | null;
        capturado_em: string;
        item_protocolo_id?: number | null;
    },
    options?: ServiceRequestOptions,
) {
    return apiRequest(
        `/empreendimentos/${empreendimentoId}/progressos/${progressoId}/evidencias`,
        {
            method: "POST",
            body: JSON.stringify(dados),
            signal: options?.signal,
        },
    );
}

