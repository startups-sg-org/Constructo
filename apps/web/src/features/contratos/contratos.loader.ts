import type { LoaderFunctionArgs } from "react-router-dom";

import {
    obterTaxonomia,
    type Etapa,
} from "../empreendimentos/empreendimentos.service";
import {
    listarBoletinsMedicao,
    listarContratosEmpreendimento,
    listarEmpresas,
    listarItensContrato,
    obterDossieBoletimMedicao,
    type BoletimMedicao,
    type EmpresaResumo,
    type ItemContratualComSaldo,
} from "./contratos.service";

export type EtapaOpcao = {
    id: number;
    rotulo: string;
};

function achatarEtapas(etapas: Etapa[], prefixo = ""): EtapaOpcao[] {
    return etapas.flatMap((etapa) => {
        const nome = prefixo ? `${prefixo} / ${etapa.nome}` : etapa.nome;
        return [
            { id: etapa.id, rotulo: nome },
            ...achatarEtapas(etapa.subetapas ?? [], nome),
        ];
    });
}

export async function carregarContratosEmpreendimento({ params, request }: LoaderFunctionArgs) {
    const empreendimentoId = Number(params.empreendimentoId);
    if (!Number.isInteger(empreendimentoId) || empreendimentoId <= 0) {
        throw new Response("Empreendimento não encontrado", { status: 404 });
    }

    const [contratos, empresas, etapas] = await Promise.all([
        listarContratosEmpreendimento(empreendimentoId, { signal: request.signal }),
        listarEmpresas({ signal: request.signal }).catch(() => [] as EmpresaResumo[]),
        obterTaxonomia(empreendimentoId, { signal: request.signal })
            .then((tax) => achatarEtapas(tax.etapas ?? []))
            .catch(() => [] as EtapaOpcao[]),
    ]);

    const boletinsPorContrato: Record<string, BoletimMedicao[]> = {};
    const itensPorContrato: Record<string, ItemContratualComSaldo[]> = {};

    await Promise.all(
        contratos.map(async (contrato) => {
            const [boletins, itens] = await Promise.all([
                listarBoletinsMedicao(contrato.id, { signal: request.signal }).catch(
                    () => [] as BoletimMedicao[],
                ),
                listarItensContrato(contrato.id, { signal: request.signal }).catch(
                    () => [] as ItemContratualComSaldo[],
                ),
            ]);
            boletinsPorContrato[contrato.id] = boletins;
            itensPorContrato[contrato.id] = itens;
        }),
    );

    return {
        empreendimentoId,
        contratos,
        empresas,
        etapas,
        boletinsPorContrato,
        itensPorContrato,
    };
}

export async function carregarDossieBoletim({ params, request }: LoaderFunctionArgs) {
    const empreendimentoId = Number(params.empreendimentoId);
    const { contratoId, boletimId } = params;
    if (!Number.isInteger(empreendimentoId) || empreendimentoId <= 0 || !contratoId || !boletimId) {
        throw new Response("Boletim de medição não encontrado", { status: 404 });
    }

    const dossie = await obterDossieBoletimMedicao(contratoId, boletimId, {
        signal: request.signal,
    });

    return {
        empreendimentoId,
        contratoId,
        boletimId,
        dossie,
    };
}
