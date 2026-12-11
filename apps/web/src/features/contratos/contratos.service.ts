import {
    compararDecimal4,
    decimalParaEscala,
    type ItemMedicaoLancamentoInput,
    type ProgressoEmpreendimentoConsolidado,
} from "@constructo/shared";

import { apiRequest, type ServiceRequestOptions } from "../../services/api";
import { resolverFotoEstagioAtualObra } from "../empreendimentos/resolverFotoEstagioObra";
import { ehUrlImagem, resolverUrlEvidencia } from "../evidencias/evidencias.service";

export { compararDecimal4, decimalParaEscala };

export type StatusBoletim =
    | "RASCUNHO"
    | "EM_ANALISE"
    | "APROVADO"
    | "FATURADO"
    | "ESTORNADO";

export type EmpresaResumo = {
    id: string;
    razao_social: string;
    nome_fantasia: string;
    type: "contratante" | "contratada";
    cnpj: string;
    ativo: boolean;
};

export type ContratoResumo = {
    id: string;
    empreendimento_id: number;
    contratante: { id: string; nome_fantasia: string };
    contratado: { id: string; nome_fantasia: string };
    descricao: string;
    objeto: string;
    valor_total: string;
    bdi_padrao?: string;
    status: "ativo" | "inativo" | "finalizado";
    iniciado_em: string;
    finalizado_em: string | null;
};

export type ItemContratualComSaldo = {
    id: string;
    contrato_id: string;
    etapa_id: number | null;
    descricao: string;
    unidade: string;
    quantidade: string;
    preco_unitario_sem_bdi: string;
    bdi_percentual: string;
    valor_unitario: string;
    valor_total: string;
    ativo: boolean;
    quantidade_acumulada_anterior: string;
    saldo_disponivel: string;
};

export type ItemBoletimMedicao = {
    id: string;
    boletim_id: string;
    item_contratual_id: string;
    quantidade_medida: string;
    valor_unitario_snapshot: string;
    bdi_snapshot: string;
    valor_bruto_item: string;
    valor_glosa_item: string;
    boletim_estornado_id: string | null;
};

export type BoletimMedicao = {
    id: string;
    contrato_id: string;
    numero_sequencial: number;
    competencia: string;
    status: StatusBoletim;
    percentual_retencao: string;
    percentual_reajuste: string;
    valor_bruto: string;
    valor_glosa: string;
    valor_reajuste: string;
    valor_retencao: string;
    valor_liquido: string;
    numero_nota_fiscal: string | null;
    aprovado_em: string | null;
    faturado_em: string | null;
    criado_em: string;
    atualizado_em: string;
    itens: ItemBoletimMedicao[];
};

export type ProgressoEmpreendimento = ProgressoEmpreendimentoConsolidado;

/**
 * Formata uma string decimal (ex: "12345.67" ou "-2400.00") para BRL sem
 * passar por aritmética de ponto flutuante IEEE-754.
 */
export function formatarMoedaDecimal(valor: string | number | null | undefined): string {
    const bruto = String(valor ?? "0").trim();
    const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(bruto);
    if (!match) return "R$ 0,00";

    const [, sinal, inteiroBruto, fracaoBruta = ""] = match;
    const inteiro = inteiroBruto.replace(/^0+(?=\d)/, "");
    const fracao = (fracaoBruta + "00").slice(0, 2);
    const inteiroFormatado = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return `${sinal ? "-" : ""}R$ ${inteiroFormatado},${fracao}`;
}

/**
 * Calcula o valor bruto do item (quantidade * valor_unitario) usando BigInt
 * e arredondamento ROUND_HALF_UP na 2ª casa decimal, idêntico ao backend.
 */
export function calcularPreviewItemMedicao(
    quantidadeStr: string,
    valorUnitarioStr: string,
): string {
    const qtdLimpa = quantidadeStr.trim();
    const unitLimpo = valorUnitarioStr.trim();
    if (!/^\d+(?:\.\d{1,4})?$/.test(qtdLimpa) || !/^\d+(?:\.\d{1,2})?$/.test(unitLimpo)) {
        return "0.00";
    }

    const qtdEscala4 = decimalParaEscala(qtdLimpa, 4);
    const unitEscala2 = decimalParaEscala(unitLimpo, 2);
    const produtoEscala6 = qtdEscala4 * unitEscala2;
    const centavos = (produtoEscala6 + 5000n) / 10000n;
    const inteiro = centavos / 100n;
    const fracao = String(centavos % 100n).padStart(2, "0");
    return `${inteiro}.${fracao}`;
}

export function listarEmpresas(options?: ServiceRequestOptions): Promise<EmpresaResumo[]> {
    return apiRequest<EmpresaResumo[]>("/empresas/", { signal: options?.signal });
}

export function listarContratosEmpreendimento(
    empreendimentoId: number,
    options?: ServiceRequestOptions,
): Promise<ContratoResumo[]> {
    return apiRequest<ContratoResumo[]>(
        `/contratos/?empreendimento_id=${empreendimentoId}`,
        { signal: options?.signal },
    );
}

export function criarContrato(
    dados: {
        empreendimento_id: number;
        contratante_id: string;
        contratado_id: string;
        objeto: string;
        descricao: string;
        valor_total: string;
        bdi_padrao: string;
        data_inicio?: string;
        data_fim?: string;
    },
    options?: ServiceRequestOptions,
): Promise<ContratoResumo> {
    return apiRequest<ContratoResumo>("/contratos/", {
        method: "POST",
        body: JSON.stringify(dados),
        signal: options?.signal,
    });
}

export function listarItensContrato(
    contratoId: string,
    options?: ServiceRequestOptions,
): Promise<ItemContratualComSaldo[]> {
    return apiRequest<ItemContratualComSaldo[]>(
        `/contratos/${contratoId}/itens/`,
        { signal: options?.signal },
    );
}

export function criarItemContratual(
    contratoId: string,
    dados: {
        etapa_id: number | null;
        descricao: string;
        unidade: string;
        quantidade: string;
        preco_unitario_sem_bdi: string;
        bdi_percentual: string;
    },
    options?: ServiceRequestOptions,
): Promise<ItemContratualComSaldo> {
    return apiRequest<ItemContratualComSaldo>(
        `/contratos/${contratoId}/itens/`,
        {
            method: "POST",
            body: JSON.stringify(dados),
            signal: options?.signal,
        },
    );
}

export function registrarAditivoItem(
    contratoId: string,
    itemId: string,
    dados: {
        numero_termo: string;
        delta_quantidade: string;
        justificativa: string;
    },
    options?: ServiceRequestOptions,
): Promise<unknown> {
    return apiRequest(
        `/contratos/${contratoId}/itens/${itemId}/aditivos`,
        {
            method: "POST",
            body: JSON.stringify(dados),
            signal: options?.signal,
        },
    );
}

export function listarBoletinsMedicao(
    contratoId: string,
    options?: ServiceRequestOptions,
): Promise<BoletimMedicao[]> {
    return apiRequest<BoletimMedicao[]>(
        `/contratos/${contratoId}/medicoes/`,
        { signal: options?.signal },
    );
}

export function criarBoletimMedicao(
    contratoId: string,
    dados: {
        competencia: string;
        percentual_retencao: string;
        percentual_reajuste?: string;
    },
    options?: ServiceRequestOptions,
): Promise<BoletimMedicao> {
    return apiRequest<BoletimMedicao>(
        `/contratos/${contratoId}/medicoes/`,
        {
            method: "POST",
            body: JSON.stringify(dados),
            signal: options?.signal,
        },
    );
}

export function registrarItensBoletim(
    contratoId: string,
    boletimId: string,
    itens: ItemMedicaoLancamentoInput[],
    options?: ServiceRequestOptions,
): Promise<BoletimMedicao> {
    return apiRequest<BoletimMedicao>(
        `/contratos/${contratoId}/medicoes/${boletimId}/itens`,
        {
            method: "PUT",
            body: JSON.stringify({ itens }),
            signal: options?.signal,
        },
    );
}

export function enviarBoletimParaAnalise(
    contratoId: string,
    boletimId: string,
    options?: ServiceRequestOptions,
): Promise<BoletimMedicao> {
    return apiRequest<BoletimMedicao>(
        `/contratos/${contratoId}/medicoes/${boletimId}/enviar-analise`,
        { method: "POST", signal: options?.signal },
    );
}

export function aprovarBoletimMedicao(
    contratoId: string,
    boletimId: string,
    options?: ServiceRequestOptions,
): Promise<BoletimMedicao> {
    return apiRequest<BoletimMedicao>(
        `/contratos/${contratoId}/medicoes/${boletimId}/aprovar`,
        { method: "POST", signal: options?.signal },
    );
}

export function faturarBoletimMedicao(
    contratoId: string,
    boletimId: string,
    numeroNotaFiscal: string,
    options?: ServiceRequestOptions,
): Promise<BoletimMedicao> {
    return apiRequest<BoletimMedicao>(
        `/contratos/${contratoId}/medicoes/${boletimId}/faturar`,
        {
            method: "POST",
            body: JSON.stringify({ numero_nota_fiscal: numeroNotaFiscal }),
            signal: options?.signal,
        },
    );
}

export function estornarBoletimMedicao(
    contratoId: string,
    boletimId: string,
    options?: ServiceRequestOptions,
): Promise<BoletimMedicao> {
    return apiRequest<BoletimMedicao>(
        `/contratos/${contratoId}/medicoes/${boletimId}/estornar`,
        { method: "POST", signal: options?.signal },
    );
}

export type ItemBoletimDossie = ItemBoletimMedicao & {
    descricao_item: string;
    unidade: string;
    quantidade_contratada: string;
    quantidade_acumulada_anterior: string;
    quantidade_acumulada_atual: string;
    saldo_restante: string;
    percentual_fisico_acumulado: string;
    etapa_id: number | null;
    etapa_nome: string | null;
    preco_unitario_sem_bdi: string;
    valor_liquido_item: string;
    saldo_restante_valor?: string;
};

export type EmpresaDossie = {
    id: string;
    razao_social: string;
    nome_fantasia: string;
    cnpj: string;
    email: string;
    telefone: string;
    type: string;
};

export type BoletimSerieItem = {
    id: string;
    numero_sequencial: number;
    competencia: string;
    status: StatusBoletim;
    valor_bruto: string;
    valor_glosa: string;
    valor_reajuste: string;
    valor_retencao: string;
    valor_liquido: string;
    numero_nota_fiscal: string | null;
    aprovado_em: string | null;
    faturado_em: string | null;
};

export type AditivoDossie = {
    id: string;
    item_contratual_id: string;
    item_descricao: string;
    unidade?: string;
    numero_termo: string;
    delta_quantidade: string;
    preco_unitario_com_bdi?: string;
    impacto_financeiro?: string;
    justificativa: string;
    criado_em: string;
};

export type MarcoProgressoDossie = {
    marco_id: number;
    marco_nome: string;
    etapa_id: number;
    etapa_nome: string;
    total_locais: number;
    concluidos: number;
    em_andamento: number;
    nao_iniciados: number;
    percentual_concluido: string;
    locais_concluidos: string[];
};

export type MacroetapaLastroDossie = {
    etapa_id: number;
    etapa_nome: string;
    valor_contratado_etapa: string;
    valor_medido_anterior_etapa: string;
    valor_medido_atual_etapa: string;
    percentual_fisico_etapa: string;
    percentual_financeiro_etapa?: string;
    tem_locais_aferidos?: boolean;
    divergencia_fisico_financeira?: boolean;
    marcos: MarcoProgressoDossie[];
};

export type ProtocoloConformidadeDossie = {
    protocolo_id: number;
    protocolo_nome: string;
    descricao: string | null;
    marco_id: number;
    marco_nome: string;
    etapa_nome: string;
    quantidade_minima: number;
    evidencias_registradas: number;
    itens_obrigatorios_total: number;
    itens_obrigatorios_atendidos: number;
    itens_totais: number;
    atendido: boolean;
    itens: Array<{
        id: number;
        nome: string;
        obrigatorio: boolean;
        atendido: boolean;
    }>;
};

export type EvidenciaDossie = {
    id: number;
    arquivo_url: string;
    descricao_tecnica: string | null;
    capturado_em: string;
    na_competencia: boolean;
    anterior_ao_contrato?: boolean;
    pertence_escopo_contrato?: boolean;
    local_nome: string;
    local_tipo: string;
    marco_id: number;
    marco_nome: string;
    etapa_id: number;
    etapa_nome: string;
    item_protocolo_nome: string | null;
    responsavel_nome: string;
};

export type LancamentoDossie = {
    id: string;
    tipo: string;
    categoria_dre: string;
    descricao: string;
    competencia: string;
    status: string;
    valor: string;
    data_vencimento: string | null;
    data_pagamento: string | null;
};

export type EventoTimelineDossie = {
    data_hora: string;
    tipo: string;
    titulo: string;
    detalhe: string | null;
    responsavel: string | null;
};

export type VerificacaoAuditoriaDossie = {
    codigo: string;
    titulo: string;
    aprovado: boolean;
    severidade?: "OK" | "RESSALVA" | "BLOQUEANTE";
    detalhe: string;
};

export type StatusAuditoriaDossie =
    | "APTO"
    | "APTO_COM_RESSALVAS"
    | "PENDENTE_DE_REVISAO"
    | "COM_ALERTAS";

export function formatarCnpj(cnpj: string | null | undefined): string {
    const digitos = (cnpj ?? "").replace(/\D/g, "");
    if (digitos.length !== 14) {
        return cnpj?.trim() ? `${cnpj.trim()} (CNPJ inválido)` : "Não informado";
    }
    if (/^(\d)\1{13}$/.test(digitos)) {
        return `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5, 8)}/${digitos.slice(8, 12)}-${digitos.slice(12)} (Inválido)`;
    }
    return `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5, 8)}/${digitos.slice(8, 12)}-${digitos.slice(12)}`;
}

export function formatarDataHoraSegura(iso: string | null | undefined): string {
    if (!iso) return "-";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso).trim();
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${dd}/${mm}/${yyyy} às ${hh}:${min}`;
}

export type BoletimMedicaoDossie = {
    empreendimento: {
        id: number;
        nome: string;
        descricao: string | null;
        endereco: string | null;
        status: string;
        cidade_uf: string | null;
        tipologia: string | null;
        construtora_nome: string | null;
        previsao_entrega: string | null;
        capa_url?: string | null;
    };
    contrato: {
        id: string;
        objeto: string;
        descricao: string;
        status: string;
        bdi_padrao: string;
        valor_original?: string;
        valor_aditivos?: string;
        valor_total: string;
        iniciado_em: string;
        finalizado_em: string | null;
        contratante: EmpresaDossie;
        contratado: EmpresaDossie;
        valor_medido_anterior: string;
        valor_medido_atual: string;
        valor_medido_acumulado: string;
        retencao_acumulada?: string;
        reajuste_acumulado?: string;
        glosa_acumulada?: string;
        saldo_contratual: string;
        percentual_executado: string;
    };
    boletim: BoletimMedicao;
    itens: ItemBoletimDossie[];
    serie_boletins: BoletimSerieItem[];
    aditivos: AditivoDossie[];
    macroetapas_lastro: MacroetapaLastroDossie[];
    protocolos_conformidade: ProtocoloConformidadeDossie[];
    evidencias: EvidenciaDossie[];
    evidencias_obra_galeria?: EvidenciaDossie[];
    lancamentos_financeiros: LancamentoDossie[];
    historico_eventos: EventoTimelineDossie[];
    analise_auditoria: {
        status_geral: StatusAuditoriaDossie;
        resumo_escopo: string;
        memoria_calculo_texto: string;
        lastro_fisico_texto: string;
        recomendacao_final: string;
        evidencias_fora_escopo_count?: number;
        protocolos_aplicaveis_status?: string;
        alertas_detalhados?: string[];
        verificacoes: VerificacaoAuditoriaDossie[];
    };
};

export function obterProgressoEmpreendimento(
    empreendimentoId: number,
    options?: ServiceRequestOptions,
    contratoId?: string | null,
): Promise<ProgressoEmpreendimento> {
    const query = contratoId
        ? `?contrato_id=${encodeURIComponent(contratoId)}`
        : "";
    return apiRequest<ProgressoEmpreendimento>(
        `/empreendimentos/${empreendimentoId}/progresso${query}`,
        { signal: options?.signal },
    );
}

export function obterDossieBoletimMedicao(
    contratoId: string,
    boletimId: string,
    options?: ServiceRequestOptions,
): Promise<BoletimMedicaoDossie> {
    return apiRequest<BoletimMedicaoDossie>(
        `/contratos/${contratoId}/medicoes/${boletimId}/dossie`,
        { signal: options?.signal },
    );
}

/**
 * Resolve sempre uma foto da obra para ilustrar a capa do PDF de medição:
 * 1) primeira evidência do escopo medido;
 * 2) registro visual geral da obra (`evidencias_obra_galeria`);
 * 3) capa do empreendimento (`capa_url`) ou foto representativa padrão.
 */
export function resolverCapaDossiePdf(dossie: BoletimMedicaoDossie): string {
    const fotoEscopo = dossie.evidencias.find(
        (item) => Boolean(item.arquivo_url) && ehUrlImagem(item.arquivo_url),
    );
    if (fotoEscopo) {
        return resolverUrlEvidencia(fotoEscopo.arquivo_url);
    }
    const fotoGaleria = (dossie.evidencias_obra_galeria ?? []).find(
        (item) => Boolean(item.arquivo_url) && ehUrlImagem(item.arquivo_url),
    );
    if (fotoGaleria) {
        return resolverUrlEvidencia(fotoGaleria.arquivo_url);
    }
    return resolverFotoEstagioAtualObra({
        empreendimentoId: dossie.empreendimento.id,
        capaUrl: dossie.empreendimento.capa_url,
    }).url;
}
