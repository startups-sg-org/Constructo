import { zodResolver } from "@hookform/resolvers/zod";
import {
    empreendimentoSchema,
    type EmpreendimentoFormData,
} from "@constructo/shared";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Form, Link, useActionData, useLoaderData, useNavigation, useSubmit } from "react-router-dom";

import CabecalhoSecao from "../../../componentes/CabecalhoSecao/CabecalhoSecao";
import ConfiguracaoVitrineEmpreendimento from "./ConfiguracaoVitrineEmpreendimento";
import {
    Button,
    FeedbackBanner,
    Input,
    Select,
    Textarea,
} from "../../../componentes/ui";
import type { EmpreendimentoActionData } from "../../../features/empreendimentos/empreendimentos.action";
import { carregarEmpreendimento } from "../../../features/empreendimentos/empreendimentos.loader";

export default function FormularioEdicaoEmpreendimento() {
    const empreendimento = useLoaderData<typeof carregarEmpreendimento>();
    const actionData = useActionData<EmpreendimentoActionData>();
    const navigation = useNavigation();
    const submit = useSubmit();
    const {
        register,
        handleSubmit,
        reset,
        setError,
        formState: { dirtyFields, errors, isSubmitting },
    } = useForm<EmpreendimentoFormData>({
        resolver: zodResolver(empreendimentoSchema),
        defaultValues: {
            nome: empreendimento.nome,
            descricao: empreendimento.descricao ?? "",
            endereco: empreendimento.endereco ?? "",
            status: empreendimento.status,
        },
    });

    const enviando = isSubmitting || (navigation.state !== "idle" && navigation.formData != null);

    useEffect(() => {
        if (actionData?.ok) {
            reset({
                nome: actionData.empreendimento.nome,
                descricao: actionData.empreendimento.descricao ?? "",
                endereco: actionData.empreendimento.endereco ?? "",
                status: actionData.empreendimento.status,
            });
            return;
        }

        if (!actionData?.campos) return;
        for (const [campo, mensagem] of Object.entries(actionData.campos)) {
            setError(campo as keyof EmpreendimentoFormData, { type: "server", message: mensagem });
        }
    }, [actionData, reset, setError]);

    return (
        <div className="grid gap-6">
        <section className="ds-panel grid gap-5 p-6" aria-labelledby="editar-empreendimento-titulo">
            <CabecalhoSecao
                etiqueta="Dados atuais"
                titulo="Editar empreendimento"
                tituloId="editar-empreendimento-titulo"
                descricao="Altere somente as informações gerais da obra."
                comDivisor
            />

            <Form
                method="patch"
                className="grid gap-4 md:grid-cols-3"
                noValidate
                aria-busy={enviando}
                onSubmit={handleSubmit((dados) => {
                    const formulario = new FormData();
                    for (const campo of Object.keys(dirtyFields) as (keyof EmpreendimentoFormData)[]) {
                        const valor = dados[campo];
                        if (valor !== undefined) formulario.set(campo, valor);
                    }
                    submit(formulario, { method: "patch" });
                })}
            >
                <Input
                    id="editar-obra-nome"
                    label="Nome"
                    required
                    disabled={enviando}
                    error={errors.nome?.message}
                    wrapperClassName="md:col-span-2"
                    {...register("nome")}
                />

                <Select
                    id="editar-obra-status"
                    label="Status"
                    required
                    disabled={enviando}
                    {...register("status")}
                >
                    <option value="PLANEJADO">Planejado</option>
                    <option value="EM_ANDAMENTO">Em andamento</option>
                    <option value="CONCLUIDO">Concluído</option>
                    <option value="INATIVO">Inativo</option>
                </Select>

                <Input
                    id="editar-obra-endereco"
                    label="Endereço"
                    disabled={enviando}
                    error={errors.endereco?.message}
                    wrapperClassName="md:col-span-3"
                    {...register("endereco")}
                />

                <Textarea
                    id="editar-obra-descricao"
                    label="Descrição"
                    rows={4}
                    disabled={enviando}
                    error={errors.descricao?.message}
                    wrapperClassName="md:col-span-3"
                    {...register("descricao")}
                />

                {actionData?.ok && (
                    <FeedbackBanner
                        variant="success"
                        className="md:col-span-3"
                        message={`Empreendimento “${actionData.empreendimento.nome}” atualizado com sucesso.`}
                    />
                )}
                {actionData?.erro && (
                    <FeedbackBanner
                        variant="error"
                        className="md:col-span-3"
                        message={actionData.erro}
                    />
                )}

                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border-muted pt-4 md:col-span-3">
                    <Link
                        className="ds-focus-ring-offset inline-flex min-h-10 items-center justify-center rounded-md border border-border-control bg-card px-4 py-2 text-[14px] font-medium text-foreground-strong no-underline transition-colors hover:bg-surface-hover"
                        to="/admin/obras"
                    >
                        Cancelar
                    </Link>
                    <Button
                        type="submit"
                        variant="primary"
                        isLoading={enviando}
                        loadingText="Salvando..."
                    >
                        Salvar alterações
                    </Button>
                </div>
            </Form>
        </section>
        <ConfiguracaoVitrineEmpreendimento empreendimentoId={empreendimento.id} />
        </div>
    );
}
