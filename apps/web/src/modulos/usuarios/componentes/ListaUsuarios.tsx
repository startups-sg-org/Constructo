import type { UserResponse } from "@constructo/shared";
import { useState } from "react";
import {
    useFetcher,
    useLoaderData,
} from "react-router-dom";
import BadgeStatus from "../../../componentes/BadgeStatus/BadgeStatus";
import EstadoVazio from "../../../componentes/EstadoVazio/EstadoVazio";
import {
    Button,
    ConfirmDialog,
    DataTable,
    type DataTableColumn,
    Select,
} from "../../../componentes/ui";
import type { UsuariosActionData } from "../../../features/usuarios/usuarios.action";
import { carregarUsuarios } from "../../../features/usuarios/usuarios.loader";
import EditarUsuario from "./EditarUsuario";

export default function ListaUsuarios() {
    const usuarios = useLoaderData<typeof carregarUsuarios>();
    const [usuarioEmEdicao, setUsuarioEmEdicao] = useState<number | null>(null);
    const usuarioSelecionado = usuarios.find(
        (usuario) => usuario.id === usuarioEmEdicao,
    );

    const colunas: DataTableColumn<UserResponse>[] = [
        {
            key: "nome",
            header: "Nome",
            cell: (usuario) => (
                <span className="font-medium text-foreground-strong">{usuario.nome}</span>
            ),
        },
        {
            key: "sobrenome",
            header: "Sobrenome",
            cell: (usuario) => usuario.sobrenome,
        },
        {
            key: "telefone",
            header: "Telefone",
            cell: (usuario) => (
                <span className="font-mono text-[12px] text-foreground-muted">
                    {formatarTelefone(usuario.telefone)}
                </span>
            ),
        },
        {
            key: "email",
            header: "E-mail",
            cell: (usuario) => usuario.email,
        },
        {
            key: "papel",
            header: "Papel",
            cell: (usuario) => <CelulaPapelUsuario usuario={usuario} />,
        },
        {
            key: "status",
            header: "Status",
            cell: (usuario) => (
                <BadgeStatus tom={usuario.ativo ? "sucesso" : "erro"}>
                    {usuario.ativo ? "Ativo" : "Inativo"}
                </BadgeStatus>
            ),
        },
        {
            key: "acoes",
            header: "Ações",
            cell: (usuario) => (
                <CelulaAcoesUsuario
                    usuario={usuario}
                    aoEditar={() => setUsuarioEmEdicao(usuario.id)}
                />
            ),
        },
    ];

    return (
        <div className="grid min-w-0 gap-4">
            {usuarios.length === 0 ? (
                <EstadoVazio
                    titulo="Nenhum usuário cadastrado"
                    descricao="Quando novos usuários forem criados, eles aparecerão nesta listagem."
                />
            ) : (
                <>
                    <div className="text-[13px] font-medium text-foreground-muted">
                        {usuarios.length}{" "}
                        {usuarios.length === 1 ? "usuário cadastrado" : "usuários cadastrados"}
                    </div>
                    <DataTable
                        data={usuarios}
                        columns={colunas}
                        getRowKey={(usuario) => usuario.id}
                        caption="Usuários cadastrados no sistema"
                    />
                </>
            )}

            {usuarioSelecionado && (
                <EditarUsuario
                    usuario={usuarioSelecionado}
                    aoCancelar={() => setUsuarioEmEdicao(null)}
                />
            )}
        </div>
    );
}

function CelulaPapelUsuario({ usuario }: { usuario: UserResponse }) {
    const fetcher = useFetcher<UsuariosActionData>();
    const salvando = fetcher.state !== "idle";
    const erro = fetcher.data && "erro" in fetcher.data ? fetcher.data.erro : undefined;

    return (
        <div className="grid gap-1">
            <fetcher.Form
                method="post"
                className="flex min-w-48 items-center gap-2"
                aria-busy={salvando}
            >
                <input name="intent" type="hidden" value="update-role" />
                <input name="usuarioId" type="hidden" value={usuario.id} />
                <Select
                    name="papel"
                    key={usuario.papel}
                    defaultValue={usuario.papel}
                    sizeVariant="sm"
                    disabled={salvando}
                    aria-label={`Papel de ${usuario.nome}`}
                >
                    <option value="ADMIN">Administrador</option>
                    <option value="GESTOR">Gestor</option>
                    <option value="COMPRADOR">Comprador</option>
                </Select>
                <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    isLoading={salvando}
                    loadingText="Salvando..."
                >
                    Salvar
                </Button>
            </fetcher.Form>
            {erro && (
                <p className="m-0 text-[12px] text-danger" role="alert">
                    {erro}
                </p>
            )}
        </div>
    );
}

function CelulaAcoesUsuario({
    usuario,
    aoEditar,
}: {
    usuario: UserResponse;
    aoEditar: () => void;
}) {
    const fetcher = useFetcher<UsuariosActionData>();
    const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
    const excluindo = fetcher.state !== "idle";
    const exclusaoConcluida =
        fetcher.state === "idle" && Boolean(fetcher.data && "ok" in fetcher.data);
    const dialogAberto = confirmandoExclusao && !exclusaoConcluida;
    const erro = fetcher.data && "erro" in fetcher.data ? fetcher.data.erro : undefined;

    function confirmarExclusao() {
        const dados = new FormData();
        dados.set("intent", "delete");
        dados.set("usuarioId", String(usuario.id));
        fetcher.submit(dados, { method: "post" });
    }

    return (
        <div className="grid gap-1">
            <div className="flex items-center gap-2">
                <Button
                    variant="secondary"
                    size="sm"
                    disabled={excluindo}
                    onClick={aoEditar}
                >
                    Editar
                </Button>
                <Button
                    variant="danger"
                    size="sm"
                    disabled={excluindo}
                    onClick={() => setConfirmandoExclusao(true)}
                >
                    Excluir
                </Button>
            </div>
            {erro && (
                <p className="m-0 text-[12px] text-danger" role="alert">
                    {erro}
                </p>
            )}
            <ConfirmDialog
                isOpen={dialogAberto}
                onClose={() => setConfirmandoExclusao(false)}
                onConfirm={confirmarExclusao}
                title="Excluir usuário"
                description={
                    <>
                        Tem certeza que deseja excluir{" "}
                        <strong>
                            {usuario.nome} {usuario.sobrenome}
                        </strong>
                        ? Esta ação não pode ser desfeita.
                    </>
                }
                confirmLabel="Excluir usuário"
                variant="danger"
                isLoading={excluindo}
            />
        </div>
    );
}

function formatarTelefone(telefone: string): string {
    const digitos = telefone.replace(/\D/g, "");

    if (digitos.length === 11) {
        return digitos.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");
    }

    if (digitos.length === 10) {
        return digitos.replace(/^(\d{2})(\d{4})(\d{4})$/, "($1) $2-$3");
    }

    return telefone;
}
