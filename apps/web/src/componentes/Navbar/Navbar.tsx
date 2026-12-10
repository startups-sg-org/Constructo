import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useRouteLoaderData } from "react-router-dom";
import type { Empreendimento } from "@constructo/shared";

import { exigirAcessoAoPainel } from "../../features/auth/auth.loader";
import { carregarEmpreendimento } from "../../features/empreendimentos/empreendimentos.loader";
import { listarEmpreendimentos } from "../../features/empreendimentos/empreendimentos.service";
import type { TemaPublico } from "../../features/tema/useTemaPublico";
import { cn } from "../../utils/classes";
import BotaoTemaPublico from "../BotaoTemaPublico/BotaoTemaPublico";
import UserMenu from "../UserMenu/UserMenu";

type NavbarProps = {
    acoes?: ReactNode;
    mobileMenuOpen?: boolean;
    onOpenMobileMenu?: () => void;
    tema?: TemaPublico;
    onAlternarTema?: () => void;
};

type SegmentoBreadcrumb = {
    rotulo: string;
    destino?: string;
};

type AtalhoNavegacao = {
    id: string;
    rotulo: string;
    subtitulo: string;
    destino: string;
    icone: string;
};

const rotulosPapel: Record<string, string> = {
    ADMIN: "Administrador",
    GESTOR: "Gestor de Obras",
    COMPRADOR: "Comprador",
};

const ROTULOS_SUBROTA_OBRA: Record<string, string> = {
    editar: "Editar Cadastro",
    estrutura: "Estrutura Física",
    taxonomia: "Taxonomia",
    contratos: "Contratos & EAP",
    financeiro: "Financeiro & DRE",
    medicoes: "Medições (BM)",
    documentos: "Biblioteca de Documentos",
};

const ROTULOS_VISAO_OBRA: Record<string, string> = {
    obra: "Obra",
    painel: "Painel Analítico",
    documentos: "Documentos",
};

function construirBreadcrumb(
    pathname: string,
    search: string,
    empreendimento: Empreendimento | undefined,
): SegmentoBreadcrumb[] {
    const raiz: SegmentoBreadcrumb = { rotulo: "Constructo", destino: "/admin" };

    if (pathname === "/admin" || pathname === "/admin/") {
        return [raiz, { rotulo: "Portfólio" }, { rotulo: "Visão Consolidada" }];
    }
    if (pathname.startsWith("/admin/usuarios")) {
        return [raiz, { rotulo: "Administração" }, { rotulo: "Usuários" }];
    }
    if (pathname.startsWith("/admin/protocolos")) {
        return [raiz, { rotulo: "Engenharia" }, { rotulo: "Protocolos" }];
    }
    if (pathname.startsWith("/admin/obras")) {
        return [raiz, { rotulo: "Empreendimentos", destino: "/admin/obras" }, { rotulo: "Catálogo" }];
    }
    if (pathname === "/admin/empreendimentos/novo") {
        return [raiz, { rotulo: "Empreendimentos", destino: "/admin/obras" }, { rotulo: "Novo Cadastro" }];
    }

    const matchDossie = /^\/admin\/empreendimentos\/(\d+)\/contratos\/[^/]+\/medicoes\/[^/]+/.exec(
        pathname,
    );
    if (matchDossie) {
        const [, obraId] = matchDossie;
        const baseObra = `/admin/empreendimentos/${obraId}`;
        const nomeObra = empreendimento?.nome ?? `Obra #${obraId}`;
        return [
            raiz,
            { rotulo: "Empreendimentos", destino: "/admin/obras" },
            { rotulo: nomeObra, destino: baseObra },
            { rotulo: "Contratos & EAP", destino: `${baseObra}/contratos` },
            { rotulo: "Dossiê de Medição" },
        ];
    }

    const matchObra = /^\/admin\/empreendimentos\/(\d+)(?:\/([^/]+))?/.exec(pathname);
    if (matchObra) {
        const [, obraId, subrota] = matchObra;
        const baseObra = `/admin/empreendimentos/${obraId}`;
        const nomeObra = empreendimento?.nome ?? `Obra #${obraId}`;

        if (!subrota) {
            const visao = new URLSearchParams(search).get("visao") ?? "obra";
            const rotuloVisao = ROTULOS_VISAO_OBRA[visao] ?? "Obra";
            return [
                raiz,
                { rotulo: "Empreendimentos", destino: "/admin/obras" },
                { rotulo: nomeObra, destino: baseObra },
                { rotulo: rotuloVisao },
            ];
        }

        const rotuloSub = ROTULOS_SUBROTA_OBRA[subrota] ?? subrota;
        return [
            raiz,
            { rotulo: "Empreendimentos", destino: "/admin/obras" },
            { rotulo: nomeObra, destino: baseObra },
            { rotulo: rotuloSub },
        ];
    }

    return [raiz, { rotulo: "Painel" }];
}

export default function Navbar({
    acoes,
    mobileMenuOpen = false,
    onOpenMobileMenu,
    tema = "light",
    onAlternarTema,
}: NavbarProps) {
    const usuario = useRouteLoaderData<typeof exigirAcessoAoPainel>("admin-autenticado");
    const empreendimento = useRouteLoaderData<typeof carregarEmpreendimento>("empreendimento");
    const { pathname, search } = useLocation();
    const navigate = useNavigate();

    const [buscaGlobal, setBuscaGlobal] = useState("");
    const [buscaAberta, setBuscaAberta] = useState(false);
    const [centralAberta, setCentralAberta] = useState(false);
    const [obras, setObras] = useState<Empreendimento[]>([]);
    const obrasCarregadasRef = useRef(false);
    const buscaContainerRef = useRef<HTMLDivElement>(null);
    const centralContainerRef = useRef<HTMLDivElement>(null);

    const papelRotulo = usuario?.papel ? (rotulosPapel[usuario.papel] ?? usuario.papel) : null;
    const segmentos = useMemo(
        () => construirBreadcrumb(pathname, search, empreendimento),
        [empreendimento, pathname, search],
    );

    const atalhosGlobais = useMemo<AtalhoNavegacao[]>(() => {
        const lista: AtalhoNavegacao[] = [
            {
                id: "home",
                rotulo: "Portfólio da Incorporadora",
                subtitulo: "Home · Indicadores e obras",
                destino: "/admin",
                icone: "bi-grid-1x2",
            },
            {
                id: "obras",
                rotulo: "Catálogo de Empreendimentos",
                subtitulo: "Lista e busca de obras",
                destino: "/admin/obras",
                icone: "bi-buildings",
            },
            {
                id: "novo",
                rotulo: "Novo Empreendimento",
                subtitulo: "Cadastrar nova obra",
                destino: "/admin/empreendimentos/novo",
                icone: "bi-plus-circle",
            },
            {
                id: "protocolos",
                rotulo: "Protocolos de Evidências",
                subtitulo: "Checklists técnicos de campo",
                destino: "/admin/protocolos",
                icone: "bi-clipboard-check",
            },
        ];

        if (usuario?.papel === "ADMIN") {
            lista.push({
                id: "usuarios",
                rotulo: "Usuários e Acessos",
                subtitulo: "Permissões e perfis",
                destino: "/admin/usuarios",
                icone: "bi-people",
            });
        }

        return lista;
    }, [usuario?.papel]);

    const atalhosObraAtual = useMemo<AtalhoNavegacao[]>(() => {
        if (!empreendimento) return [];
        const base = `/admin/empreendimentos/${empreendimento.id}`;
        return [
            {
                id: "obra-painel",
                rotulo: "Painel Analítico",
                subtitulo: `${empreendimento.nome} · Gráficos e DRE`,
                destino: `${base}?visao=painel`,
                icone: "bi-speedometer2",
            },
            {
                id: "obra-docs",
                rotulo: "Biblioteca de Documentos",
                subtitulo: `${empreendimento.nome} · Boletins e evidências`,
                destino: `${base}?visao=documentos`,
                icone: "bi-folder2-open",
            },
            {
                id: "obra-estrutura",
                rotulo: "Estrutura Física",
                subtitulo: "Torres, pavimentos e unidades",
                destino: `${base}/estrutura`,
                icone: "bi-diagram-3",
            },
            {
                id: "obra-taxonomia",
                rotulo: "Taxonomia e Marcos",
                subtitulo: "Etapas construtivas",
                destino: `${base}/taxonomia`,
                icone: "bi-tags",
            },
            {
                id: "obra-contratos",
                rotulo: "Contratos & EAP",
                subtitulo: "Planilha e boletins",
                destino: `${base}/contratos`,
                icone: "bi-file-earmark-text",
            },
            {
                id: "obra-financeiro",
                rotulo: "Financeiro & DRE",
                subtitulo: "Lançamentos e fluxo",
                destino: `${base}/financeiro`,
                icone: "bi-cash-coin",
            },
            {
                id: "obra-medicoes",
                rotulo: "Medições (BM)",
                subtitulo: "Protocolos por marco",
                destino: `${base}/medicoes`,
                icone: "bi-bar-chart",
            },
            {
                id: "obra-editar",
                rotulo: "Editar Cadastro",
                subtitulo: "Dados gerais da obra",
                destino: `${base}/editar`,
                icone: "bi-pencil",
            },
        ];
    }, [empreendimento]);

    useEffect(() => {
        function aoClicarFora(evento: MouseEvent) {
            if (!buscaContainerRef.current?.contains(evento.target as Node)) {
                setBuscaAberta(false);
            }
            if (!centralContainerRef.current?.contains(evento.target as Node)) {
                setCentralAberta(false);
            }
        }

        function aoPressionarEscape(evento: KeyboardEvent) {
            if (evento.key === "Escape") {
                setBuscaAberta(false);
                setCentralAberta(false);
            }
        }

        document.addEventListener("mousedown", aoClicarFora);
        document.addEventListener("keydown", aoPressionarEscape);
        return () => {
            document.removeEventListener("mousedown", aoClicarFora);
            document.removeEventListener("keydown", aoPressionarEscape);
        };
    }, []);

    function garantirListaObras() {
        if (obrasCarregadasRef.current) return;
        obrasCarregadasRef.current = true;
        listarEmpreendimentos()
            .then((lista) => setObras(lista))
            .catch(() => undefined);
    }

    const resultadosBusca = useMemo(() => {
        const termo = buscaGlobal.trim().toLocaleLowerCase("pt-BR");
        const todosAtalhos = [...atalhosObraAtual, ...atalhosGlobais];
        const atalhosFiltrados = termo
            ? todosAtalhos.filter(
                  (item) =>
                      item.rotulo.toLocaleLowerCase("pt-BR").includes(termo) ||
                      item.subtitulo.toLocaleLowerCase("pt-BR").includes(termo),
              )
            : todosAtalhos.slice(0, 5);

        const obrasFiltradas = termo
            ? obras.filter(
                  (obra) =>
                      obra.nome.toLocaleLowerCase("pt-BR").includes(termo) ||
                      (obra.endereco ?? "").toLocaleLowerCase("pt-BR").includes(termo),
              )
            : obras.slice(0, 4);

        return { atalhosFiltrados, obrasFiltradas };
    }, [atalhosGlobais, atalhosObraAtual, buscaGlobal, obras]);

    return (
        <header className="navbar print:hidden sticky top-0 z-30 flex w-full items-center justify-between gap-3 border-b border-[var(--lp-border-soft)] bg-[var(--lp-bg-nav)] px-4 py-2 text-[var(--lp-text-primary)] backdrop-blur-md transition-colors duration-200 sm:px-6">
            <div
                className="navbar__acoes flex min-w-0 flex-1 items-center gap-2.5 lg:flex-initial lg:max-w-[38%]"
                aria-label="Contexto e ações da aplicação"
            >
                {onOpenMobileMenu && (
                    <button
                        type="button"
                        onClick={onOpenMobileMenu}
                        aria-label="Abrir menu de navegação"
                        aria-expanded={mobileMenuOpen}
                        aria-controls="mobile-drawer-navegacao"
                        className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-md border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] text-[var(--lp-text-primary)] transition-colors hover:border-[var(--lp-gold-border)] hover:bg-[var(--lp-surface-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)] md:hidden"
                    >
                        <i className="bi bi-list text-[18px]" aria-hidden="true" />
                    </button>
                )}

                <nav
                    aria-label="Caminho atual no sistema"
                    className="flex min-w-0 items-center gap-1.5 text-xs"
                >
                    <ol className="m-0 flex min-w-0 list-none items-center gap-1.5 p-0">
                        {segmentos.map((seg, indice) => {
                            const ultimo = indice === segmentos.length - 1;
                            return (
                                <li
                                    key={`${seg.rotulo}-${indice}`}
                                    className="flex min-w-0 items-center gap-1.5"
                                >
                                    {indice > 0 && (
                                        <span
                                            aria-hidden="true"
                                            className="select-none text-[var(--lp-text-muted)]"
                                        >
                                            &rsaquo;
                                        </span>
                                    )}
                                    {seg.destino && !ultimo ? (
                                        <Link
                                            to={seg.destino}
                                            className={cn(
                                                "truncate rounded px-1 py-0.5 no-underline transition-colors hover:text-[var(--lp-gold-text)]",
                                                indice === 0
                                                    ? "font-semibold tracking-[0.04em] text-[var(--lp-text-primary)]"
                                                    : "text-[var(--lp-text-muted)]",
                                            )}
                                        >
                                            {seg.rotulo}
                                        </Link>
                                    ) : (
                                        <span
                                            className={cn(
                                                "truncate",
                                                ultimo
                                                    ? "font-semibold text-[var(--lp-text-primary)]"
                                                    : "text-[var(--lp-text-muted)]",
                                            )}
                                        >
                                            {seg.rotulo}
                                        </span>
                                    )}
                                </li>
                            );
                        })}
                    </ol>
                </nav>
                {acoes}
            </div>

            {/* Busca global central estilo observatório */}
            <div
                ref={buscaContainerRef}
                className="relative hidden max-w-md flex-1 lg:block"
            >
                <div className="relative flex items-center">
                    <i
                        className="bi bi-search pointer-events-none absolute left-3 text-xs text-[var(--lp-text-muted)]"
                        aria-hidden="true"
                    />
                    <input
                        type="search"
                        value={buscaGlobal}
                        onFocus={() => {
                            garantirListaObras();
                            setBuscaAberta(true);
                        }}
                        onChange={(evento) => {
                            setBuscaGlobal(evento.target.value);
                            setBuscaAberta(true);
                        }}
                        placeholder="Buscar empreendimentos, módulos, painéis..."
                        aria-label="Buscar módulos, obras e painéis"
                        className="h-9 w-full rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] pl-8 pr-3 text-xs text-[var(--lp-text-primary)] placeholder:text-[var(--lp-text-muted)] focus:border-[var(--lp-gold)] focus:outline-none"
                    />
                </div>

                {buscaAberta && (
                    <div
                        role="region"
                        aria-label="Resultados rápidos"
                        className="absolute inset-x-0 top-[calc(100%+0.45rem)] z-40 max-h-80 overflow-y-auto rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-2 shadow-[var(--lp-dropdown-shadow)]"
                    >
                        {resultadosBusca.obrasFiltradas.length > 0 && (
                            <div className="mb-2">
                                <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--lp-text-muted)]">
                                    Empreendimentos
                                </p>
                                {resultadosBusca.obrasFiltradas.map((obra) => (
                                    <button
                                        key={obra.id}
                                        type="button"
                                        onClick={() => {
                                            setBuscaAberta(false);
                                            setBuscaGlobal("");
                                            navigate(`/admin/empreendimentos/${obra.id}`);
                                        }}
                                        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-[var(--lp-text-primary)] transition-colors hover:bg-[var(--lp-surface-hover)]"
                                    >
                                        <span className="flex min-w-0 items-center gap-2">
                                            <i
                                                className="bi bi-building text-[var(--lp-gold-text)]"
                                                aria-hidden="true"
                                            />
                                            <span className="truncate font-medium">{obra.nome}</span>
                                        </span>
                                        <span className="shrink-0 text-[11px] text-[var(--lp-text-muted)]">
                                            Painel &rarr;
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}

                        <div>
                            <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--lp-text-muted)]">
                                Módulos e Painéis
                            </p>
                            {resultadosBusca.atalhosFiltrados.length === 0 ? (
                                <p className="px-2.5 py-2 text-xs text-[var(--lp-text-muted)]">
                                    Nenhum item encontrado para &ldquo;{buscaGlobal}&rdquo;.
                                </p>
                            ) : (
                                resultadosBusca.atalhosFiltrados.map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => {
                                            setBuscaAberta(false);
                                            setBuscaGlobal("");
                                            navigate(item.destino);
                                        }}
                                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[var(--lp-surface-hover)]"
                                    >
                                        <i
                                            className={cn(
                                                "bi text-sm text-[var(--lp-gold-text)]",
                                                item.icone,
                                            )}
                                            aria-hidden="true"
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-xs font-medium text-[var(--lp-text-primary)]">
                                                {item.rotulo}
                                            </span>
                                            <span className="block truncate text-[11px] text-[var(--lp-text-muted)]">
                                                {item.subtitulo}
                                            </span>
                                        </span>
                                    </button>
                                ))
                            )}
                        </div>
                    </div>
                )}
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5">
                {/* Central de Dados: acesso organizado às telas operacionais */}
                <div ref={centralContainerRef} className="relative">
                    <button
                        type="button"
                        aria-haspopup="menu"
                        aria-expanded={centralAberta}
                        onClick={() => setCentralAberta((aberto) => !aberto)}
                        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] px-3 text-xs font-medium text-[var(--lp-text-primary)] transition-colors hover:border-[var(--lp-gold-border)] hover:bg-[var(--lp-surface-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)]"
                    >
                        <i className="bi bi-database text-[var(--lp-gold-text)]" aria-hidden="true" />
                        <span className="hidden sm:inline">Central de Dados</span>
                    </button>

                    {centralAberta && (
                        <div
                            role="menu"
                            aria-label="Central de Dados Operacionais"
                            className="absolute right-0 top-[calc(100%+0.45rem)] z-40 w-72 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-2 shadow-[var(--lp-dropdown-shadow)]"
                        >
                            {atalhosObraAtual.length > 0 && (
                                <div className="mb-2 border-b border-[var(--lp-border-soft)] pb-2">
                                    <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--lp-gold-text)]">
                                        Gestão: {empreendimento?.nome}
                                    </p>
                                    {atalhosObraAtual.map((item) => (
                                        <Link
                                            key={item.id}
                                            to={item.destino}
                                            role="menuitem"
                                            onClick={() => setCentralAberta(false)}
                                            className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs text-[var(--lp-text-primary)] no-underline transition-colors hover:bg-[var(--lp-surface-hover)]"
                                        >
                                            <i
                                                className={cn(
                                                    "bi text-sm text-[var(--lp-gold-text)]",
                                                    item.icone,
                                                )}
                                                aria-hidden="true"
                                            />
                                            <span className="truncate font-medium">
                                                {item.rotulo}
                                            </span>
                                        </Link>
                                    ))}
                                </div>
                            )}

                            <div>
                                <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--lp-text-muted)]">
                                    Base Corporativa
                                </p>
                                {atalhosGlobais.map((item) => (
                                    <Link
                                        key={item.id}
                                        to={item.destino}
                                        role="menuitem"
                                        onClick={() => setCentralAberta(false)}
                                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs text-[var(--lp-text-primary)] no-underline transition-colors hover:bg-[var(--lp-surface-hover)]"
                                    >
                                        <i
                                            className={cn(
                                                "bi text-sm text-[var(--lp-text-muted)]",
                                                item.icone,
                                            )}
                                            aria-hidden="true"
                                        />
                                        <span className="truncate font-medium">{item.rotulo}</span>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {papelRotulo && (
                    <span className="hidden rounded-full border border-[var(--lp-gold-border)] bg-[var(--lp-gold-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--lp-gold-text)] xl:inline-flex">
                        {papelRotulo}
                    </span>
                )}

                {onAlternarTema ? (
                    <BotaoTemaPublico tema={tema} onAlternarTema={onAlternarTema} />
                ) : null}
                <UserMenu />
            </div>
        </header>
    );
}
