export const progressStatus = [
    "NAO_INICIADO",
    "EM_ANDAMENTO",
    "CONCLUIDO",
] as const;

export type ProgressStatus = (typeof progressStatus)[number];

export type ProgressoMacroetapa = {
    etapa_id: number;
    nome: string;
    ordem: number;
    total: number;
    concluidos: number;
    em_andamento: number;
    nao_iniciados: number;
    percentual: number;
    percentual_fisico: string;
    percentual_financeiro: string;
    valor_contratado: string;
    valor_medido: string;
    status: ProgressStatus;
};

export type ProgressoEmpreendimentoConsolidado = {
    empreendimento_id: number;
    total: number;
    concluidos: number;
    em_andamento: number;
    nao_iniciados: number;
    percentual: number;
    percentual_fisico: string;
    percentual_financeiro: string;
    valor_contratado: string;
    valor_medido: string;
    status: ProgressStatus;
    macroetapas: ProgressoMacroetapa[];
};
