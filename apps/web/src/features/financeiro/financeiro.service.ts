import { apiRequest, type ServiceRequestOptions } from "../../services/api";

export type TipoLancamento = "RECEITA" | "DESPESA";

export type CategoriaDre =
    | "RECEITA_BRUTA"
    | "DEDUCAO_IMPOSTO"
    | "CUSTO_DIRETO_MATERIAL"
    | "CUSTO_DIRETO_MAO_OBRA"
    | "CUSTO_DIRETO_OUTROS"
    | "DESPESA_ADMINISTRATIVA";

export type StatusLancamento = "PREVISTO" | "PAGO" | "CANCELADO";

export type RegimeFinanceiro = "competencia" | "caixa";

export type TipoLinhaDre =
    | "RECEITA"
    | "DEDUCAO"
    | "SUBTOTAL"
    | "CUSTO"
    | "DESPESA"
    | "RESULTADO";

export type LancamentoFinanceiro = {
    id: string;
    empreendimento_id: number;
    tipo: TipoLancamento;
    categoria_dre: CategoriaDre;
    descricao: string;
    competencia: string;
    data_vencimento: string | null;
    data_pagamento: string | null;
    status: StatusLancamento;
    valor: string;
    contrato_id: string | null;
    observacao: string | null;
    criado_em: string;
    atualizado_em: string;
};

export type LancamentoFinanceiroInput = {
    tipo: TipoLancamento;
    categoria_dre: CategoriaDre;
    descricao: string;
    competencia: string;
    data_vencimento?: string | null;
    data_pagamento?: string | null;
    status: StatusLancamento;
    valor: string;
    contrato_id?: string | null;
    observacao?: string | null;
};

export type LancamentoFinanceiroUpdateInput = Partial<LancamentoFinanceiroInput>;

export type EvolucaoMensalItem = {
    competencia: string;
    entradas: string;
    saidas: string;
    resultado_mes: string;
    saldo_acumulado: string;
};

export type LinhaDre = {
    codigo: string;
    nome: string;
    valor: string;
    percentual_av: string;
    tipo_linha: TipoLinhaDre;
    nivel: number;
    origem_automatica: boolean;
};

export type KpisDre = {
    receita_liquida: string;
    custo_total: string;
    resultado_liquido: string;
    margem_liquida_percentual: string;
};

export type DreEmpreendimento = {
    empreendimento_id: number;
    regime: RegimeFinanceiro;
    competencia_selecionada: string | null;
    kpis: KpisDre;
    linhas: LinhaDre[];
};

export const ROTULOS_CATEGORIA_DRE: Record<CategoriaDre, string> = {
    RECEITA_BRUTA: "Receita Bruta (Vendas / Repasses / Aportes)",
    DEDUCAO_IMPOSTO: "Deduções e Impostos (ISS, PIS/COFINS, etc.)",
    CUSTO_DIRETO_MATERIAL: "Custos Diretos — Materiais e Insumos",
    CUSTO_DIRETO_MAO_OBRA: "Custos Diretos — Mão de Obra Própria",
    CUSTO_DIRETO_OUTROS: "Custos Diretos — Equipamentos e Outros",
    DESPESA_ADMINISTRATIVA: "Despesas Administrativas e Indiretas",
};

export const ROTULOS_STATUS_LANCAMENTO: Record<StatusLancamento, string> = {
    PREVISTO: "Previsto",
    PAGO: "Pago",
    CANCELADO: "Cancelado",
};

export function inferirTipoPorCategoria(categoria: CategoriaDre): TipoLancamento {
    return categoria === "RECEITA_BRUTA" ? "RECEITA" : "DESPESA";
}

export function formatarCompetenciaMMYYYY(competencia: string): string {
    const [ano, mes] = competencia.split("-");
    if (!ano || !mes) return competencia;
    return `${mes}/${ano}`;
}

export function formatarCompetenciaCurta(competencia: string): string {
    const [ano, mes] = competencia.split("-");
    if (!ano || !mes) return competencia;
    const meses = [
        "jan",
        "fev",
        "mar",
        "abr",
        "mai",
        "jun",
        "jul",
        "ago",
        "set",
        "out",
        "nov",
        "dez",
    ];
    const indice = Number(mes) - 1;
    const nomeMes = meses[indice] ?? mes;
    return `${nomeMes}/${ano.slice(-2)}`;
}

export function obterEvolucaoMensal(
    empreendimentoId: number,
    regime: RegimeFinanceiro,
    options?: ServiceRequestOptions,
    contratoId?: string | null,
): Promise<EvolucaoMensalItem[]> {
    const params = new URLSearchParams({ regime });
    if (contratoId) {
        params.set("contrato_id", contratoId);
    }
    return apiRequest<EvolucaoMensalItem[]>(
        `/empreendimentos/${empreendimentoId}/financeiro/evolucao-mensal?${params.toString()}`,
        { signal: options?.signal },
    );
}

export function obterDreEmpreendimento(
    empreendimentoId: number,
    regime: RegimeFinanceiro,
    competencia?: string | null,
    options?: ServiceRequestOptions,
    contratoId?: string | null,
): Promise<DreEmpreendimento> {
    const params = new URLSearchParams({ regime });
    if (competencia) {
        params.set("competencia", competencia);
    }
    if (contratoId) {
        params.set("contrato_id", contratoId);
    }
    return apiRequest<DreEmpreendimento>(
        `/empreendimentos/${empreendimentoId}/financeiro/dre?${params.toString()}`,
        { signal: options?.signal },
    );
}

export function listarLancamentosFinanceiros(
    empreendimentoId: number,
    filtros: {
        regime?: RegimeFinanceiro;
        competencia?: string | null;
        tipo?: TipoLancamento;
        categoria_dre?: CategoriaDre;
        status?: StatusLancamento;
    } = {},
    options?: ServiceRequestOptions,
): Promise<LancamentoFinanceiro[]> {
    const params = new URLSearchParams();
    if (filtros.regime) params.set("regime", filtros.regime);
    if (filtros.competencia) params.set("competencia", filtros.competencia);
    if (filtros.tipo) params.set("tipo", filtros.tipo);
    if (filtros.categoria_dre) params.set("categoria_dre", filtros.categoria_dre);
    if (filtros.status) params.set("status", filtros.status);
    const qs = params.toString();
    return apiRequest<LancamentoFinanceiro[]>(
        `/empreendimentos/${empreendimentoId}/financeiro/lancamentos${qs ? `?${qs}` : ""}`,
        { signal: options?.signal },
    );
}

export function criarLancamentoFinanceiro(
    empreendimentoId: number,
    payload: LancamentoFinanceiroInput,
    options?: ServiceRequestOptions,
): Promise<LancamentoFinanceiro> {
    return apiRequest<LancamentoFinanceiro>(
        `/empreendimentos/${empreendimentoId}/financeiro/lancamentos`,
        {
            method: "POST",
            body: JSON.stringify(payload),
            signal: options?.signal,
        },
    );
}

export function atualizarLancamentoFinanceiro(
    empreendimentoId: number,
    lancamentoId: string,
    payload: LancamentoFinanceiroUpdateInput,
    options?: ServiceRequestOptions,
): Promise<LancamentoFinanceiro> {
    return apiRequest<LancamentoFinanceiro>(
        `/empreendimentos/${empreendimentoId}/financeiro/lancamentos/${lancamentoId}`,
        {
            method: "PUT",
            body: JSON.stringify(payload),
            signal: options?.signal,
        },
    );
}

export function excluirLancamentoFinanceiro(
    empreendimentoId: number,
    lancamentoId: string,
    options?: ServiceRequestOptions,
): Promise<void> {
    return apiRequest<void>(
        `/empreendimentos/${empreendimentoId}/financeiro/lancamentos/${lancamentoId}`,
        {
            method: "DELETE",
            signal: options?.signal,
        },
    );
}
