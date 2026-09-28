import type { ActionFunctionArgs } from "react-router-dom";

import { mensagemDeErro } from "../shared/actionUtils";
import { registrarEvidencia } from "./protocolos.service";

export async function adicionarEvidencia({ params, request }: ActionFunctionArgs) {
    const empreendimentoId = Number(params.empreendimentoId);
    const progressoId = Number(params.progressoId);
    const form = await request.formData();

    try {
        await registrarEvidencia(
            empreendimentoId,
            progressoId,
            {
                arquivo_url: String(form.get("arquivo_url") ?? ""),
                descricao: String(form.get("descricao") ?? "").trim() || null,
                capturado_em: new Date().toISOString(),
                item_protocolo_id: form.get("item_protocolo_id")
                    ? Number(form.get("item_protocolo_id"))
                    : null,
            },
            { signal: request.signal },
        );
        return { ok: true };
    } catch (error) {
        return {
            ok: false,
            erro: mensagemDeErro(error, "Não foi possível registrar a evidência."),
        };
    }
}

