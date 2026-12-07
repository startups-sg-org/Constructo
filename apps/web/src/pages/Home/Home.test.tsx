import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import PublicLayout from "../../layouts/PublicLayout/PublicLayout";
import HomePage from "./Home";

function mockJson(data: unknown, status = 200): Response {
    return new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json" },
    });
}

const obrasMock = [
    {
        id: 1,
        nome: "Residencial Aurora",
        descricao: "Torre residencial contemporânea com fachada em pele de vidro.",
        endereco: "Av. Teotônio Segurado, 201",
        cidade_uf: "Palmas, TO",
        construtora_nome: "Incorporadora Vértice",
        tipologia: "Alto Padrão",
        status: "EM_ANDAMENTO",
        previsao_entrega: "Dez/2026",
        area_total_m2: "12400.00",
        capa_url: "/images/obra-horizon.jpg",
        contato_comercial: "comercial@vertice.com.br",
        destaque_vitrine: true,
        total_torres: 2,
        total_pavimentos: 18,
        total_unidades: 144,
        percentual_fisico: "72.00",
        etapa_atual: "Estrutura",
        auditoria_em_dia: true,
    },
    {
        id: 2,
        nome: "Lumina Corporate",
        descricao: "Centro empresarial de alto desempenho.",
        endereco: "Setor Bueno",
        cidade_uf: "Goiânia, GO",
        construtora_nome: "Lumina Incorporadora",
        tipologia: "Comercial",
        status: "CONCLUIDO",
        previsao_entrega: "Entregue",
        area_total_m2: "18500.00",
        capa_url: "/images/obra-lumina.jpg",
        contato_comercial: "contato@lumina.com.br",
        destaque_vitrine: true,
        total_torres: 1,
        total_pavimentos: 18,
        total_unidades: 36,
        percentual_fisico: "100.00",
        etapa_atual: "Acabamentos",
        auditoria_em_dia: true,
    },
];

describe("Landing Page Dark Luxury (HomePage)", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        window.localStorage.clear();
    });

    it("carrega empreendimentos da vitrine pública, filtra e abre modais de obra e lead", async () => {
        const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
            const url =
                typeof input === "string"
                    ? input
                    : input instanceof URL
                      ? input.toString()
                      : input.url;

            if (url.includes("/publico/empreendimentos")) {
                const parsed = new URL(url, "http://localhost");
                const cidade = parsed.searchParams.get("cidade");
                const filtradas = cidade
                    ? obrasMock.filter((o) => o.cidade_uf === cidade)
                    : obrasMock;
                return Promise.resolve(mockJson(filtradas));
            }

            if (url.includes("/publico/leads-construtoras") && init?.method === "POST") {
                return Promise.resolve(
                    mockJson(
                        {
                            id: 10,
                            nome: "Rafael",
                            empresa: "Alpha",
                            email: "rafael@alpha.com",
                            telefone: null,
                            empreendimento_id: null,
                            mensagem: null,
                            criado_em: "2026-12-03T15:00:00Z",
                        },
                        201,
                    ),
                );
            }

            return Promise.resolve(mockJson({}));
        });

        const router = createMemoryRouter(
            [
                {
                    element: <PublicLayout />,
                    children: [{ index: true, element: <HomePage /> }],
                },
            ],
            { initialEntries: ["/"] },
        );

        render(<RouterProvider router={router} />);

        expect(
            await screen.findByRole("heading", {
                name: /sua obra merece mais controle\. seu cliente merece mais transparência\./i,
            }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/Conecte gestão, execução e acompanhamento/i),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("heading", {
                name: /Empreendimentos que usam Constructo/i,
            }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("heading", {
                name: /Governança do canteiro à diretoria/i,
            }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("heading", {
                name: /Agregue valor à sua operação/i,
            }),
        ).toBeInTheDocument();
        expect(screen.queryByText(/DRE por obra/i)).not.toBeInTheDocument();
        expect(
            (await screen.findAllByText("Residencial Aurora")).length,
        ).toBeGreaterThan(0);
        expect(screen.getAllByText("Lumina Corporate").length).toBeGreaterThan(0);
        expect(
            screen.getByRole("region", { name: /Carrossel de empreendimentos/i }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: /Próximos empreendimentos/i }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: /Empreendimentos anteriores/i }),
        ).toBeInTheDocument();
        expect(screen.getAllByText(/Em execução • 72%/i).length).toBeGreaterThan(0);
        expect(screen.getAllByText("Torres").length).toBeGreaterThan(0);
        expect(screen.getAllByText("144").length).toBeGreaterThan(0);
        expect(screen.queryByText(/dominus/i)).not.toBeInTheDocument();
        expect(
            screen.queryByText(/Rotação automática ativa/i),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByText(/Navegação manual ativa/i),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByText(/^\d+\s+empreendimentos?$/i),
        ).not.toBeInTheDocument();

        const user = userEvent.setup();

        // Filtra por cidade usando o dropdown customizado
        await user.click(screen.getByRole("button", { name: /Localização/i }));
        await user.click(screen.getByRole("option", { name: "Palmas, TO" }));
        await user.click(screen.getByRole("button", { name: /BUSCAR OBRAS/i }));

        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledWith(
                expect.stringContaining("cidade=Palmas"),
                expect.anything(),
            );
            expect(screen.queryByText("Lumina Corporate")).not.toBeInTheDocument();
        });

        // Clica no card para abrir modal de detalhes da obra
        await user.click(screen.getByRole("button", { name: /Residencial Aurora/i }));
        expect(
            await screen.findByRole("button", {
                name: /Tenho interesse neste empreendimento/i,
            }),
        ).toBeInTheDocument();

        // Fecha e abre modal de apresentação pelo CTA
        await user.keyboard("{Escape}");
        await user.click(
            screen.getAllByRole("button", { name: /Conheça o Constructo/i })[0],
        );
        expect(
            await screen.findByRole("heading", { name: /Agendar Apresentação/i }),
        ).toBeInTheDocument();
        expect(screen.getByLabelText(/Quantidade de Obras Ativas/i)).toBeInTheDocument();
    });

    it("permite navegar no carrossel por setas, indicadores e teclado sem disparar clique ao arrastar", async () => {
        const quatroObras = [
            ...obrasMock,
            {
                ...obrasMock[0],
                id: 3,
                nome: "Vértice Tower",
                construtora_nome: "Vértice",
            },
            {
                ...obrasMock[1],
                id: 4,
                nome: "Parque das Águas",
                construtora_nome: "Horizonte",
            },
        ];

        vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
            const url =
                typeof input === "string"
                    ? input
                    : input instanceof URL
                      ? input.toString()
                      : input.url;

            if (url.includes("/publico/empreendimentos")) {
                return Promise.resolve(mockJson(quatroObras));
            }
            return Promise.resolve(mockJson({ ok: true }, 201));
        });

        const router = createMemoryRouter(
            [
                {
                    element: <PublicLayout />,
                    children: [{ index: true, element: <HomePage /> }],
                },
            ],
            { initialEntries: ["/"] },
        );
        render(<RouterProvider router={router} />);

        const regiaoCarrossel = await screen.findByRole("region", {
            name: /Carrossel de empreendimentos/i,
        });
        expect(
            (await screen.findAllByText("Parque das Águas")).length,
        ).toBeGreaterThan(0);

        const user = userEvent.setup();
        await user.click(screen.getByRole("button", { name: /Ir para Vértice Tower/i }));
        expect(
            screen.getByRole("button", { name: /Ir para Vértice Tower/i }),
        ).toHaveAttribute("aria-current", "true");

        const btnAnterior = screen.getByRole("button", {
            name: /Empreendimentos anteriores/i,
        });
        const btnProximo = screen.getByRole("button", {
            name: /Próximos empreendimentos/i,
        });
        expect(btnAnterior.querySelector("svg")).not.toBeNull();
        expect(btnProximo.querySelector("svg")).not.toBeNull();

        await user.click(btnProximo);
        expect(
            screen.getByRole("button", { name: /Ir para Parque das Águas/i }),
        ).toHaveAttribute("aria-current", "true");

        // Loop circular no último item volta para o primeiro
        await user.click(btnProximo);
        expect(
            screen.getByRole("button", { name: /Ir para Residencial Aurora/i }),
        ).toHaveAttribute("aria-current", "true");

        // Loop circular para trás no primeiro item vai para o último
        await user.click(btnAnterior);
        expect(
            screen.getByRole("button", { name: /Ir para Parque das Águas/i }),
        ).toHaveAttribute("aria-current", "true");

        regiaoCarrossel.focus();
        await user.keyboard("{ArrowRight}{ArrowLeft}");

        // Confirma ausência da seção de FAQ removida e interage com formulário de fechamento enxuto
        expect(
            screen.queryByText(/Perguntas sobre contratação, implantação e suporte/i),
        ).not.toBeInTheDocument();

        const secaoFechamento = document.getElementById("fechamento") as HTMLElement;
        await user.type(screen.getByLabelText(/Nome completo/i), "Marina Silva");
        await user.type(
            screen.getByLabelText(/Construtora \/ Empresa/i),
            "Vértice Engenharia",
        );
        await user.type(
            screen.getByLabelText(/E-mail corporativo/i),
            "marina@vertice.com.br",
        );
        await user.click(
            within(secaoFechamento).getByRole("button", {
                name: /Quero conhecer o Constructo/i,
            }),
        );
        expect(
            await screen.findByText(/Solicitação recebida com sucesso/i),
        ).toBeInTheDocument();

        // Política de privacidade no rodapé abre modal sem tirar o usuário da página
        expect(screen.getByRole("contentinfo")).toHaveTextContent(
            /Todos os direitos reservados/i,
        );
        expect(
            screen.getByRole("link", { name: /Acessar plataforma/i }),
        ).toHaveAttribute("href", "/login");
        await user.click(
            screen.getByRole("button", { name: /Política de Privacidade/i }),
        );
        expect(
            await screen.findByRole("heading", { name: /Política de Privacidade/i }),
        ).toBeInTheDocument();
    });

    it("executa autoplay circular a cada 2,5s e pausa/retoma em hover e foco", async () => {
        const quatroObras = [
            ...obrasMock,
            {
                ...obrasMock[0],
                id: 3,
                nome: "Vértice Tower",
                construtora_nome: "Vértice",
            },
            {
                ...obrasMock[1],
                id: 4,
                nome: "Parque das Águas",
                construtora_nome: "Horizonte",
            },
        ];

        vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
            const url =
                typeof input === "string"
                    ? input
                    : input instanceof URL
                      ? input.toString()
                      : input.url;

            if (url.includes("/publico/empreendimentos")) {
                return Promise.resolve(mockJson(quatroObras));
            }
            return Promise.resolve(mockJson({ ok: true }, 201));
        });

        const scrollToSpy = vi.fn();
        Object.defineProperty(HTMLElement.prototype, "scrollTo", {
            configurable: true,
            value: scrollToSpy,
        });

        vi.useFakeTimers();
        try {
            const router = createMemoryRouter(
                [
                    {
                        element: <PublicLayout />,
                        children: [{ index: true, element: <HomePage /> }],
                    },
                ],
                { initialEntries: ["/"] },
            );
            render(<RouterProvider router={router} />);

            await act(async () => {
                await Promise.resolve();
                await Promise.resolve();
            });

            const bullet1 = screen.getByRole("button", {
                name: /Ir para Residencial Aurora/i,
            });
            const bullet2 = screen.getByRole("button", {
                name: /Ir para Lumina Corporate/i,
            });
            const bullet3 = screen.getByRole("button", {
                name: /Ir para Vértice Tower/i,
            });
            const bullet4 = screen.getByRole("button", {
                name: /Ir para Parque das Águas/i,
            });

            expect(bullet1).toHaveAttribute("aria-current", "true");

            // Avança 2,5s por card até completar loop circular 0 -> 1 -> 2 -> 3 -> 0
            act(() => {
                vi.advanceTimersByTime(2500);
            });
            expect(bullet2).toHaveAttribute("aria-current", "true");
            expect(scrollToSpy).toHaveBeenLastCalledWith(
                expect.objectContaining({ behavior: "smooth" }),
            );

            act(() => {
                vi.advanceTimersByTime(2500);
            });
            expect(bullet3).toHaveAttribute("aria-current", "true");

            act(() => {
                vi.advanceTimersByTime(2500);
            });
            expect(bullet4).toHaveAttribute("aria-current", "true");
            const scrollNoUltimo = scrollToSpy.mock.calls.at(-1)?.[0]?.left as number;

            // Ao terminar os cards, continua avançando para frente no ciclo duplicado (sem voltar para 0)
            act(() => {
                vi.advanceTimersByTime(2500);
            });
            expect(bullet1).toHaveAttribute("aria-current", "true");
            const scrollAoReiniciar = scrollToSpy.mock.calls.at(-1)?.[0]?.left as number;
            expect(scrollAoReiniciar).toBeGreaterThan(scrollNoUltimo);

            // Hover no carrossel pausa autoplay, mas setas manuais continuam funcionando
            const regiaoCarrossel = screen.getByRole("region", {
                name: /Carrossel de empreendimentos/i,
            });
            fireEvent.mouseEnter(regiaoCarrossel);

            act(() => {
                vi.advanceTimersByTime(5000);
            });
            expect(bullet1).toHaveAttribute("aria-current", "true");

            fireEvent.click(
                screen.getByRole("button", { name: /Próximos empreendimentos/i }),
            );
            expect(bullet2).toHaveAttribute("aria-current", "true");

            // Sair do hover retoma autoplay
            fireEvent.mouseLeave(regiaoCarrossel);
            act(() => {
                vi.advanceTimersByTime(2500);
            });
            expect(bullet3).toHaveAttribute("aria-current", "true");

            // Foco dentro do carrossel pausa; blur para fora retoma
            fireEvent.focus(regiaoCarrossel);
            act(() => {
                vi.advanceTimersByTime(5000);
            });
            expect(bullet3).toHaveAttribute("aria-current", "true");

            fireEvent.blur(regiaoCarrossel, { relatedTarget: document.body });
            act(() => {
                vi.advanceTimersByTime(2500);
            });
            expect(bullet4).toHaveAttribute("aria-current", "true");
        } finally {
            vi.useRealTimers();
        }
    });

    it("inicia em modo claro por padrão e permite alternar entre modos persistindo preferência", async () => {
        vi.spyOn(globalThis, "fetch").mockResolvedValue(mockJson(obrasMock));

        const router = createMemoryRouter(
            [
                {
                    element: <PublicLayout />,
                    children: [{ index: true, element: <HomePage /> }],
                },
            ],
            { initialEntries: ["/"] },
        );

        const { container } = render(<RouterProvider router={router} />);

        const wrapperTema = container.querySelector(".tema-publico");
        expect(wrapperTema).toHaveAttribute("data-public-theme", "light");
        expect(window.localStorage.getItem("constructo-public-theme")).toBe("light");

        const user = userEvent.setup();
        const botaoAtivarEscuro = await screen.findByRole("button", {
            name: /Ativar modo escuro/i,
        });
        expect(botaoAtivarEscuro).toHaveAttribute("aria-pressed", "true");

        await user.click(botaoAtivarEscuro);

        expect(wrapperTema).toHaveAttribute("data-public-theme", "dark");
        expect(window.localStorage.getItem("constructo-public-theme")).toBe("dark");

        const botaoAtivarClaro = screen.getByRole("button", {
            name: /Ativar modo claro/i,
        });
        expect(botaoAtivarClaro).toHaveAttribute("aria-pressed", "false");

        await user.click(botaoAtivarClaro);

        expect(wrapperTema).toHaveAttribute("data-public-theme", "light");
        expect(window.localStorage.getItem("constructo-public-theme")).toBe("light");
    });
});
