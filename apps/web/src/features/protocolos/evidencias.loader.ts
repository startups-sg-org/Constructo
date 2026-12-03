import type { LoaderFunctionArgs } from "react-router-dom";

import { obterStatusProtocolo } from "./protocolos.service";

function idsValidos(params: LoaderFunctionArgs["params"]) {
    const empreendimentoId = Number(params.empreendimentoId);
    const progressoId = Number(params.progressoId);
    if (
        !Number.isInteger(empreendimentoId)
        || empreendimentoId <= 0
        || !Number.isInteger(progressoId)
        || progressoId <= 0
    ) {
        throw new Response("Marco não encontrado", { status: 404 });
    }
    return { empreendimentoId, progressoId };
}

export async function carregarChecklistEvidencias({ params, request }: LoaderFunctionArgs) {
    const { empreendimentoId, progressoId } = idsValidos(params);
    const status = await obterStatusProtocolo(empreendimentoId, progressoId, {
        signal: request.signal,
    });
    return { empreendimentoId, progressoId, status };
}

