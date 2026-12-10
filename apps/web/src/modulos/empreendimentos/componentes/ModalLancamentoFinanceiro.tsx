import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import {
    Button,
    FeedbackBanner,
    Input,
    Modal,
    Select,
    Textarea,
} from "../../../componentes/ui";
import type { ContratoResumo } from "../../../features/contratos/contratos.service";
import {
    atualizarLancamentoFinanceiro,
    criarLancamentoFinanceiro,
    inferirTipoPorCategoria,
    ROTULOS_CATEGORIA_DRE,
    type CategoriaDre,
    type LancamentoFinanceiro,
} from "../../../features/financeiro/financeiro.service";
import { ApiError } from "../../../services/api";

type ModalLancamentoFinanceiroProps = {
    aberto: boolean;
    empreendimentoId: number;
    contratos: ContratoResumo[];
    lancamentoEmEdicao: LancamentoFinanceiro | null;
    competenciaPadrao?: string | null;
    onFechar: () => void;
    onSalvo: () => Promise<void> | void;
};

const lancamentoFormSchema = z
    .object({
        categoria_dre: z.enum([
            "RECEITA_BRUTA",
            "DEDUCAO_IMPOSTO",
            "CUSTO_DIRETO_MATERIAL",
            "CUSTO_DIRETO_MAO_OBRA",
            "CUSTO_DIRETO_OUTROS",
            "DESPESA_ADMINISTRATIVA",
        ]),
        descricao: z
            .string()
            .trim()
            .min(2, "Informe a descrição do lançamento.")
            .max(255, "Descrição deve ter no máximo 255 caracteres."),
        competencia: z
            .string()
            .trim()
            .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Informe a competência no formato AAAA-MM."),
        valor: z
            .string()
            .trim()
            .regex(/^\d+(?:\.\d{1,2})?$/, "Informe um valor válido com até 2 casas decimais.")
            .refine((v) => Number(v) > 0, "O valor deve ser maior que zero."),
        status: z.enum(["PREVISTO", "PAGO", "CANCELADO"]),
        data_vencimento: z.string(),
        data_pagamento: z.string(),
        contrato_id: z.string(),
        observacao: z.string().max(2000),
    })
    .superRefine((dados, ctx) => {
        if (dados.status === "PAGO" && !dados.data_pagamento.trim()) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["data_pagamento"],
                message: "Informe a data de pagamento/recebimento para status Pago.",
            });
        }
    });

type LancamentoFormValores = z.infer<typeof lancamentoFormSchema>;

function competenciaHoje(): string {
    const agora = new Date();
    const ano = agora.getUTCFullYear();
    const mes = String(agora.getUTCMonth() + 1).padStart(2, "0");
    return `${ano}-${mes}`;
}

function dataHojeIso(): string {
    return new Date().toISOString().slice(0, 10);
}

export default function ModalLancamentoFinanceiro({
    aberto,
    empreendimentoId,
    contratos,
    lancamentoEmEdicao,
    competenciaPadrao,
    onFechar,
    onSalvo,
}: ModalLancamentoFinanceiroProps) {
    const form = useForm<LancamentoFormValores>({
        resolver: zodResolver(lancamentoFormSchema),
        defaultValues: {
            categoria_dre: "RECEITA_BRUTA",
            descricao: "",
            competencia: competenciaPadrao ?? competenciaHoje(),
            valor: "",
            status: "PREVISTO",
            data_vencimento: "",
            data_pagamento: "",
            contrato_id: "",
            observacao: "",
        },
    });

    const statusAtual = useWatch({ control: form.control, name: "status" });
    const categoriaAtual = useWatch({ control: form.control, name: "categoria_dre" });

    useEffect(() => {
        if (!aberto) return;
        if (lancamentoEmEdicao) {
            form.reset({
                categoria_dre: lancamentoEmEdicao.categoria_dre,
                descricao: lancamentoEmEdicao.descricao,
                competencia: lancamentoEmEdicao.competencia,
                valor: lancamentoEmEdicao.valor,
                status: lancamentoEmEdicao.status,
                data_vencimento: lancamentoEmEdicao.data_vencimento ?? "",
                data_pagamento: lancamentoEmEdicao.data_pagamento ?? "",
                contrato_id: lancamentoEmEdicao.contrato_id ?? "",
                observacao: lancamentoEmEdicao.observacao ?? "",
            });
        } else {
            form.reset({
                categoria_dre: "RECEITA_BRUTA",
                descricao: "",
                competencia: competenciaPadrao ?? competenciaHoje(),
                valor: "",
                status: "PREVISTO",
                data_vencimento: "",
                data_pagamento: "",
                contrato_id: "",
                observacao: "",
            });
        }
    }, [aberto, lancamentoEmEdicao, competenciaPadrao, form]);

    async function handleSubmit(valores: LancamentoFormValores) {
        form.clearErrors("root");
        const tipo = inferirTipoPorCategoria(valores.categoria_dre);
        const payload = {
            tipo,
            categoria_dre: valores.categoria_dre,
            descricao: valores.descricao.trim(),
            competencia: valores.competencia,
            valor: valores.valor.trim(),
            status: valores.status,
            data_vencimento: valores.data_vencimento.trim() || null,
            data_pagamento: valores.data_pagamento.trim() || null,
            contrato_id: valores.contrato_id.trim() || null,
            observacao: valores.observacao.trim() || null,
        };

        try {
            if (lancamentoEmEdicao) {
                await atualizarLancamentoFinanceiro(
                    empreendimentoId,
                    lancamentoEmEdicao.id,
                    payload,
                );
            } else {
                await criarLancamentoFinanceiro(empreendimentoId, payload);
            }
            await onSalvo();
            onFechar();
        } catch (err) {
            form.setError("root", {
                message:
                    err instanceof ApiError && err.message
                        ? err.message
                        : "Não foi possível salvar o lançamento financeiro.",
            });
        }
    }

    const ehReceita = inferirTipoPorCategoria(categoriaAtual) === "RECEITA";

    return (
        <Modal
            isOpen={aberto}
            onClose={onFechar}
            title={lancamentoEmEdicao ? "Editar lançamento financeiro" : "Novo lançamento financeiro"}
            subtitle={
                ehReceita
                    ? "Entrada financeira considerada nas receitas do DRE."
                    : "Saída financeira considerada em deduções, custos ou despesas do DRE."
            }
            size="lg"
            footer={
                <div className="flex justify-end gap-2">
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={onFechar}
                        disabled={form.formState.isSubmitting}
                    >
                        Cancelar
                    </Button>
                    <Button
                        type="submit"
                        form="form-lancamento-financeiro"
                        isLoading={form.formState.isSubmitting}
                    >
                        {lancamentoEmEdicao ? "Salvar alterações" : "Cadastrar lançamento"}
                    </Button>
                </div>
            }
        >
            <form
                id="form-lancamento-financeiro"
                className="grid gap-4"
                onSubmit={form.handleSubmit(handleSubmit)}
                noValidate
            >
                {form.formState.errors.root?.message && (
                    <FeedbackBanner variant="error" message={form.formState.errors.root.message} />
                )}

                <Select
                    label="Categoria no DRE"
                    required
                    error={form.formState.errors.categoria_dre?.message}
                    {...form.register("categoria_dre")}
                >
                    {(Object.keys(ROTULOS_CATEGORIA_DRE) as CategoriaDre[]).map((cat) => (
                        <option key={cat} value={cat}>
                            {ROTULOS_CATEGORIA_DRE[cat]}
                        </option>
                    ))}
                </Select>

                <Input
                    label="Descrição"
                    required
                    placeholder="Ex: Parcela de venda unidade 101 / Compra de aço"
                    error={form.formState.errors.descricao?.message}
                    {...form.register("descricao")}
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <Input
                        label="Competência"
                        type="month"
                        required
                        error={form.formState.errors.competencia?.message}
                        {...form.register("competencia")}
                    />
                    <Input
                        label="Valor (R$)"
                        required
                        placeholder="15000.00"
                        inputMode="decimal"
                        error={form.formState.errors.valor?.message}
                        {...form.register("valor")}
                    />
                    <Select
                        label="Status"
                        required
                        error={form.formState.errors.status?.message}
                        {...form.register("status", {
                            onChange: (event) => {
                                if (
                                    event.target.value === "PAGO" &&
                                    !form.getValues("data_pagamento")
                                ) {
                                    form.setValue("data_pagamento", dataHojeIso());
                                }
                            },
                        })}
                    >
                        <option value="PREVISTO">Previsto</option>
                        <option value="PAGO">Pago</option>
                        <option value="CANCELADO">Cancelado</option>
                    </Select>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                        label="Data de vencimento"
                        type="date"
                        error={form.formState.errors.data_vencimento?.message}
                        {...form.register("data_vencimento")}
                    />
                    <Input
                        label="Data de pagamento / recebimento"
                        type="date"
                        required={statusAtual === "PAGO"}
                        hint="Utilizada para apuração no Regime de Caixa."
                        error={form.formState.errors.data_pagamento?.message}
                        {...form.register("data_pagamento")}
                    />
                </div>

                {contratos.length > 0 && (
                    <Select
                        label="Contrato vinculado (opcional)"
                        error={form.formState.errors.contrato_id?.message}
                        {...form.register("contrato_id")}
                    >
                        <option value="">Sem vínculo contratual</option>
                        {contratos.map((contrato) => (
                            <option key={contrato.id} value={contrato.id}>
                                {contrato.objeto} — {contrato.contratado.nome_fantasia}
                            </option>
                        ))}
                    </Select>
                )}

                <Textarea
                    label="Observações (opcional)"
                    rows={2}
                    placeholder="Notas fiscais, centro de custo ou detalhes complementares..."
                    error={form.formState.errors.observacao?.message}
                    {...form.register("observacao")}
                />
            </form>
        </Modal>
    );
}
