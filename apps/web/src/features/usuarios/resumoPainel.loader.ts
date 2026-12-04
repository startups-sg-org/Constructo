import type { LoaderFunctionArgs } from "react-router-dom";

import type { DashboardSummaryData } from "../../componentes/DashboardSummary/DashboardSummary";
import { getAuthenticatedUser } from "../auth/auth.service";
import { listarEmpreendimentos } from "../empreendimentos/empreendimentos.service";
import { getUsersCount } from "./usuarios.service";

export async function carregarResumoPainel({
    request,
}: LoaderFunctionArgs): Promise<DashboardSummaryData> {
    const usuario = await getAuthenticatedUser({ signal: request.signal });
    const [empreendimentos, usuariosCadastrados] = await Promise.all([
        listarEmpreendimentos({ signal: request.signal }),
        usuario.papel === "ADMIN"
            ? getUsersCount({ signal: request.signal })
            : Promise.resolve<number | null>(null),
    ]);

    return {
        quantidadeDeObras: empreendimentos.length,
        obrasEmAndamento: empreendimentos.filter(
            (empreendimento) => empreendimento.status === "EM_ANDAMENTO",
        ).length,
        obrasConcluidas: empreendimentos.filter(
            (empreendimento) => empreendimento.status === "CONCLUIDO",
        ).length,
        usuariosCadastrados,
    };
}
