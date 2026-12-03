import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import EstadoVazio from "../../../componentes/EstadoVazio/EstadoVazio";
import {
    Button,
    FeedbackBanner,
    Input,
    Modal,
    Select,
    Textarea,
} from "../../../componentes/ui";
import type { EtapaOpcao } from "../../../features/contratos/contratos.loader";
import {
    criarItemContratual,
    formatarMoedaDecimal,
    listarItensContrato,
    registrarAditivoItem,
    type ItemContratualComSaldo,
} from "../../../features/contratos/contratos.service";
import { ApiError } from "../../../services/api";

type ContratoItensPanelProps = {
    contratoId: string;
    contratoAtivo: boolean;
    bdiPadrao: string;
    etapas: EtapaOpcao[];
    itensIniciais: ItemContratualComSaldo[];
    onChanged: () => Promise<void> | void;
};

const novoItemSchema = z.object({
    etapa_id: z.string(),
    descricao: z.string().trim().min(2, "Informe a descrição do serviço."),
    unidade: z.string().trim().min(1, "Informe a unidade (ex: m2, m3, un).").max(16),
    quantidade: z
        .string()
        .trim()
        .regex(/^\d+(?:\.\d{1,4})?$/, "Até 4 casas decimais."),
    preco_unitario_sem_bdi: z
        .string()
        .trim()
        .regex(/^\d+(?:\.\d{1,2})?$/, "Até 2 casas decimais."),
    bdi_percentual: z
        .string()
        .trim()
        .regex(/^\d+(?:\.\d{1,2})?$/, "Até 2 casas decimais."),
});

const aditivoSchema = z.object({
    numero_termo: z.string().trim().min(1, "Informe o termo (ex: TA-01).").max(60),
    delta_quantidade: z
        .string()
        .trim()
        .regex(/^-?\d+(?:\.\d{1,4})?$/, "Informe delta com até 4 casas decimais.")
        .refine((v) => !/^-?0+(?:\.0+)?$/.test(v), "O delta deve ser diferente de zero."),
    justificativa: z.string().trim().min(5, "Mínimo de 5 caracteres."),
});

type NovoItemValores = z.infer<typeof novoItemSchema>;
type AditivoValores = z.infer<typeof aditivoSchema>;

export default function ContratoItensPanel({
    contratoId,
    contratoAtivo,
    bdiPadrao,
    etapas,
    itensIniciais,
    onChanged,
}: ContratoItensPanelProps) {
    const [itensLocais, setItensLocais] = useState<{
        base: ItemContratualComSaldo[];
        itens: ItemContratualComSaldo[];
    } | null>(null);
    const itens = itensLocais?.base === itensIniciais ? itensLocais.itens : itensIniciais;
    const [mostrarNovo, setMostrarNovo] = useState(false);
    const [itemAditivo, setItemAditivo] = useState<ItemContratualComSaldo | null>(null);
    const [erro, setErro] = useState<string | null>(null);

    const mapaEtapas = new Map(etapas.map((e) => [e.id, e.rotulo]));

    const formNovoItem = useForm<NovoItemValores>({
        resolver: zodResolver(novoItemSchema),
        defaultValues: {
            etapa_id: "",
            descricao: "",
            unidade: "m2",
            quantidade: "10.0000",
            preco_unitario_sem_bdi: "100.00",
            bdi_percentual: bdiPadrao || "0.00",
        },
    });

    const formAditivo = useForm<AditivoValores>({
        resolver: zodResolver(aditivoSchema),
        defaultValues: {
            numero_termo: "",
            delta_quantidade: "",
            justificativa: "",
        },
    });

    async function recarregar() {
        const atualizados = await listarItensContrato(contratoId);
        setItensLocais({ base: itensIniciais, itens: atualizados });
        await onChanged();
    }

    async function aoAdicionarItem(valores: NovoItemValores) {
        setErro(null);
        try {
            await criarItemContratual(contratoId, {
                etapa_id: valores.etapa_id ? Number(valores.etapa_id) : null,
                descricao: valores.descricao,
                unidade: valores.unidade,
                quantidade: valores.quantidade,
                preco_unitario_sem_bdi: valores.preco_unitario_sem_bdi,
                bdi_percentual: valores.bdi_percentual,
            });
            formNovoItem.reset({
                etapa_id: "",
                descricao: "",
                unidade: "m2",
                quantidade: "10.0000",
                preco_unitario_sem_bdi: "100.00",
                bdi_percentual: bdiPadrao || "0.00",
            });
            setMostrarNovo(false);
            await recarregar();
        } catch (err) {
            setErro(
                err instanceof ApiError && err.message
                    ? err.message
                    : "Não foi possível adicionar o item contratual.",
            );
        }
    }

    async function aoRegistrarAditivo(valores: AditivoValores) {
        if (!itemAditivo) return;
        setErro(null);
        try {
            await registrarAditivoItem(contratoId, itemAditivo.id, valores);
            formAditivo.reset();
            setItemAditivo(null);
            await recarregar();
        } catch (err) {
            setErro(
                err instanceof ApiError && err.message
                    ? err.message
                    : "Não foi possível registrar o aditivo.",
            );
        }
    }

    return (
        <div className="grid gap-3 border-t border-border-muted pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h4 className="text-[14px] font-semibold text-foreground-strong">
                        Planilha orçamentária ({itens.length}{" "}
                        {itens.length === 1 ? "item" : "itens"})
                    </h4>
                    <p className="text-[12px] text-foreground-muted">
                        Itens vinculados à EAP, preços unitários com BDI e saldo disponível.
                    </p>
                </div>
                {contratoAtivo && (
                    <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setMostrarNovo((atual) => !atual)}
                    >
                        {mostrarNovo ? "Cancelar" : "+ Adicionar item"}
                    </Button>
                )}
            </div>

            {erro && (
                <FeedbackBanner variant="error" message={erro} />
            )}

            {mostrarNovo && (
                <form
                    className="grid gap-3 rounded-md border border-border-control bg-subtle p-3 sm:grid-cols-6"
                    onSubmit={formNovoItem.handleSubmit(aoAdicionarItem)}
                    noValidate
                >
                    <Input
                        label="Descrição do item"
                        required
                        sizeVariant="sm"
                        placeholder="Ex: Concreto fck 30 MPa"
                        error={formNovoItem.formState.errors.descricao?.message}
                        wrapperClassName="sm:col-span-3"
                        {...formNovoItem.register("descricao")}
                    />
                    <Select
                        label="Etapa EAP (opcional)"
                        sizeVariant="sm"
                        wrapperClassName="sm:col-span-3"
                        {...formNovoItem.register("etapa_id")}
                    >
                        <option value="">Sem vínculo de etapa</option>
                        {etapas.map((etapa) => (
                            <option key={etapa.id} value={String(etapa.id)}>
                                {etapa.rotulo}
                            </option>
                        ))}
                    </Select>
                    <Input
                        label="Unidade"
                        required
                        sizeVariant="sm"
                        error={formNovoItem.formState.errors.unidade?.message}
                        {...formNovoItem.register("unidade")}
                    />
                    <Input
                        label="Quantidade"
                        required
                        sizeVariant="sm"
                        className="font-mono"
                        error={formNovoItem.formState.errors.quantidade?.message}
                        wrapperClassName="sm:col-span-2"
                        {...formNovoItem.register("quantidade")}
                    />
                    <Input
                        label="Unit. s/ BDI"
                        required
                        sizeVariant="sm"
                        className="font-mono"
                        error={formNovoItem.formState.errors.preco_unitario_sem_bdi?.message}
                        {...formNovoItem.register("preco_unitario_sem_bdi")}
                    />
                    <Input
                        label="BDI (%)"
                        required
                        sizeVariant="sm"
                        className="font-mono"
                        error={formNovoItem.formState.errors.bdi_percentual?.message}
                        {...formNovoItem.register("bdi_percentual")}
                    />
                    <div className="flex items-end justify-end">
                        <Button
                            variant="primary"
                            size="sm"
                            type="submit"
                            isLoading={formNovoItem.formState.isSubmitting}
                            loadingText="Salvando..."
                        >
                            Salvar item
                        </Button>
                    </div>
                </form>
            )}

            {itens.length === 0 ? (
                <EstadoVazio
                    className="p-5"
                    titulo="Nenhum item cadastrado na planilha deste contrato"
                    descricao="Adicione itens orçamentários para liberar as medições."
                />
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[12px]">
                        <thead>
                            <tr className="border-b border-border-muted bg-surface-muted">
                                <th className="ds-table-heading">Item / Etapa EAP</th>
                                <th className="ds-table-heading">Unid.</th>
                                <th className="ds-table-heading">Contratado</th>
                                <th className="ds-table-heading">Saldo</th>
                                <th className="ds-table-heading">Unit. c/ BDI</th>
                                <th className="ds-table-heading">Total</th>
                                {contratoAtivo && <th className="ds-table-heading">Ações</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {itens.map((item) => (
                                <tr key={item.id} className="border-b border-border-muted">
                                    <td className="px-3 py-2 font-medium text-foreground-strong">
                                        {item.descricao}
                                        {item.etapa_id && mapaEtapas.get(item.etapa_id) && (
                                            <div className="text-[11px] font-normal text-foreground-muted">
                                                EAP: {mapaEtapas.get(item.etapa_id)}
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-3 py-2 text-foreground-muted">
                                        {item.unidade}
                                    </td>
                                    <td className="px-3 py-2 font-code-sm">{item.quantidade}</td>
                                    <td className="px-3 py-2 font-code-sm font-semibold text-foreground-strong">
                                        {item.saldo_disponivel}
                                    </td>
                                    <td className="px-3 py-2 font-code-sm">
                                        {formatarMoedaDecimal(item.valor_unitario)}
                                    </td>
                                    <td className="px-3 py-2 font-code-sm font-semibold text-foreground-strong">
                                        {formatarMoedaDecimal(item.valor_total)}
                                    </td>
                                    {contratoAtivo && (
                                        <td className="px-3 py-2">
                                            <button
                                                className="ds-focus-ring rounded-md border border-border-control bg-surface px-2 py-1 text-[11px] font-medium text-foreground hover:bg-surface-hover"
                                                type="button"
                                                onClick={() => setItemAditivo(item)}
                                            >
                                                Aditivar
                                            </button>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <Modal
                isOpen={Boolean(itemAditivo)}
                onClose={() => setItemAditivo(null)}
                title={itemAditivo ? `Registrar aditivo — ${itemAditivo.descricao}` : "Registrar aditivo"}
                description={
                    itemAditivo
                        ? `Quantidade atual: ${itemAditivo.quantidade} ${itemAditivo.unidade} · Já medido: ${itemAditivo.quantidade_acumulada_anterior}`
                        : undefined
                }
                size="sm"
                isDismissDisabled={formAditivo.formState.isSubmitting}
            >
                <form
                    className="grid gap-3"
                    onSubmit={formAditivo.handleSubmit(aoRegistrarAditivo)}
                    noValidate
                >
                    <Input
                        label="Número do termo"
                        required
                        placeholder="Ex: TA-01"
                        error={formAditivo.formState.errors.numero_termo?.message}
                        {...formAditivo.register("numero_termo")}
                    />
                    <Input
                        label="Delta de quantidade (+ acréscimo / - supressão)"
                        required
                        className="font-mono"
                        placeholder="Ex: 5.0000 ou -2.0000"
                        error={formAditivo.formState.errors.delta_quantidade?.message}
                        {...formAditivo.register("delta_quantidade")}
                    />
                    <Textarea
                        label="Justificativa técnica"
                        required
                        rows={3}
                        error={formAditivo.formState.errors.justificativa?.message}
                        {...formAditivo.register("justificativa")}
                    />
                    <div className="flex justify-end gap-2 border-t border-border-muted pt-3">
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setItemAditivo(null)}
                            disabled={formAditivo.formState.isSubmitting}
                        >
                            Cancelar
                        </Button>
                        <Button
                            variant="primary"
                            size="sm"
                            type="submit"
                            isLoading={formAditivo.formState.isSubmitting}
                            loadingText="Salvando..."
                        >
                            Salvar aditivo
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
