import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import EstadoVazio from "../../../componentes/EstadoVazio/EstadoVazio";
import {
    Button,
    FeedbackBanner,
    Input,
    Modal,
    SkeletonTable,
} from "../../../componentes/ui";
import {
    calcularPreviewItemMedicao,
    compararDecimal4,
    decimalParaEscala,
    formatarMoedaDecimal,
    listarItensContrato,
    registrarItensBoletim,
    type BoletimMedicao,
    type ItemContratualComSaldo,
} from "../../../features/contratos/contratos.service";
import { ApiError } from "../../../services/api";

type BoletimItensEditorProps = {
    contratoId: string;
    boletim: BoletimMedicao;
    itensIniciais?: ItemContratualComSaldo[];
    onClose: () => void;
    onSaved: () => Promise<void> | void;
};

const linhaSchema = z
    .object({
        item_contratual_id: z.string().uuid(),
        descricao: z.string(),
        unidade: z.string(),
        quantidade_contratada: z.string(),
        acumulado_anterior: z.string(),
        saldo_disponivel: z.string(),
        valor_unitario: z.string(),
        quantidade_medida: z.string().trim(),
        valor_glosa_item: z.string().trim(),
    })
    .superRefine((linha, ctx) => {
        if (!linha.quantidade_medida) return;

        if (!/^\d+(?:\.\d{1,4})?$/.test(linha.quantidade_medida)) {
            ctx.addIssue({
                code: "custom",
                path: ["quantidade_medida"],
                message: "Informe até 4 casas decimais.",
            });
            return;
        }
        if (decimalParaEscala(linha.quantidade_medida, 4) <= 0n) {
            ctx.addIssue({
                code: "custom",
                path: ["quantidade_medida"],
                message: "Quantidade deve ser maior que zero.",
            });
            return;
        }
        if (compararDecimal4(linha.quantidade_medida, linha.saldo_disponivel) > 0) {
            ctx.addIssue({
                code: "custom",
                path: ["quantidade_medida"],
                message: `Excede o saldo disponível (${linha.saldo_disponivel}).`,
            });
            return;
        }

        const glosa = linha.valor_glosa_item || "0.00";
        if (!/^\d+(?:\.\d{1,2})?$/.test(glosa)) {
            ctx.addIssue({
                code: "custom",
                path: ["valor_glosa_item"],
                message: "Glosa com até 2 casas decimais.",
            });
            return;
        }

        const preview = calcularPreviewItemMedicao(linha.quantidade_medida, linha.valor_unitario);
        if (decimalParaEscala(glosa, 2) > decimalParaEscala(preview, 2)) {
            ctx.addIssue({
                code: "custom",
                path: ["valor_glosa_item"],
                message: "Glosa não pode superar o valor bruto do item.",
            });
        }
    });

const formularioSchema = z.object({
    linhas: z.array(linhaSchema),
});

type FormularioValores = z.infer<typeof formularioSchema>;

export default function BoletimItensEditor({
    contratoId,
    boletim,
    itensIniciais,
    onClose,
    onSaved,
}: BoletimItensEditorProps) {
    const somenteLeitura = boletim.status !== "RASCUNHO";
    const [carregando, setCarregando] = useState(!itensIniciais);
    const [erroGeral, setErroGeral] = useState<string | null>(null);

    const {
        control,
        register,
        handleSubmit,
        reset,
        formState: { errors, isSubmitting },
    } = useForm<FormularioValores>({
        resolver: zodResolver(formularioSchema),
        defaultValues: { linhas: [] },
    });

    const { fields } = useFieldArray({ control, name: "linhas" });
    const linhasObservadas = useWatch({ control, name: "linhas" });

    useEffect(() => {
        const controller = new AbortController();

        function preencher(itensContrato: ItemContratualComSaldo[]) {
            const mapaExistente = new Map(
                boletim.itens.map((item) => [item.item_contratual_id, item]),
            );
            reset({
                linhas: itensContrato.map((item) => {
                    const existente = mapaExistente.get(item.id);
                    return {
                        item_contratual_id: item.id,
                        descricao: item.descricao,
                        unidade: item.unidade,
                        quantidade_contratada: item.quantidade,
                        acumulado_anterior: item.quantidade_acumulada_anterior,
                        saldo_disponivel: item.saldo_disponivel,
                        valor_unitario: existente?.valor_unitario_snapshot ?? item.valor_unitario,
                        quantidade_medida: existente?.quantidade_medida ?? "",
                        valor_glosa_item: existente?.valor_glosa_item ?? "0.00",
                    };
                }),
            });
        }

        if (itensIniciais) {
            preencher(itensIniciais);
            return () => controller.abort();
        }

        listarItensContrato(contratoId, { signal: controller.signal })
            .then((itensContrato) => {
                if (controller.signal.aborted) return;
                preencher(itensContrato);
                setCarregando(false);
            })
            .catch(() => {
                if (controller.signal.aborted) return;
                setErroGeral("Não foi possível carregar os itens do contrato.");
                setCarregando(false);
            });

        return () => controller.abort();
    }, [boletim, contratoId, itensIniciais, reset]);

    async function aoSalvar(valores: FormularioValores) {
        setErroGeral(null);
        const itensMedidos = valores.linhas
            .filter((linha) => linha.quantidade_medida.trim() !== "")
            .map((linha) => ({
                item_contratual_id: linha.item_contratual_id,
                quantidade_medida: linha.quantidade_medida.trim(),
                valor_glosa_item: linha.valor_glosa_item.trim() || "0.00",
            }));

        if (itensMedidos.length === 0) {
            setErroGeral("Informe a quantidade medida de ao menos um item.");
            return;
        }

        try {
            await registrarItensBoletim(contratoId, boletim.id, itensMedidos);
            await onSaved();
            onClose();
        } catch (err) {
            setErroGeral(
                err instanceof ApiError && err.message
                    ? err.message
                    : "Não foi possível salvar os itens do boletim.",
            );
        }
    }

    return (
        <Modal
            isOpen
            onClose={onClose}
            size="xl"
            isDismissDisabled={isSubmitting}
            title={`BM #${boletim.numero_sequencial} (${boletim.competencia}) — ${
                somenteLeitura ? "Visualização" : "Lançamento de Quantitativos"
            }`}
            description={
                somenteLeitura
                    ? "Boletim fechado para edição. Apenas rascunhos podem ter quantitativos alterados."
                    : "Informe as quantidades medidas respeitando o saldo contratual disponível."
            }
        >
            <div className="grid gap-4">
                {erroGeral && (
                    <FeedbackBanner variant="error" message={erroGeral} />
                )}

                {carregando ? (
                    <SkeletonTable rows={4} cols={7} label="Carregando planilha contratual..." />
                ) : fields.length === 0 ? (
                    <EstadoVazio
                        titulo="Nenhum item contratual na planilha"
                        descricao="Adicione itens ao contrato antes de lançar quantitativos neste boletim."
                    />
                ) : (
                    <form className="grid gap-4" onSubmit={handleSubmit(aoSalvar)}>
                        <div className="overflow-x-auto rounded-lg border border-border-muted">
                            <table className="w-full border-collapse text-left text-[12px]">
                                <thead>
                                    <tr className="border-b border-border-muted bg-subtle">
                                        <th className="ds-table-heading">Item</th>
                                        <th className="ds-table-heading">Unid.</th>
                                        <th className="ds-table-heading">Contratado</th>
                                        <th className="ds-table-heading">Acum. Ant.</th>
                                        <th className="ds-table-heading">Saldo</th>
                                        <th className="ds-table-heading">Qtd. Medida</th>
                                        <th className="ds-table-heading">Glosa (R$)</th>
                                        <th className="ds-table-heading">Preview Bruto</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {fields.map((field, index) => {
                                        const atual = (linhasObservadas ?? [])[index] ?? field;
                                        const preview = atual.quantidade_medida
                                            ? calcularPreviewItemMedicao(
                                                  atual.quantidade_medida,
                                                  atual.valor_unitario,
                                              )
                                            : "0.00";
                                        const erroQtd =
                                            errors.linhas?.[index]?.quantidade_medida?.message;
                                        const erroGlosa =
                                            errors.linhas?.[index]?.valor_glosa_item?.message;

                                        return (
                                            <tr
                                                key={field.id}
                                                className="border-b border-border-muted align-top"
                                            >
                                                <td className="px-3 py-2.5 font-medium text-foreground-strong">
                                                    {field.descricao}
                                                    <div className="text-[11px] font-normal text-foreground-muted">
                                                        Unit. c/ BDI:{" "}
                                                        {formatarMoedaDecimal(field.valor_unitario)}
                                                    </div>
                                                </td>
                                                <td className="px-3 py-2.5 text-foreground-muted">
                                                    {field.unidade}
                                                </td>
                                                <td className="px-3 py-2.5 font-mono">
                                                    {field.quantidade_contratada}
                                                </td>
                                                <td className="px-3 py-2.5 font-mono">
                                                    {field.acumulado_anterior}
                                                </td>
                                                <td className="px-3 py-2.5 font-mono font-semibold text-foreground-strong">
                                                    {field.saldo_disponivel}
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    <Input
                                                        aria-label={`Quantidade medida de ${field.descricao}`}
                                                        sizeVariant="sm"
                                                        className="w-28 font-mono"
                                                        type="text"
                                                        inputMode="decimal"
                                                        placeholder="0.0000"
                                                        disabled={somenteLeitura}
                                                        error={erroQtd}
                                                        {...register(
                                                            `linhas.${index}.quantidade_medida`,
                                                        )}
                                                    />
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    <Input
                                                        aria-label={`Glosa de ${field.descricao}`}
                                                        sizeVariant="sm"
                                                        className="w-24 font-mono"
                                                        type="text"
                                                        inputMode="decimal"
                                                        placeholder="0.00"
                                                        disabled={somenteLeitura}
                                                        error={erroGlosa}
                                                        {...register(
                                                            `linhas.${index}.valor_glosa_item`,
                                                        )}
                                                    />
                                                </td>
                                                <td className="px-3 py-2.5 font-mono font-semibold text-foreground-strong">
                                                    {formatarMoedaDecimal(preview)}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        <footer className="flex justify-end gap-2 border-t border-border-muted pt-3">
                            <Button
                                variant="secondary"
                                onClick={onClose}
                                disabled={isSubmitting}
                            >
                                Fechar
                            </Button>
                            {!somenteLeitura && (
                                <Button
                                    variant="primary"
                                    type="submit"
                                    isLoading={isSubmitting}
                                    loadingText="Salvando..."
                                >
                                    Salvar quantitativos
                                </Button>
                            )}
                        </footer>
                    </form>
                )}
            </div>
        </Modal>
    );
}
