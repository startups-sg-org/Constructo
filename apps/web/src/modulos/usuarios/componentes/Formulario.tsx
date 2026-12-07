import { useEffect, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Form, Link, useActionData, useNavigation, useSubmit } from "react-router-dom";
import { userSchema, type userFormData } from "@constructo/shared";
import AuthCard from "../../../componentes/AuthCard/AuthCard";
import BotaoAutenticacao from "../../../componentes/BotaoAutenticacao/BotaoAutenticacao";
import CampoSenha from "../../../componentes/CampoSenha/CampoSenha";
import { FeedbackBanner, Input, Select } from "../../../componentes/ui";
import type { CadastroActionData } from "../../../features/usuarios/cadastro.action";

export default function Formulario() {
    const actionData = useActionData<CadastroActionData>();
    const navigation = useNavigation();
    const submit = useSubmit();
    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting }
    } = useForm<userFormData>({
        resolver: zodResolver(userSchema),
        defaultValues: {
            canal_preferido: "email",
            receber_atualizacoes: true,
            papel: "COMPRADOR",
        }
    });

    const enviando =
        isSubmitting ||
        (navigation.state !== "idle" && navigation.formData != null);

    useEffect(() => {
        if (!actionData?.campos) return;

        for (const [campo, mensagem] of Object.entries(actionData.campos)) {
            setError(campo as keyof userFormData, {
                type: "server",
                message: mensagem,
            });
        }
    }, [actionData, setError]);

    return (
        <AuthCard
            titulo="Crie sua conta"
            descricao="Preencha seus dados para acompanhar sua obra com clareza e segurança."
            chamada="Comece agora"
            acoes={
                <>
                    Já tem uma conta? <Link to="/login">Entrar na conta</Link>
                </>
            }
        >
            <Form
                method="post"
                className="grid gap-6"
                noValidate
                aria-busy={enviando}
                onSubmit={handleSubmit((data) => {
                    const formulario = new FormData();
                    for (const [campo, valor] of Object.entries(data)) {
                        if (typeof valor !== "boolean" || valor) {
                            formulario.set(campo, String(valor));
                        }
                    }
                    submit(formulario, { method: "post" });
                })}
            >
                <SecaoCadastro
                    numero="1"
                    tituloId="dados-pessoais-titulo"
                    titulo="Dados pessoais"
                    descricao="Informações para identificar e contatar você."
                >
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Select
                            id="papel"
                            label="Tipo de acesso"
                            hint="Opção provisória para demonstração do MVP."
                            wrapperClassName="sm:col-span-2"
                            disabled={enviando}
                            {...register("papel")}
                        >
                            <option value="COMPRADOR">Cliente</option>
                            <option value="GESTOR">Gestor</option>
                        </Select>

                        <Input
                            id="nome"
                            label="Nome"
                            type="text"
                            placeholder="Seu nome"
                            autoComplete="given-name"
                            disabled={enviando}
                            error={errors.nome?.message}
                            {...register("nome")}
                        />

                        <Input
                            id="sobrenome"
                            label="Sobrenome"
                            type="text"
                            placeholder="Seu sobrenome"
                            autoComplete="family-name"
                            disabled={enviando}
                            error={errors.sobrenome?.message}
                            {...register("sobrenome")}
                        />

                        <Input
                            id="email"
                            label="E-mail"
                            type="email"
                            placeholder="seuemail@exemplo.com"
                            autoComplete="email"
                            wrapperClassName="sm:col-span-2"
                            disabled={enviando}
                            error={errors.email?.message}
                            {...register("email")}
                        />

                        <Input
                            id="cpf"
                            label="CPF"
                            type="text"
                            placeholder="000.000.000-00"
                            inputMode="numeric"
                            autoComplete="off"
                            disabled={enviando}
                            error={errors.cpf?.message}
                            {...register("cpf")}
                        />

                        <Input
                            id="telefone"
                            label="Telefone"
                            type="tel"
                            placeholder="(00) 00000-0000"
                            inputMode="tel"
                            autoComplete="tel"
                            disabled={enviando}
                            error={errors.telefone?.message}
                            {...register("telefone")}
                        />
                    </div>
                </SecaoCadastro>

                <SecaoCadastro
                    numero="2"
                    tituloId="obra-titulo"
                    titulo="Sua obra"
                    descricao="Vincule sua conta ao empreendimento."
                >
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Input
                            id="empreendimento"
                            label="Empreendimento"
                            type="text"
                            placeholder="Nome do empreendimento"
                            disabled={enviando}
                            error={errors.empreendimento?.message}
                            {...register("empreendimento")}
                        />

                        <Input
                            id="unidade"
                            label="Unidade"
                            type="text"
                            placeholder="Ex.: Bloco A, apto. 101"
                            disabled={enviando}
                            error={errors.unidade?.message}
                            {...register("unidade")}
                        />
                    </div>
                </SecaoCadastro>

                <SecaoCadastro
                    numero="3"
                    tituloId="preferencias-titulo"
                    titulo="Preferências"
                    descricao="Escolha como quer receber as novidades da obra."
                >
                    <div className="grid items-end gap-4 sm:grid-cols-2">
                        <Select
                            id="canal_preferido"
                            label="Canal preferido"
                            disabled={enviando}
                            {...register("canal_preferido")}
                        >
                            <option value="email">E-mail</option>
                            <option value="whatsapp">WhatsApp</option>
                        </Select>

                        <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md border border-border-muted bg-subtle px-3 py-2 text-[13px] font-medium text-foreground">
                            <input
                                className="h-4 w-4 min-h-0 w-auto rounded border-border-control accent-brand"
                                type="checkbox"
                                {...register("receber_atualizacoes")}
                                disabled={enviando}
                            />
                            <span>Quero receber atualizações da construção</span>
                        </label>
                    </div>
                </SecaoCadastro>

                <SecaoCadastro
                    numero="4"
                    tituloId="seguranca-titulo"
                    titulo="Segurança"
                    descricao="Use entre 8 e 16 caracteres para proteger sua conta."
                >
                    <div className="grid gap-4 sm:grid-cols-2">
                        <CampoSenha
                            label="Senha"
                            placeholder="Crie uma senha segura"
                            autoComplete="new-password"
                            {...register("senha")}
                            disabled={enviando}
                            mensagemErro={errors.senha?.message}
                        />

                        <CampoSenha
                            label="Confirmar senha"
                            placeholder="Digite a senha novamente"
                            autoComplete="new-password"
                            {...register("confirmarSenha")}
                            disabled={enviando}
                            mensagemErro={errors.confirmarSenha?.message}
                        />
                    </div>
                </SecaoCadastro>

                {actionData?.erro && (
                    <FeedbackBanner variant="error" message={actionData.erro} />
                )}

                <BotaoAutenticacao
                    type="submit"
                    carregando={enviando}
                    textoCarregando="Criando conta..."
                >
                    Criar minha conta
                </BotaoAutenticacao>
            </Form>
        </AuthCard>
    );
}

function SecaoCadastro({
    numero,
    tituloId,
    titulo,
    descricao,
    children,
}: {
    numero: string;
    tituloId: string;
    titulo: string;
    descricao: string;
    children: ReactNode;
}) {
    return (
        <section className="grid gap-4 border-b border-border-muted pb-5 last-of-type:border-b-0 last-of-type:pb-0" aria-labelledby={tituloId}>
            <header className="flex items-start gap-3">
                <span
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-surface-selected text-[12px] font-bold text-brand"
                    aria-hidden="true"
                >
                    {numero}
                </span>
                <div className="grid gap-0.5">
                    <h2 id={tituloId} className="m-0 font-display text-[16px] font-semibold text-foreground-strong">
                        {titulo}
                    </h2>
                    <p className="m-0 text-[13px] text-foreground-muted">
                        {descricao}
                    </p>
                </div>
            </header>
            {children}
        </section>
    );
}
