import { Link, isRouteErrorResponse, useRouteError } from "react-router-dom";
import { Button } from "../../componentes/ui";
import { ApiError } from "../../services/api";

type TipoErro =
    | "nao-encontrado"
    | "proibido"
    | "carregamento"
    | "comunicacao"
    | "inesperado";

type ConteudoErro = {
    codigo: string;
    titulo: string;
    mensagem: string;
};

const CONTEUDOS: Record<TipoErro, ConteudoErro> = {
    "nao-encontrado": {
        codigo: "404",
        titulo: "Página não encontrada",
        mensagem: "O endereço informado não existe ou a página foi movida.",
    },
    proibido: {
        codigo: "403",
        titulo: "Acesso negado",
        mensagem: "Você não tem permissão para acessar esta página ou recurso.",
    },
    carregamento: {
        codigo: "Ops!",
        titulo: "Não foi possível carregar os dados",
        mensagem: "Encontramos um problema ao buscar as informações desta página. Tente novamente.",
    },
    comunicacao: {
        codigo: "Offline?",
        titulo: "Não foi possível acessar o serviço",
        mensagem: "Verifique sua conexão. A API pode estar temporariamente indisponível.",
    },
    inesperado: {
        codigo: "Ops!",
        titulo: "Algo deu errado",
        mensagem: "Ocorreu um erro inesperado. Recarregue a página para tentar novamente.",
    },
};

const STATUS_COMUNICACAO_API = new Set([502, 503, 504]);
const MENSAGEM_ERRO_REDE = /failed to fetch|network\s?error|load failed|fetch failed/i;

function classificarErro(erro: unknown): TipoErro {
    if (erro instanceof ApiError) {
        if (erro.status === 0 || STATUS_COMUNICACAO_API.has(erro.status)) return "comunicacao";
        if (erro.status === 403) return "proibido";
        return "carregamento";
    }

    if (isRouteErrorResponse(erro)) {
        if (erro.status === 404) return "nao-encontrado";
        if (STATUS_COMUNICACAO_API.has(erro.status)) return "comunicacao";
        if (erro.status === 403) return "proibido";
        return "carregamento";
    }

    if (erro instanceof Response) {
        if (erro.status === 404) return "nao-encontrado";
        if (STATUS_COMUNICACAO_API.has(erro.status)) return "comunicacao";
        if (erro.status === 403) return "proibido";
        return "carregamento";
    }

    if (erro instanceof TypeError && MENSAGEM_ERRO_REDE.test(erro.message)) {
        return "comunicacao";
    }

    return "inesperado";
}

function PaginaErro({ tipo }: { tipo: TipoErro }) {
    const conteudo = CONTEUDOS[tipo];
    const permiteTentarNovamente =
        tipo !== "nao-encontrado" && tipo !== "proibido";

    return (
        <main className="grid min-h-dvh place-items-center bg-canvas px-4 py-12 text-foreground">
            <section
                className="grid w-full max-w-lg gap-4 rounded-2xl border border-border-card bg-card p-8 text-center shadow-md"
                aria-labelledby="erro-rota-titulo"
            >
                <p className="m-0 font-mono text-[42px] font-bold leading-none text-brand" aria-hidden="true">
                    {conteudo.codigo}
                </p>
                <h1 id="erro-rota-titulo" className="m-0 font-display text-[24px] font-bold text-foreground-strong">
                    {conteudo.titulo}
                </h1>
                <p className="m-0 text-[15px] leading-6 text-foreground-muted">{conteudo.mensagem}</p>

                <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
                    {permiteTentarNovamente && (
                        <Button
                            variant="primary"
                            onClick={() => window.location.reload()}
                        >
                            Tentar novamente
                        </Button>
                    )}
                    <Link
                        className={
                            permiteTentarNovamente
                                ? "inline-flex min-h-10 items-center justify-center rounded-md border border-border-control bg-card px-4 py-2 text-[14px] font-medium text-foreground-strong no-underline hover:bg-surface-hover"
                                : "inline-flex min-h-10 items-center justify-center rounded-md bg-brand px-4 py-2 text-[14px] font-medium text-white no-underline hover:bg-brand-hover"
                        }
                        to="/"
                    >
                        Voltar ao início
                    </Link>
                </div>
            </section>
        </main>
    );
}

export function PaginaNaoEncontrada() {
    return <PaginaErro tipo="nao-encontrado" />;
}

export default function ErroRota() {
    const erro = useRouteError();

    return <PaginaErro tipo={classificarErro(erro)} />;
}
