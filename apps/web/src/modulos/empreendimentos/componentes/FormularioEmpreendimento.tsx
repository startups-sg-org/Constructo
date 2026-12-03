import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
    Form,
    Link,
    useActionData,
    useNavigation,
    useRouteLoaderData,
    useSubmit,
} from "react-router-dom";
import {
    empreendimentoSchema,
    type EmpreendimentoFormData,
} from "@constructo/shared";

import {
    Button,
    FeedbackBanner,
    Input,
    Select,
    Textarea,
} from "../../../componentes/ui";
import { exigirAcessoAoPainel } from "../../../features/auth/auth.loader";
import type { EmpreendimentoActionData } from "../../../features/empreendimentos/empreendimentos.action";

const valoresIniciais: EmpreendimentoFormData = {
    nome: "",
    descricao: "",
    endereco: "",
    status: "PLANEJADO",
};

export default function FormularioEmpreendimento() {
    const usuario = useRouteLoaderData<typeof exigirAcessoAoPainel>("admin-autenticado");
    const actionData = useActionData<EmpreendimentoActionData>();
    const navigation = useNavigation();
    const submit = useSubmit();
    const {
        register,
        handleSubmit,
        reset,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<EmpreendimentoFormData>({
        resolver: zodResolver(empreendimentoSchema),
        defaultValues: valoresIniciais,
    });

    const enviando = isSubmitting || (navigation.state !== "idle" && navigation.formData != null);

    useEffect(() => {
        if (actionData?.ok) {
            reset(valoresIniciais);
            return;
        }

        if (!actionData?.campos) return;
        for (const [campo, mensagem] of Object.entries(actionData.campos)) {
            setError(campo as keyof EmpreendimentoFormData, {
                type: "server",
                message: mensagem,
            });
        }
    }, [actionData, reset, setError]);

    if (usuario?.papel !== "ADMIN" && usuario?.papel !== "GESTOR") return null;

    return (
        <section className="mx-auto grid w-full max-w-[1120px] gap-6 text-foreground" aria-labelledby="novo-empreendimento-titulo">
            <nav className="flex flex-wrap items-center gap-2 font-code-sm text-[13px] leading-5" aria-label="breadcrumb">
                <span className="text-foreground-muted">constructo /</span>
                <Link className="ds-accent-link ds-focus-ring-offset" to="/admin/obras">empreendimentos</Link>
                <span className="text-foreground-muted" aria-hidden="true">/</span>
                <span className="text-foreground">novo</span>
                <span className="rounded-sm border border-border-control bg-subtle px-2 py-0.5 text-foreground-muted">cadastro</span>
            </nav>

            <header className="grid gap-2 border-b border-border-muted pb-6">
                <h1 className="font-headline-xl text-[36px] font-semibold leading-[44px] tracking-[-0.02em] text-foreground-strong max-md:text-[28px] max-md:leading-9" id="novo-empreendimento-titulo">
                    Criar empreendimento
                </h1>
                <p className="max-w-3xl text-[16px] leading-6 text-foreground-muted">
                    Cadastre os dados que identificam a obra. A estrutura física e a taxonomia poderão ser configuradas após a criação.
                </p>
            </header>

            <Form
                method="post"
                className="ds-panel overflow-hidden"
                noValidate
                aria-label="Cadastrar empreendimento"
                aria-busy={enviando}
                onSubmit={handleSubmit((dados) => {
                    const formulario = new FormData();
                    for (const [campo, valor] of Object.entries(dados)) {
                        if (valor !== undefined) formulario.set(campo, valor);
                    }
                    submit(formulario, { method: "post" });
                })}
            >
                <div className="flex items-center justify-between gap-4 border-b border-border-muted bg-subtle px-6 py-4">
                    <h2 className="text-[13px] font-medium uppercase leading-5 tracking-[0.08em] text-foreground-muted">
                        Dados do empreendimento
                    </h2>
                    <span className="rounded-sm border border-border-control bg-card px-2 py-1 font-code-sm text-[13px] leading-5 text-foreground-muted">
                        NOVO
                    </span>
                </div>

                <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-3">
                    <Input
                        id="nome"
                        label="Nome"
                        required
                        type="text"
                        autoComplete="organization"
                        placeholder="Ex.: Residencial Parque das Águas"
                        hint="Nome utilizado para identificar a obra em todo o sistema."
                        error={errors.nome?.message}
                        disabled={enviando}
                        wrapperClassName="md:col-span-2"
                        {...register("nome")}
                    />

                    <Select
                        id="status"
                        label="Status"
                        required
                        hint="Situação operacional inicial do empreendimento."
                        disabled={enviando}
                        {...register("status")}
                    >
                        <option value="PLANEJADO">Planejado</option>
                        <option value="EM_ANDAMENTO">Em andamento</option>
                        <option value="CONCLUIDO">Concluído</option>
                        <option value="INATIVO">Inativo</option>
                    </Select>

                    <Input
                        id="endereco"
                        label="Endereço"
                        type="text"
                        autoComplete="street-address"
                        placeholder="Rua, número, bairro, cidade e UF"
                        hint="Informe uma localização que facilite a identificação da obra."
                        error={errors.endereco?.message}
                        disabled={enviando}
                        wrapperClassName="md:col-span-3"
                        {...register("endereco")}
                    />

                    <Textarea
                        id="descricao"
                        label="Descrição"
                        rows={5}
                        placeholder="Descreva o escopo geral, finalidade e características relevantes do empreendimento"
                        hint="Até 1.000 caracteres."
                        error={errors.descricao?.message}
                        disabled={enviando}
                        wrapperClassName="md:col-span-3"
                        {...register("descricao")}
                    />

                    {actionData?.ok && (
                        <FeedbackBanner
                            variant="success"
                            className="md:col-span-3"
                            message={
                                <>
                                    Empreendimento “{actionData.empreendimento.nome}” cadastrado com sucesso.{" "}
                                    <Link className="font-semibold underline" to={`/admin/empreendimentos/${actionData.empreendimento.id}/editar`}>
                                        Editar empreendimento
                                    </Link>
                                </>
                            }
                        />
                    )}
                    {actionData?.erro && (
                        <FeedbackBanner
                            variant="error"
                            className="md:col-span-3"
                            message={actionData.erro}
                        />
                    )}
                </div>

                <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border-muted bg-subtle px-6 py-4 max-sm:flex-col-reverse">
                    <span className="text-[13px] leading-5 text-foreground-muted">
                        <span className="text-brand">*</span> Campos obrigatórios
                    </span>
                    <div className="flex items-center gap-3 max-sm:w-full max-sm:flex-col-reverse">
                        <Link
                            className="ds-focus-ring-offset inline-flex min-h-10 items-center justify-center rounded-md border border-border-control bg-card px-4 py-2 text-[14px] font-medium text-foreground-strong no-underline transition-colors hover:bg-surface-hover max-sm:w-full"
                            to="/admin/obras"
                        >
                            Cancelar
                        </Link>
                        <Button
                            type="submit"
                            variant="primary"
                            isLoading={enviando}
                            loadingText="Cadastrando..."
                            leftIcon={<i className="bi bi-plus-lg" aria-hidden="true" />}
                            className="max-sm:w-full"
                        >
                            Cadastrar empreendimento
                        </Button>
                    </div>
                </footer>
            </Form>
        </section>
    );
}
