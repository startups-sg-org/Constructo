import {
    compararDecimal4,
    decimalParaEscala,
    type ItemMedicaoLancamentoInput,
    type ProgressoEmpreendimentoConsolidado,
} from "@constructo/shared";

import { apiRequest, type ServiceRequestOptions } from "../../services/api";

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

export function obterProgressoEmpreendimento(
    empreendimentoId: number,
    options?: ServiceRequestOptions,
): Promise<ProgressoEmpreendimento> {
    return apiRequest<ProgressoEmpreendimento>(
        `/empreendimentos/${empreendimentoId}/progresso`,
        { signal: options?.signal },
    );
}
