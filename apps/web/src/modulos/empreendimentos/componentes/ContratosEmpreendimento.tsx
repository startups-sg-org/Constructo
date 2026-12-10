import { useState } from "react";
import { useLoaderData, useRevalidator } from "react-router-dom";

import EstadoVazio from "../../../componentes/EstadoVazio/EstadoVazio";
import { PROGRESS_UPDATED_EVENT } from "../../../componentes/ProgressOverview/ProgressOverview";
import type { carregarContratosEmpreendimento } from "../../../features/contratos/contratos.loader";
import { formatarMoedaDecimal } from "../../../features/contratos/contratos.service";
import BoletinsMedicaoContrato from "./BoletinsMedicaoContrato";
import ContratoFormModal from "./ContratoFormModal";
import ContratoItensPanel from "./ContratoItensPanel";

export default function ContratosEmpreendimento() {
    const {
        empreendimentoId,
        contratos,
        empresas,
        etapas,
        boletinsPorContrato,
        itensPorContrato,
    } = useLoaderData<typeof carregarContratosEmpreendimento>();
    const revalidator = useRevalidator();
    const [modalNovoContrato, setModalNovoContrato] = useState(false);

    async function recarregarPagina() {
        await revalidator.revalidate();
        window.dispatchEvent(new Event(PROGRESS_UPDATED_EVENT));
    }

    return (
        <section className="grid gap-4" aria-labelledby="contratos-empreendimento-titulo">
            <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border-muted pb-3">
                <div>
                    <h2
                        className="text-[22px] font-semibold leading-7 text-foreground-strong"
                        id="contratos-empreendimento-titulo"
                    >
                        Contratos do empreendimento
                    </h2>
                    <p className="mt-1 text-[13px] leading-5 text-foreground-muted">
                        Relações contratuais, planilha orçamentária EAP, aditivos e boletins de
                        medição.
                    </p>
                </div>
                <button
                    className="ds-focus-ring inline-flex min-h-10 items-center rounded-md bg-action-primary px-4 py-2 text-[13px] font-semibold text-white hover:bg-action-primary-hover"
                    type="button"
                    onClick={() => setModalNovoContrato(true)}
                >
                    + Novo contrato
                </button>
            </header>

            {contratos.length === 0 ? (
                <EstadoVazio
                    titulo="Nenhum contrato vinculado"
                    descricao="Cadastre o primeiro contrato deste empreendimento para iniciar a planilha e as medições."
                />
            ) : (
                <ul className="grid gap-4">
                    {contratos.map((contrato) => (
                        <li className="ds-panel grid gap-4 p-4" key={contrato.id}>
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <h3 className="break-words text-[16px] font-semibold leading-6 text-foreground-strong">
                                        {contrato.objeto}
                                    </h3>
                                    <p className="mt-1 break-words text-[13px] leading-5 text-foreground-muted">
                                        {contrato.descricao}
                                    </p>
                                </div>
                                <span className="ds-status ds-status--neutro capitalize">
                                    {contrato.status}
                                </span>
                            </div>
                            <dl className="grid gap-3 border-t border-border-muted pt-3 sm:grid-cols-4">
                                <ItemContrato
                                    rotulo="Contratante"
                                    valor={contrato.contratante.nome_fantasia}
                                />
                                <ItemContrato
                                    rotulo="Contratada"
                                    valor={contrato.contratado.nome_fantasia}
                                />
                                <ItemContrato
                                    rotulo="BDI padrão"
                                    valor={`${contrato.bdi_padrao ?? "0.00"}%`}
                                />
                                <ItemContrato
                                    rotulo="Valor total"
                                    valor={formatarMoedaDecimal(contrato.valor_total)}
                                />
                            </dl>

                            <ContratoItensPanel
                                key={`itens-${contrato.id}`}
                                contratoId={contrato.id}
                                contratoAtivo={contrato.status === "ativo"}
                                bdiPadrao={contrato.bdi_padrao ?? "0.00"}
                                etapas={etapas}
                                itensIniciais={itensPorContrato[contrato.id] ?? []}
                                onChanged={recarregarPagina}
                            />

                            <BoletinsMedicaoContrato
                                key={`boletins-${contrato.id}`}
                                empreendimentoId={empreendimentoId}
                                contratoId={contrato.id}
                                contratoAtivo={contrato.status === "ativo"}
                                boletinsIniciais={boletinsPorContrato[contrato.id] ?? []}
                                onUpdated={recarregarPagina}
                            />
                        </li>
                    ))}
                </ul>
            )}

            {modalNovoContrato && (
                <ContratoFormModal
                    empreendimentoId={empreendimentoId}
                    empresas={empresas}
                    onClose={() => setModalNovoContrato(false)}
                    onCreated={recarregarPagina}
                />
            )}
        </section>
    );
}

function ItemContrato({ rotulo, valor }: { rotulo: string; valor: string }) {
    return (
        <div className="min-w-0">
            <dt className="font-overline text-overline uppercase text-foreground-muted">{rotulo}</dt>
            <dd className="mt-1 break-words text-[13px] font-medium leading-5 text-foreground-strong">
                {valor}
            </dd>
        </div>
    );
}
