import type { LoaderFunctionArgs } from "react-router-dom";

import {
    listarContratosEmpreendimento,
    type ContratoResumo,
} from "../contratos/contratos.service";
import {
    listarLancamentosFinanceiros,
    obterDreEmpreendimento,
    obterEvolucaoMensal,
    type RegimeFinanceiro,
} from "./financeiro.service";

const REGEX_MES = /^\d{4}-(0[1-9]|1[0-2])$/;

export function normalizarRegimeParam(valor: string | null): RegimeFinanceiro {
    return valor === "caixa" ? "caixa" : "competencia";
}

export function normalizarMesParam(valor: string | null): string | null {
    if (!valor) return null;
    const limpo = valor.trim();
    return REGEX_MES.test(limpo) ? limpo : null;
}

export async function carregarFinanceiroEmpreendimento({
    params,
    request,
}: LoaderFunctionArgs) {
    const empreendimentoId = Number(params.empreendimentoId);
    if (!Number.isInteger(empreendimentoId) || empreendimentoId <= 0) {
        throw new Response("Empreendimento não encontrado", { status: 404 });
    }

    const url = new URL(request.url);
    const regime = normalizarRegimeParam(url.searchParams.get("regime"));
    const mesSelecionado = normalizarMesParam(url.searchParams.get("mes"));

    const [evolucaoMensal, dre, lancamentos, contratos] = await Promise.all([
        obterEvolucaoMensal(empreendimentoId, regime, { signal: request.signal }),
        obterDreEmpreendimento(empreendimentoId, regime, mesSelecionado, {
            signal: request.signal,
        }),
        listarLancamentosFinanceiros(
            empreendimentoId,
            { regime, competencia: mesSelecionado },
            { signal: request.signal },
        ),
        listarContratosEmpreendimento(empreendimentoId, { signal: request.signal }).catch(
            () => [] as ContratoResumo[],
        ),
    ]);

    return {
        empreendimentoId,
        regime,
        mesSelecionado,
        evolucaoMensal,
        dre,
        lancamentos,
        contratos,
    };
}
