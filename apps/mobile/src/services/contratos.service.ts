import { apiRequest } from './api';

export type StatusBoletimMobile =
  | 'RASCUNHO'
  | 'EM_ANALISE'
  | 'APROVADO'
  | 'FATURADO'
  | 'ESTORNADO';

export interface ContratoResumoMobile {
  id: string;
  empreendimento_id: number;
  contratante: { id: string; nome_fantasia: string };
  contratado: { id: string; nome_fantasia: string };
  descricao: string;
  objeto: string;
  valor_total: string;
  bdi_padrao?: string;
  status: 'ativo' | 'inativo' | 'finalizado';
}

export interface BoletimMedicaoMobile {
  id: string;
  contrato_id: string;
  numero_sequencial: number;
  competencia: string;
  status: StatusBoletimMobile;
  percentual_retencao: string;
  percentual_reajuste: string;
  valor_bruto: string;
  valor_glosa: string;
  valor_reajuste: string;
  valor_retencao: string;
  valor_liquido: string;
  numero_nota_fiscal: string | null;
}

export function formatarMoedaDecimal(valor: string | number | null | undefined): string {
  const bruto = String(valor ?? '0').trim();
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(bruto);
  if (!match) return 'R$ 0,00';

  const [, sinal, inteiroBruto, fracaoBruta = ''] = match;
  const inteiro = inteiroBruto.replace(/^0+(?=\d)/, '');
  const fracao = (fracaoBruta + '00').slice(0, 2);
  const inteiroFormatado = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sinal ? '-' : ''}R$ ${inteiroFormatado},${fracao}`;
}

export async function listarContratosEmpreendimento(
  empreendimentoId: number
): Promise<ContratoResumoMobile[]> {
  return apiRequest<ContratoResumoMobile[]>(
    `/contratos/?empreendimento_id=${empreendimentoId}`
  );
}

export async function listarBoletinsMedicao(
  contratoId: string
): Promise<BoletimMedicaoMobile[]> {
  return apiRequest<BoletimMedicaoMobile[]>(`/contratos/${contratoId}/medicoes/`);
}
