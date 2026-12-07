import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import {
    Button,
    FeedbackBanner,
    Input,
    Modal,
    Select,
    Textarea,
} from "../../../componentes/ui";
import {
    criarContrato,
    type EmpresaResumo,
} from "../../../features/contratos/contratos.service";
import { ApiError } from "../../../services/api";

type ContratoFormModalProps = {
    empreendimentoId: number;
    empresas: EmpresaResumo[];
    onClose: () => void;
    onCreated: () => Promise<void> | void;
};

const contratoFormSchema = z
    .object({
        contratante_id: z.string().uuid("Selecione a empresa contratante."),
        contratado_id: z.string().uuid("Selecione a empresa contratada."),
        objeto: z.string().trim().min(2, "Informe o objeto do contrato."),
        descricao: z.string().trim().min(2, "Informe a descrição do contrato."),
        valor_total: z
            .string()
            .trim()
            .regex(/^\d+(?:\.\d{1,2})?$/, "Valor com até 2 casas decimais."),
        bdi_padrao: z
            .string()
            .trim()
            .regex(/^\d+(?:\.\d{1,2})?$/, "BDI com até 2 casas decimais."),
        data_inicio: z.string().optional(),
        data_fim: z.string().optional(),
    })
    .superRefine((dados, ctx) => {
        if (dados.contratante_id === dados.contratado_id) {
            ctx.addIssue({
                code: "custom",
                path: ["contratado_id"],
                message: "Contratante e contratada devem ser empresas distintas.",
            });
        }
        if (dados.data_inicio && dados.data_fim && dados.data_fim < dados.data_inicio) {
            ctx.addIssue({
                code: "custom",
                path: ["data_fim"],
                message: "Data final deve ser igual ou posterior à data inicial.",
            });
        }
    });

type ContratoFormValores = z.infer<typeof contratoFormSchema>;

export default function ContratoFormModal({
    empreendimentoId,
    empresas,
    onClose,
    onCreated,
}: ContratoFormModalProps) {
    const [erroGeral, setErroGeral] = useState<string | null>(null);
    const contratantes = empresas.filter((e) => e.ativo && e.type === "contratante");
    const contratadas = empresas.filter((e) => e.ativo && e.type === "contratada");

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<ContratoFormValores>({
        resolver: zodResolver(contratoFormSchema),
        defaultValues: {
            contratante_id: contratantes[0]?.id ?? "",
            contratado_id: contratadas[0]?.id ?? "",
            objeto: "",
            descricao: "",
            valor_total: "1000.00",
            bdi_padrao: "20.00",
            data_inicio: "",
            data_fim: "",
        },
    });

    async function aoEnviar(valores: ContratoFormValores) {
        setErroGeral(null);
        try {
            await criarContrato({
                empreendimento_id: empreendimentoId,
                contratante_id: valores.contratante_id,
                contratado_id: valores.contratado_id,
                objeto: valores.objeto,
                descricao: valores.descricao,
                valor_total: valores.valor_total,
                bdi_padrao: valores.bdi_padrao,
                data_inicio: valores.data_inicio
                    ? `${valores.data_inicio}T00:00:00Z`
                    : undefined,
                data_fim: valores.data_fim ? `${valores.data_fim}T23:59:59Z` : undefined,
            });
            await onCreated();
            onClose();
        } catch (err) {
            setErroGeral(
                err instanceof ApiError && err.message
                    ? err.message
                    : "Não foi possível cadastrar o contrato.",
            );
        }
    }

    return (
        <Modal
            isOpen
            onClose={onClose}
            title="Novo contrato do empreendimento"
            description="Cadastre o contrato vinculando contratante, contratada e BDI padrão."
            size="lg"
            isDismissDisabled={isSubmitting}
        >
            <div className="grid gap-4">
                {erroGeral && (
                    <FeedbackBanner variant="error" message={erroGeral} />
                )}

                <form className="grid gap-3 sm:grid-cols-2" onSubmit={handleSubmit(aoEnviar)} noValidate>
                    <Select
                        label="Contratante"
                        required
                        error={errors.contratante_id?.message}
                        disabled={isSubmitting}
                        {...register("contratante_id")}
                    >
                        <option value="">Selecione...</option>
                        {contratantes.map((emp) => (
                            <option key={emp.id} value={emp.id}>
                                {emp.nome_fantasia}
                            </option>
                        ))}
                    </Select>

                    <Select
                        label="Contratada"
                        required
                        error={errors.contratado_id?.message}
                        disabled={isSubmitting}
                        {...register("contratado_id")}
                    >
                        <option value="">Selecione...</option>
                        {contratadas.map((emp) => (
                            <option key={emp.id} value={emp.id}>
                                {emp.nome_fantasia}
                            </option>
                        ))}
                    </Select>

                    <Input
                        label="Objeto do contrato"
                        required
                        type="text"
                        placeholder="Ex: Empreitada Global — Torre A"
                        error={errors.objeto?.message}
                        disabled={isSubmitting}
                        wrapperClassName="sm:col-span-2"
                        {...register("objeto")}
                    />

                    <Textarea
                        label="Descrição técnica"
                        required
                        rows={3}
                        placeholder="Escopo resumido dos serviços contratados"
                        error={errors.descricao?.message}
                        disabled={isSubmitting}
                        wrapperClassName="sm:col-span-2"
                        {...register("descricao")}
                    />

                    <Input
                        label="Valor inicial estimado (R$)"
                        required
                        type="text"
                        inputMode="decimal"
                        className="font-mono"
                        error={errors.valor_total?.message}
                        disabled={isSubmitting}
                        {...register("valor_total")}
                    />

                    <Input
                        label="BDI padrão (%)"
                        required
                        type="text"
                        inputMode="decimal"
                        className="font-mono"
                        error={errors.bdi_padrao?.message}
                        disabled={isSubmitting}
                        {...register("bdi_padrao")}
                    />

                    <Input
                        label="Data de início"
                        type="date"
                        disabled={isSubmitting}
                        {...register("data_inicio")}
                    />

                    <Input
                        label="Data prevista de término"
                        type="date"
                        error={errors.data_fim?.message}
                        disabled={isSubmitting}
                        {...register("data_fim")}
                    />

                    <footer className="flex justify-end gap-2 border-t border-border-muted pt-3 sm:col-span-2">
                        <Button
                            variant="secondary"
                            disabled={isSubmitting}
                            onClick={onClose}
                        >
                            Cancelar
                        </Button>
                        <Button
                            variant="primary"
                            type="submit"
                            isLoading={isSubmitting}
                            loadingText="Salvando..."
                        >
                            Criar contrato
                        </Button>
                    </footer>
                </form>
            </div>
        </Modal>
    );
}
