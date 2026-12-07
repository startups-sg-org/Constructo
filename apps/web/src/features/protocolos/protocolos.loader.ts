import type { LoaderFunctionArgs } from "react-router-dom";

import {
    listarProtocolos,
    obterProtocolo,
    type ProtocoloEvidencia,
} from "./protocolos.service";

export type ProtocolEditorData = {
    protocolos: ProtocoloEvidencia[];
    protocolo: ProtocoloEvidencia | null;
};

export async function carregarEditorProtocolos({
    params,
    request,
}: LoaderFunctionArgs): Promise<ProtocolEditorData> {
    const protocoloId = params.protocoloId ? Number(params.protocoloId) : null;
    if (protocoloId !== null && (!Number.isInteger(protocoloId) || protocoloId <= 0)) {
        throw new Response("Protocolo não encontrado", { status: 404 });
    }

    const [protocolos, protocolo] = await Promise.all([
        listarProtocolos({ signal: request.signal }),
        protocoloId === null
            ? Promise.resolve(null)
            : obterProtocolo(protocoloId, { signal: request.signal }),
    ]);
    return { protocolos, protocolo };
}

