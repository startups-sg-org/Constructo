import { useState, type FormEvent } from "react";
import { Link, useInRouterContext } from "react-router-dom";

import {
    Button,
    ConfirmDialog,
    FeedbackBanner,
    Input,
} from "../../../componentes/ui";
import {
    aprovarBoletimMedicao,
    criarBoletimMedicao,
    enviarBoletimParaAnalise,
    estornarBoletimMedicao,
    faturarBoletimMedicao,
    formatarMoedaDecimal,
    listarBoletinsMedicao,
    type BoletimMedicao,
    type StatusBoletim,
} from "../../../features/contratos/contratos.service";
import { ApiError } from "../../../services/api";
import BoletimItensEditor from "./BoletimItensEditor";

type BoletinsMedicaoContratoProps = {
    empreendimentoId?: number;
    contratoId: string;
    contratoAtivo: boolean;
    boletinsIniciais: BoletimMedicao[];
    onUpdated?: () => Promise<void> | void;
};

const classesStatus: Record<StatusBoletim, string> = {
    RASCUNHO: "ds-status ds-status--neutro",
    EM_ANALISE: "ds-status ds-status--alerta",
    APROVADO: "ds-status ds-status--sucesso",
    FATURADO: "ds-status ds-status--informativo",
    ESTORNADO: "ds-status ds-status--neutro",
};

const rotulosStatus: Record<StatusBoletim, string> = {
    RASCUNHO: "Rascunho",
    EM_ANALISE: "Em análise",
    APROVADO: "Aprovado",
    FATURADO: "Faturado",
    ESTORNADO: "Estornado",
};

function competenciaAtual(): string {
    const agora = new Date();
    const ano = agora.getUTCFullYear();
    const mes = String(agora.getUTCMonth() + 1).padStart(2, "0");
    return `${ano}-${mes}`;
}

export default function BoletinsMedicaoContrato({
    empreendimentoId,
    contratoId,
    contratoAtivo,
    boletinsIniciais,
    onUpdated,
}: BoletinsMedicaoContratoProps) {
    const dentroDeRouter = useInRouterContext();
    const [boletinsLocais, setBoletinsLocais] = useState<{
        base: BoletimMedicao[];
        itens: BoletimMedicao[];
    } | null>(null);
    const boletins =
        boletinsLocais?.base === boletinsIniciais ? boletinsLocais.itens : boletinsIniciais;
    const [competencia, setCompetencia] = useState(competenciaAtual);
    const [percentualRetencao, setPercentualRetencao] = useState("5.00");
    const [percentualReajuste, setPercentualReajuste] = useState("0.00");
    const [boletimEmEdicao, setBoletimEmEdicao] = useState<BoletimMedicao | null>(null);
    const [boletimParaEstorno, setBoletimParaEstorno] = useState<BoletimMedicao | null>(null);
    const [faturandoId, setFaturandoId] = useState<string | null>(null);
    const [numeroNf, setNumeroNf] = useState("");
    const [ocupado, setOcupado] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    const possuiBoletimAberto = boletins.some(
        (bm) => bm.status === "RASCUNHO" || bm.status === "EM_ANALISE",
    );

    async function recarregar() {
        const atualizados = await listarBoletinsMedicao(contratoId);
        setBoletinsLocais({ base: boletinsIniciais, itens: atualizados });
        if (onUpdated) await onUpdated();
    }

    async function executarAcao(acao: () => Promise<unknown>) {
        setErro(null);
        setOcupado(true);
        try {
            await acao();
            await recarregar();
        } catch (err) {
            if (err instanceof ApiError && err.message) {
                setErro(err.message);
            } else {
                setErro("Não foi possível atualizar o boletim de medição.");
            }
        } finally {
            setOcupado(false);
        }
    }

    async function aoCriarBoletim(evento: FormEvent) {
        evento.preventDefault();
        await executarAcao(() =>
            criarBoletimMedicao(contratoId, {
                competencia,
                percentual_retencao: percentualRetencao || "0.00",
                percentual_reajuste: percentualReajuste || "0.00",
            }),
        );
    }

    async function aoFaturar(evento: FormEvent, boletimId: string) {
        evento.preventDefault();
        if (!numeroNf.trim()) return;
        await executarAcao(async () => {
            await faturarBoletimMedicao(contratoId, boletimId, numeroNf.trim());
            setFaturandoId(null);
            setNumeroNf("");
        });
    }

    return (
        <div className="grid gap-3 border-t border-border-muted pt-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h4 className="text-[14px] font-semibold text-foreground-strong">
                        Boletins de Medição
                    </h4>
                    <p className="text-[12px] text-foreground-muted">
                        Controle sequencial com retenção, glosa, reajuste, faturamento e snapshot.
                    </p>
                </div>
                {contratoAtivo && (
                    <form className="flex flex-wrap items-end gap-2" onSubmit={aoCriarBoletim}>
                        <Input
                            label="Competência"
                            sizeVariant="sm"
                            className="w-32"
                            type="month"
                            value={competencia}
                            onChange={(e) => setCompetencia(e.target.value)}
                            required
                        />
                        <Input
                            label="Retenção (%)"
                            sizeVariant="sm"
                            className="w-24"
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
                            value={percentualRetencao}
                            onChange={(e) => setPercentualRetencao(e.target.value)}
                        />
                        <Input
                            label="Reajuste (%)"
                            sizeVariant="sm"
                            className="w-24"
                            type="number"
                            step="0.01"
                            min="0"
                            max="500"
                            value={percentualReajuste}
                            onChange={(e) => setPercentualReajuste(e.target.value)}
                        />
                        <Button
                            variant="primary"
                            size="sm"
                            type="submit"
                            isLoading={ocupado}
                            disabled={possuiBoletimAberto}
                            title={
                                possuiBoletimAberto
                                    ? "Aprove o boletim em aberto antes de criar outro."
                                    : undefined
                            }
                        >
                            + Novo BM
                        </Button>
                    </form>
                )}
            </div>

            {erro && (
                <FeedbackBanner variant="error" message={erro} />
            )}

            {boletins.length === 0 ? (
                <p className="rounded-md bg-surface-muted px-3 py-3 text-[12px] text-foreground-muted">
                    Nenhum boletim de medição emitido para este contrato.
                </p>
            ) : (
                <ul className="grid gap-2">
                    {boletins.map((bm) => (
                        <li
                            key={bm.id}
                            className="grid gap-2 rounded-md border border-border-control bg-surface-muted px-3 py-2.5"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <strong className="text-[13px] text-foreground-strong">
                                            BM #{bm.numero_sequencial} ({bm.competencia})
                                        </strong>
                                        <span className={classesStatus[bm.status]}>
                                            {rotulosStatus[bm.status]}
                                        </span>
                                        {bm.numero_nota_fiscal && (
                                            <span className="font-code-sm text-[11px] text-foreground-muted">
                                                NF: {bm.numero_nota_fiscal}
                                            </span>
                                        )}
                                    </div>
                                    <p className="mt-1 text-[12px] text-foreground-muted">
                                        Bruto: {formatarMoedaDecimal(bm.valor_bruto)} · Glosa:{" "}
                                        {formatarMoedaDecimal(bm.valor_glosa)} · Reajuste (
                                        {bm.percentual_reajuste ?? "0.00"}%):{" "}
                                        {formatarMoedaDecimal(bm.valor_reajuste ?? "0.00")} ·
                                        Retenção ({bm.percentual_retencao}%):{" "}
                                        {formatarMoedaDecimal(bm.valor_retencao)} ·{" "}
                                        <strong className="text-foreground-strong">
                                            Líquido: {formatarMoedaDecimal(bm.valor_liquido)}
                                        </strong>
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    {dentroDeRouter && empreendimentoId ? (
                                        <Link
                                            to={`/admin/empreendimentos/${empreendimentoId}/contratos/${contratoId}/medicoes/${bm.id}`}
                                            className="ds-focus-ring rounded-md border border-[var(--lp-gold-border)] bg-[var(--lp-gold-soft)] px-2.5 py-1 text-[12px] font-semibold text-[var(--lp-gold-text)] no-underline hover:opacity-90"
                                        >
                                            Dossiê completo
                                        </Link>
                                    ) : null}
                                    <button
                                        className="ds-focus-ring rounded-md border border-border-control bg-surface px-2.5 py-1 text-[12px] font-medium text-foreground hover:bg-surface-hover"
                                        type="button"
                                        disabled={ocupado}
                                        onClick={() => setBoletimEmEdicao(bm)}
                                    >
                                        {bm.status === "RASCUNHO" ? "Lançar itens" : "Ver itens"}
                                    </button>
                                    {bm.status === "RASCUNHO" && bm.itens.length > 0 && (
                                        <button
                                            className="ds-focus-ring rounded-md border border-border-control bg-surface px-2.5 py-1 text-[12px] font-medium text-foreground hover:bg-surface-hover"
                                            type="button"
                                            disabled={ocupado}
                                            onClick={() =>
                                                executarAcao(() =>
                                                    enviarBoletimParaAnalise(contratoId, bm.id),
                                                )
                                            }
                                        >
                                            Enviar p/ análise
                                        </button>
                                    )}
                                    {bm.status === "EM_ANALISE" && (
                                        <button
                                            className="ds-focus-ring rounded-md bg-action-primary px-2.5 py-1 text-[12px] font-semibold text-white hover:bg-action-primary-hover"
                                            type="button"
                                            disabled={ocupado}
                                            onClick={() =>
                                                executarAcao(() =>
                                                    aprovarBoletimMedicao(contratoId, bm.id),
                                                )
                                            }
                                        >
                                            Aprovar BM
                                        </button>
                                    )}
                                    {bm.status === "APROVADO" && (
                                        <button
                                            className="ds-focus-ring rounded-md bg-action-primary px-2.5 py-1 text-[12px] font-semibold text-white hover:bg-action-primary-hover"
                                            type="button"
                                            disabled={ocupado}
                                            onClick={() => {
                                                setFaturandoId(bm.id);
                                                setNumeroNf("");
                                            }}
                                        >
                                            Faturar BM
                                        </button>
                                    )}
                                    {(bm.status === "APROVADO" || bm.status === "FATURADO") && (
                                        <Button
                                            variant="danger"
                                            size="sm"
                                            disabled={ocupado || possuiBoletimAberto}
                                            onClick={() => setBoletimParaEstorno(bm)}
                                        >
                                            Estornar
                                        </Button>
                                    )}
                                </div>
                            </div>

                            {faturandoId === bm.id && (
                                <form
                                    className="flex flex-wrap items-end gap-2 border-t border-border-muted pt-2"
                                    onSubmit={(e) => aoFaturar(e, bm.id)}
                                >
                                    <Input
                                        label="Número da Nota Fiscal"
                                        sizeVariant="sm"
                                        className="w-48"
                                        type="text"
                                        placeholder="Ex: NF-2026-001"
                                        value={numeroNf}
                                        onChange={(e) => setNumeroNf(e.target.value)}
                                        required
                                    />
                                    <Button
                                        variant="primary"
                                        size="sm"
                                        type="submit"
                                        isLoading={ocupado}
                                    >
                                        Confirmar faturamento
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => setFaturandoId(null)}
                                    >
                                        Cancelar
                                    </Button>
                                </form>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            <ConfirmDialog
                isOpen={Boolean(boletimParaEstorno)}
                onClose={() => setBoletimParaEstorno(null)}
                onConfirm={async () => {
                    if (!boletimParaEstorno) return;
                    const id = boletimParaEstorno.id;
                    await executarAcao(async () => {
                        await estornarBoletimMedicao(contratoId, id);
                        setBoletimParaEstorno(null);
                    });
                }}
                title={
                    boletimParaEstorno
                        ? `Estornar BM #${boletimParaEstorno.numero_sequencial}`
                        : "Estornar boletim de medição"
                }
                description={
                    boletimParaEstorno ? (
                        <>
                            Tem certeza que deseja estornar o{" "}
                            <strong>
                                BM #{boletimParaEstorno.numero_sequencial} (
                                {boletimParaEstorno.competencia})
                            </strong>
                            ? Esta operação gera lançamento contábil reverso e libera o saldo dos itens.
                        </>
                    ) : null
                }
                confirmLabel="Confirmar estorno"
                variant="danger"
                isLoading={ocupado}
            />

            {boletimEmEdicao && (
                <BoletimItensEditor
                    contratoId={contratoId}
                    boletim={boletimEmEdicao}
                    onClose={() => setBoletimEmEdicao(null)}
                    onSaved={recarregar}
                />
            )}
        </div>
    );
}
