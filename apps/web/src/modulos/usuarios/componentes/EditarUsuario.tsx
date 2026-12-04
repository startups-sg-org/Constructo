import { zodResolver } from "@hookform/resolvers/zod";
import {
    editUserSchema,
    type EditUserData,
    type Empreendimento,
    type EstruturaLocal,
    type UserReponse,
} from "@constructo/shared";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useFetcher } from "react-router-dom";
import { Button, FeedbackBanner, Input, Modal, Select } from "../../../componentes/ui";
import { listarEmpreendimentos, obterEstruturaFisica } from "../../../features/empreendimentos/empreendimentos.service";
import type { UsuariosActionData } from "../../../features/usuarios/usuarios.action";

type EditarUsuarioProps = {
    usuario: UserReponse;
    aoCancelar: () => void;
};

function listarUnidades(locais: EstruturaLocal[]): EstruturaLocal[] {
    return locais.flatMap((local) => [
        ...(local.tipo === "UNIDADE" ? [local] : []),
        ...listarUnidades(local.filhos),
    ]);
}

function mensagemDeErro(erro: unknown, fallback: string): string {
    return erro instanceof Error && erro.message ? erro.message : fallback;
}

export default function EditarUsuario({
    usuario,
    aoCancelar,
}: EditarUsuarioProps) {
    const fetcher = useFetcher<UsuariosActionData>();
    const [empreendimentos, setEmpreendimentos] = useState<Empreendimento[]>([]);
    const [unidades, setUnidades] = useState<EstruturaLocal[]>([]);
    const [carregandoEmpreendimentos, setCarregandoEmpreendimentos] = useState(usuario.papel === "COMPRADOR");
    const [unidadesCarregadasPara, setUnidadesCarregadasPara] = useState<number | null>(null);
    const [erroEmpreendimentos, setErroEmpreendimentos] = useState("");
    const [erroUnidades, setErroUnidades] = useState<{ empreendimentoId: number; mensagem: string } | null>(null);
    const {
        register,
        handleSubmit,
        setValue,
        control,
        formState: { errors, isSubmitting },
    } = useForm<EditUserData>({
        resolver: zodResolver(editUserSchema),
        defaultValues: {
            cpf: usuario.cpf,
            nome: usuario.nome,
            sobrenome: usuario.sobrenome,
            email: usuario.email,
            telefone: usuario.telefone,
            canal_preferido: usuario.canal_preferido as "email" | "whatsapp",
            receber_atualizacoes: usuario.receber_atualizacoes,
            empreendimento: usuario.empreendimento,
            unidade: usuario.unidade,
            ativo: usuario.ativo,
        },
    });
    const usuarioId = usuario.id;
    const empreendimentoSelecionado = useWatch({ control, name: "empreendimento" });
    const unidadeSelecionada = useWatch({ control, name: "unidade" });
    const empreendimentoAtual = empreendimentos.find(
        (empreendimento) => empreendimento.nome === empreendimentoSelecionado,
    );
    const unidadesDisponiveis = unidadesCarregadasPara === empreendimentoAtual?.id ? unidades : [];
    const carregandoUnidades = Boolean(empreendimentoAtual && unidadesCarregadasPara !== empreendimentoAtual.id);
    const erroUnidadesAtual = erroUnidades && erroUnidades.empreendimentoId === empreendimentoAtual?.id
        ? erroUnidades.mensagem
        : "";

    const resultadoDestaEdicao =
        fetcher.data?.intent === "update" && fetcher.data.usuarioId === usuarioId
            ? fetcher.data
            : undefined;
    const erroAction =
        resultadoDestaEdicao && "erro" in resultadoDestaEdicao
            ? resultadoDestaEdicao
            : undefined;
    const salvando = isSubmitting || fetcher.state !== "idle";

    useEffect(() => {
        if (
            fetcher.state === "idle" &&
            resultadoDestaEdicao &&
            "ok" in resultadoDestaEdicao
        ) {
            aoCancelar();
        }
    }, [aoCancelar, fetcher.state, resultadoDestaEdicao]);

    useEffect(() => {
        if (usuario.papel !== "COMPRADOR") return;

        const controller = new AbortController();
        void listarEmpreendimentos({ signal: controller.signal })
            .then((resultado) => {
                if (controller.signal.aborted) return;
                setEmpreendimentos(resultado);
                setErroEmpreendimentos("");
            })
            .catch((erro: unknown) => {
                if (controller.signal.aborted) return;
                setErroEmpreendimentos(mensagemDeErro(erro, "Não foi possível carregar os empreendimentos."));
            })
            .finally(() => {
                if (!controller.signal.aborted) setCarregandoEmpreendimentos(false);
            });

        return () => controller.abort();
    }, [usuario.papel]);

    const empreendimentoIdAtual = empreendimentoAtual?.id;

    useEffect(() => {
        if (usuario.papel !== "COMPRADOR" || !empreendimentoIdAtual) return;

        const controller = new AbortController();
        void obterEstruturaFisica(empreendimentoIdAtual, { signal: controller.signal })
            .then((estrutura) => {
                if (controller.signal.aborted) return;
                setUnidades(listarUnidades(estrutura));
                setErroUnidades(null);
                setUnidadesCarregadasPara(empreendimentoIdAtual);
            })
            .catch((erro: unknown) => {
                if (controller.signal.aborted) return;
                setUnidades([]);
                setUnidadesCarregadasPara(empreendimentoIdAtual);
                setErroUnidades({
                    empreendimentoId: empreendimentoIdAtual,
                    mensagem: mensagemDeErro(erro, "Não foi possível carregar as unidades."),
                });
            });

        return () => controller.abort();
    }, [empreendimentoIdAtual, usuario.papel]);

    function mensagemCampo(campo: keyof EditUserData) {
        return errors[campo]?.message ?? erroAction?.campos?.[campo];
    }

    return (
        <Modal
            isOpen
            onClose={aoCancelar}
            title="Editar usuário"
            subtitle="Gerenciar acesso"
            size="lg"
            isDismissDisabled={salvando}
        >
            <fetcher.Form
                className="grid gap-4 sm:grid-cols-2"
                method="post"
                aria-busy={salvando}
                onSubmit={handleSubmit((data) => {
                    const formulario = new FormData();
                    formulario.set("intent", "update");
                    formulario.set("usuarioId", String(usuarioId));
                    for (const [campo, valor] of Object.entries(data)) {
                        if (typeof valor !== "boolean" || valor) {
                            formulario.set(campo, String(valor));
                        }
                    }
                    fetcher.submit(formulario, { method: "post" });
                })}
            >
                <input name="intent" type="hidden" value="update" />
                <input name="usuarioId" type="hidden" value={usuarioId} />

                <Input
                    id="editar-cpf"
                    label="CPF"
                    disabled={salvando}
                    error={mensagemCampo("cpf")}
                    {...register("cpf")}
                />
                <Input
                    id="editar-nome"
                    label="Nome"
                    disabled={salvando}
                    error={mensagemCampo("nome")}
                    {...register("nome")}
                />
                <Input
                    id="editar-sobrenome"
                    label="Sobrenome"
                    disabled={salvando}
                    error={mensagemCampo("sobrenome")}
                    {...register("sobrenome")}
                />
                <Input
                    id="editar-email"
                    label="E-mail"
                    type="email"
                    disabled={salvando}
                    error={mensagemCampo("email")}
                    {...register("email")}
                />
                <Input
                    id="editar-telefone"
                    label="Telefone"
                    type="tel"
                    disabled={salvando}
                    error={mensagemCampo("telefone")}
                    {...register("telefone")}
                />

                {usuario.papel === "COMPRADOR" ? (
                    <>
                        <Select
                            id="editar-empreendimento"
                            label="Empreendimento"
                            {...register("empreendimento")}
                            disabled={salvando || carregandoEmpreendimentos}
                            value={empreendimentoSelecionado ?? ""}
                            error={erroEmpreendimentos || mensagemCampo("empreendimento")}
                            onChange={(evento) => {
                                setValue("empreendimento", evento.target.value, { shouldDirty: true });
                                setValue("unidade", "", { shouldDirty: true });
                            }}
                        >
                            <option value="">Selecione um empreendimento</option>
                            {empreendimentoSelecionado && !empreendimentoAtual && (
                                <option value={empreendimentoSelecionado}>{empreendimentoSelecionado}</option>
                            )}
                            {empreendimentos.map((empreendimento) => (
                                <option key={empreendimento.id} value={empreendimento.nome}>
                                    {empreendimento.nome}
                                </option>
                            ))}
                        </Select>

                        <Select
                            id="editar-unidade"
                            label="Unidade"
                            {...register("unidade")}
                            disabled={salvando || !empreendimentoAtual || carregandoUnidades}
                            value={unidadeSelecionada ?? ""}
                            error={erroUnidadesAtual || mensagemCampo("unidade")}
                        >
                            <option value="">
                                {carregandoUnidades ? "Carregando unidades..." : "Selecione uma unidade"}
                            </option>
                            {unidadeSelecionada && !unidadesDisponiveis.some((unidade) => unidade.nome === unidadeSelecionada) && (
                                <option value={unidadeSelecionada}>{unidadeSelecionada}</option>
                            )}
                            {unidadesDisponiveis.map((unidade) => (
                                <option key={unidade.id} value={unidade.nome}>
                                    {unidade.nome}
                                </option>
                            ))}
                        </Select>
                    </>
                ) : (
                    <>
                        <Input
                            id="editar-empreendimento"
                            label="Empreendimento"
                            disabled={salvando}
                            error={mensagemCampo("empreendimento")}
                            {...register("empreendimento")}
                        />
                        <Input
                            id="editar-unidade"
                            label="Unidade"
                            disabled={salvando}
                            error={mensagemCampo("unidade")}
                            {...register("unidade")}
                        />
                    </>
                )}

                <Select
                    id="editar-canal"
                    label="Canal preferido"
                    disabled={salvando}
                    {...register("canal_preferido")}
                >
                    <option value="email">E-mail</option>
                    <option value="whatsapp">WhatsApp</option>
                </Select>

                <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                    <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-foreground">
                        <input
                            className="h-4 w-4 min-h-0 w-auto accent-brand"
                            type="checkbox"
                            {...register("receber_atualizacoes")}
                            disabled={salvando}
                        />
                        Receber atualizações
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-foreground">
                        <input
                            className="h-4 w-4 min-h-0 w-auto accent-brand"
                            type="checkbox"
                            {...register("ativo")}
                            disabled={salvando}
                        />
                        Usuário ativo
                    </label>
                </div>

                {erroAction?.erro && (
                    <FeedbackBanner
                        variant="error"
                        message={erroAction.erro}
                        className="sm:col-span-2"
                    />
                )}

                <div className="flex justify-end gap-2 border-t border-border-muted pt-3 sm:col-span-2">
                    <Button variant="secondary" disabled={salvando} onClick={aoCancelar}>
                        Cancelar
                    </Button>
                    <Button
                        variant="primary"
                        type="submit"
                        isLoading={salvando}
                        loadingText="Salvando..."
                    >
                        Salvar alterações
                    </Button>
                </div>
            </fetcher.Form>
        </Modal>
    );
}
