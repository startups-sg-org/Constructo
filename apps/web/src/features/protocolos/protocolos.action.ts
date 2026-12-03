import { redirect, type ActionFunctionArgs } from "react-router-dom";

import { mensagemDeErro } from "../shared/actionUtils";
import {
    atualizarItemProtocolo,
    atualizarProtocolo,
    criarItemProtocolo,
    criarProtocolo,
    removerItemProtocolo,
} from "./protocolos.service";

const textoOpcional = (form: FormData, campo: string) =>
    String(form.get(campo) ?? "").trim() || null;

export async function alterarProtocolo({ request, params }: ActionFunctionArgs) {
    const form = await request.formData();
    const intencao = String(form.get("intencao") ?? "");
    const protocoloId = params.protocoloId ? Number(params.protocoloId) : null;

    try {
        if (intencao === "criar-protocolo") {
            const criado = await criarProtocolo(
                {
                    nome: String(form.get("nome") ?? ""),
                    descricao: textoOpcional(form, "descricao"),
                    quantidade_minima: Number(form.get("quantidade_minima") ?? 0),
                },
                { signal: request.signal },
            );
            return redirect(`/admin/protocolos/${criado.id}`);
        }

        if (protocoloId === null) {
            return { ok: false, erro: "Selecione um protocolo para realizar esta alteração." };
        }

        if (intencao === "editar-protocolo") {
            await atualizarProtocolo(
                protocoloId,
                {
                    nome: String(form.get("nome") ?? ""),
                    descricao: textoOpcional(form, "descricao"),
                    quantidade_minima: Number(form.get("quantidade_minima") ?? 0),
                },
                { signal: request.signal },
            );
        } else if (intencao === "criar-item") {
            await criarItemProtocolo(
                protocoloId,
                {
                    nome: String(form.get("nome") ?? ""),
                    descricao: textoOpcional(form, "descricao"),
                    obrigatorio: form.get("obrigatorio") === "true",
                    ordem: Number(form.get("ordem") ?? 0),
                },
                { signal: request.signal },
            );
        } else if (intencao === "editar-item" || intencao === "reordenar-item") {
            const itemId = Number(form.get("item_id"));
            const dados = intencao === "reordenar-item"
                ? { ordem: Number(form.get("ordem") ?? 0) }
                : {
                    nome: String(form.get("nome") ?? ""),
                    descricao: textoOpcional(form, "descricao"),
                    obrigatorio: form.get("obrigatorio") === "true",
                    ordem: Number(form.get("ordem") ?? 0),
                };
            await atualizarItemProtocolo(protocoloId, itemId, dados, {
                signal: request.signal,
            });
        } else if (intencao === "remover-item") {
            await removerItemProtocolo(
                protocoloId,
                Number(form.get("item_id")),
                { signal: request.signal },
            );
        } else {
            return { ok: false, erro: "Ação de protocolo inválida." };
        }

        return { ok: true };
    } catch (error) {
        return {
            ok: false,
            erro: mensagemDeErro(error, "Não foi possível salvar o protocolo."),
        };
    }
}

