import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import FinanceiroEmpreendimento from "../../modulos/empreendimentos/componentes/FinanceiroEmpreendimento";
import { carregarFinanceiroEmpreendimento } from "./financeiro.loader";

function mockRespostaJson(dados: unknown, status = 200): Response {
    return new Response(JSON.stringify(dados), {
        status,
        headers: { "Content-Type": "application/json" },
    });
}

describe("FinanceiroEmpreendimento (Dashboard Financeiro + DRE Dinâmico)", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("renderiza gráfico mensal, DRE com badge automático e alterna filtro por mês e regime", async () => {
        const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
            const url =
                typeof input === "string"
                    ? input
                    : input instanceof URL
                      ? input.toString()
                      : input.url;

            if (url.includes("/financeiro/evolucao-mensal")) {
                const caixa = url.includes("regime=caixa");
                return Promise.resolve(
                    mockRespostaJson(
                        caixa
                            ? [
                                  {
                                      competencia: "2026-11",
                                      entradas: "120000.00",
                                      saidas: "40000.00",
                                      resultado_mes: "80000.00",
                                      saldo_acumulado: "80000.00",
                                  },
                              ]
                            : [
                                  {
                                      competencia: "2026-10",
                                      entradas: "120000.00",
                                      saidas: "37000.00",
                                      resultado_mes: "83000.00",
                                      saldo_acumulado: "83000.00",
                                  },
                                  {
                                      competencia: "2026-11",
                                      entradas: "0.00",
                                      saidas: "25000.00",
                                      resultado_mes: "-25000.00",
                                      saldo_acumulado: "58000.00",
                                  },
                              ],
                    ),
                );
            }

            if (url.includes("/financeiro/dre")) {
                const parsed = new URL(url);
                const competencia = parsed.searchParams.get("competencia");
                const regime = parsed.searchParams.get("regime") ?? "competencia";
                const ehNov = competencia === "2026-11";
                return Promise.resolve(
                    mockRespostaJson({
                        empreendimento_id: 1,
                        regime,
                        competencia_selecionada: competencia,
                        kpis: ehNov
                            ? {
                                  receita_liquida: "0.00",
                                  custo_total: "25000.00",
                                  resultado_liquido: "-25000.00",
                                  margem_liquida_percentual: "0.00",
                              }
                            : {
                                  receita_liquida: "108000.00",
                                  custo_total: "50000.00",
                                  resultado_liquido: "58000.00",
                                  margem_liquida_percentual: "53.70",
                              },
                        linhas: [
                            {
                                codigo: "1",
                                nome: "(+) Receita Bruta Operacional",
                                valor: ehNov ? "0.00" : "120000.00",
                                percentual_av: ehNov ? "0.00" : "111.11",
                                tipo_linha: "RECEITA",
                                nivel: 0,
                                origem_automatica: false,
                            },
                            {
                                codigo: "4.1",
                                nome: "(-) Empreitadas e Contratos Medidos",
                                valor: ehNov ? "-10000.00" : "-35000.00",
                                percentual_av: ehNov ? "0.00" : "-32.41",
                                tipo_linha: "CUSTO",
                                nivel: 1,
                                origem_automatica: true,
                            },
                            {
                                codigo: "7",
                                nome: "(=) Resultado Líquido da Obra",
                                valor: ehNov ? "-25000.00" : "58000.00",
                                percentual_av: ehNov ? "0.00" : "53.70",
                                tipo_linha: "RESULTADO",
                                nivel: 0,
                                origem_automatica: false,
                            },
                        ],
                    }),
                );
            }

            if (url.includes("/financeiro/lancamentos")) {
                return Promise.resolve(
                    mockRespostaJson([
                        {
                            id: "l-1",
                            empreendimento_id: 1,
                            tipo: "RECEITA",
                            categoria_dre: "RECEITA_BRUTA",
                            descricao: "Aporte parcela 1",
                            competencia: "2026-10",
                            data_vencimento: null,
                            data_pagamento: "2026-11-03",
                            status: "PAGO",
                            valor: "120000.00",
                            contrato_id: null,
                            observacao: null,
                            criado_em: "2026-10-01T10:00:00Z",
                            atualizado_em: "2026-10-01T10:00:00Z",
                        },
                    ]),
                );
            }

            if (url.includes("/contratos/")) {
                return Promise.resolve(mockRespostaJson([]));
            }

            return Promise.resolve(mockRespostaJson({}));
        });

        const router = createMemoryRouter(
            [
                {
                    path: "/admin/empreendimentos/:empreendimentoId/financeiro",
                    loader: carregarFinanceiroEmpreendimento,
                    element: <FinanceiroEmpreendimento />,
                },
            ],
            {
                initialEntries: ["/admin/empreendimentos/1/financeiro"],
            },
        );

        render(<RouterProvider router={router} />);

        expect(
            await screen.findByRole("heading", { name: "Financeiro e DRE da Obra" }),
        ).toBeInTheDocument();
        expect(screen.getByText("Consolidado da Obra")).toBeInTheDocument();
        expect(screen.getByText("Automático via Boletins de Medição")).toBeInTheDocument();
        expect(screen.getByText("Aporte parcela 1")).toBeInTheDocument();

        const user = userEvent.setup();

        // Filtra DRE para 11/2026 pelo seletor do gráfico e verifica prejuizo formatado (- R$ ...)
        await user.click(screen.getByRole("button", { name: "11/2026" }));
        expect(await screen.findByText("Mês selecionado: 11/2026")).toBeInTheDocument();
        expect(screen.getAllByText("- R$ 25.000,00").length).toBeGreaterThan(0);

        // Limpa filtro para voltar ao consolidado
        await user.click(
            screen.getByRole("button", { name: "Limpar filtro (Ver Consolidado)" }),
        );
        expect(await screen.findByText("Consolidado da Obra")).toBeInTheDocument();

        // Alterna para Regime de Caixa
        await user.click(screen.getByRole("button", { name: "Regime de Caixa" }));
        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledWith(
                expect.stringContaining("/financeiro/dre?regime=caixa"),
                expect.anything(),
            );
        });

        // Abre modal de novo lançamento
        await user.click(screen.getByRole("button", { name: "+ Novo Lançamento" }));
        expect(
            await screen.findByRole("heading", { name: "Novo lançamento financeiro" }),
        ).toBeInTheDocument();
    });
});
