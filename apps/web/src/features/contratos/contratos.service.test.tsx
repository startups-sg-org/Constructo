import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
    calcularPreviewItemMedicao,
    compararDecimal4,
    formatarMoedaDecimal,
} from "./contratos.service";
import BoletimItensEditor from "../../modulos/empreendimentos/componentes/BoletimItensEditor";
import BoletinsMedicaoContrato from "../../modulos/empreendimentos/componentes/BoletinsMedicaoContrato";
import ContratoItensPanel from "../../modulos/empreendimentos/componentes/ContratoItensPanel";
import MacroetapasEmpreendimento from "../../modulos/empreendimentos/componentes/MacroetapasEmpreendimento";

describe("formatarMoedaDecimal e cálculos BigInt", () => {
    it("formata valores positivos, negativos e grandes sem perder precisão de centavos", () => {
        expect(formatarMoedaDecimal("12345.67")).toBe("R$ 12.345,67");
        expect(formatarMoedaDecimal("-2400.00")).toBe("-R$ 2.400,00");
        expect(formatarMoedaDecimal("9007199254740993.45")).toBe("R$ 9.007.199.254.740.993,45");
        expect(formatarMoedaDecimal("0")).toBe("R$ 0,00");
    });

    it("calcula preview de item com ROUND_HALF_UP e compara decimais em 4 casas", () => {
        expect(calcularPreviewItemMedicao("0.3333", "124.51")).toBe("41.50");
        expect(compararDecimal4("10.0001", "10.0000")).toBe(1);
        expect(compararDecimal4("10.0000", "10.0000")).toBe(0);
    });
});

describe("BoletinsMedicaoContrato e BoletimItensEditor", () => {
    it("exibe boletins com bruto, glosa, retenção e líquido e bloqueia novo BM quando há BM aberto", () => {
        render(
            <BoletinsMedicaoContrato
                contratoId="c-1"
                contratoAtivo={true}
                boletinsIniciais={[
                    {
                        id: "bm-1",
                        contrato_id: "c-1",
                        numero_sequencial: 1,
                        competencia: "2026-12",
                        status: "EM_ANALISE",
                        percentual_retencao: "5.00",
                        percentual_reajuste: "2.50",
                        valor_bruto: "2400.00",
                        valor_glosa: "0.00",
                        valor_reajuste: "60.00",
                        valor_retencao: "120.00",
                        valor_liquido: "2340.00",
                        numero_nota_fiscal: null,
                        aprovado_em: null,
                        faturado_em: null,
                        criado_em: "2026-12-01T10:00:00Z",
                        atualizado_em: "2026-12-01T10:00:00Z",
                        itens: [],
                    },
                    {
                        id: "bm-2",
                        contrato_id: "c-1",
                        numero_sequencial: 2,
                        competencia: "2026-12",
                        status: "APROVADO",
                        percentual_retencao: "5.00",
                        percentual_reajuste: "0.00",
                        valor_bruto: "1000.00",
                        valor_glosa: "0.00",
                        valor_reajuste: "0.00",
                        valor_retencao: "50.00",
                        valor_liquido: "950.00",
                        numero_nota_fiscal: null,
                        aprovado_em: "2026-12-02T10:00:00Z",
                        faturado_em: null,
                        criado_em: "2026-12-01T10:00:00Z",
                        atualizado_em: "2026-12-02T10:00:00Z",
                        itens: [],
                    },
                ]}
            />,
        );

        expect(screen.getByText(/BM #1 \(2026-12\)/)).toBeInTheDocument();
        expect(screen.getByText(/R\$ 2\.340,00/)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /\+ Novo BM/i })).toBeDisabled();
        expect(screen.getByRole("button", { name: /Aprovar BM/i })).toBeEnabled();
        expect(screen.getByRole("button", { name: /Faturar BM/i })).toBeEnabled();
    });

    it("exibe planilha orçamentária com vínculo EAP e botão de aditivo", () => {
        render(
            <ContratoItensPanel
                contratoId="c-1"
                contratoAtivo={true}
                bdiPadrao="20.00"
                etapas={[{ id: 1, rotulo: "Estrutura" }]}
                itensIniciais={[
                    {
                        id: "11111111-1111-4111-8111-111111111111",
                        contrato_id: "c-1",
                        etapa_id: 1,
                        descricao: "Concreto estrutural",
                        unidade: "m3",
                        quantidade: "10.0000",
                        preco_unitario_sem_bdi: "100.00",
                        bdi_percentual: "20.00",
                        valor_unitario: "120.00",
                        valor_total: "1200.00",
                        ativo: true,
                        quantidade_acumulada_anterior: "2.0000",
                        saldo_disponivel: "8.0000",
                    },
                ]}
                onChanged={vi.fn()}
            />,
        );

        expect(screen.getByText(/EAP: Estrutura/)).toBeInTheDocument();
        expect(screen.getByText("8.0000")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Aditivar/i })).toBeEnabled();
    });

    it("bloqueia quantidade acima do saldo disponível e exibe preview exato em RASCUNHO", async () => {
        const user = userEvent.setup();
        render(
            <BoletimItensEditor
                contratoId="c-1"
                boletim={{
                    id: "bm-1",
                    contrato_id: "c-1",
                    numero_sequencial: 1,
                    competencia: "2026-12",
                    status: "RASCUNHO",
                    percentual_retencao: "5.00",
                    percentual_reajuste: "0.00",
                    valor_bruto: "0.00",
                    valor_glosa: "0.00",
                    valor_reajuste: "0.00",
                    valor_retencao: "0.00",
                    valor_liquido: "0.00",
                    numero_nota_fiscal: null,
                    aprovado_em: null,
                    faturado_em: null,
                    criado_em: "2026-12-01T10:00:00Z",
                    atualizado_em: "2026-12-01T10:00:00Z",
                    itens: [],
                }}
                itensIniciais={[
                    {
                        id: "11111111-1111-4111-8111-111111111111",
                        contrato_id: "c-1",
                        etapa_id: 1,
                        descricao: "Concreto estrutural",
                        unidade: "m3",
                        quantidade: "10.0000",
                        preco_unitario_sem_bdi: "100.00",
                        bdi_percentual: "24.51",
                        valor_unitario: "124.51",
                        valor_total: "1245.10",
                        ativo: true,
                        quantidade_acumulada_anterior: "0.0000",
                        saldo_disponivel: "10.0000",
                    },
                ]}
                onClose={vi.fn()}
                onSaved={vi.fn()}
            />,
        );

        const inputQtd = screen.getByPlaceholderText("0.0000");
        await user.type(inputQtd, "10.0001");
        await user.click(screen.getByRole("button", { name: /Salvar quantitativos/i }));

        await waitFor(() => {
            expect(screen.getByText(/Excede o saldo disponível \(10\.0000\)/)).toBeInTheDocument();
        });
    });

    it("mantém editor em modo somente leitura quando boletim não está em RASCUNHO", () => {
        render(
            <BoletimItensEditor
                contratoId="c-1"
                boletim={{
                    id: "bm-1",
                    contrato_id: "c-1",
                    numero_sequencial: 1,
                    competencia: "2026-12",
                    status: "APROVADO",
                    percentual_retencao: "5.00",
                    percentual_reajuste: "0.00",
                    valor_bruto: "124.51",
                    valor_glosa: "0.00",
                    valor_reajuste: "0.00",
                    valor_retencao: "6.23",
                    valor_liquido: "118.28",
                    numero_nota_fiscal: null,
                    aprovado_em: "2026-12-02T10:00:00Z",
                    faturado_em: null,
                    criado_em: "2026-12-01T10:00:00Z",
                    atualizado_em: "2026-12-02T10:00:00Z",
                    itens: [],
                }}
                itensIniciais={[
                    {
                        id: "11111111-1111-4111-8111-111111111111",
                        contrato_id: "c-1",
                        etapa_id: 1,
                        descricao: "Concreto estrutural",
                        unidade: "m3",
                        quantidade: "10.0000",
                        preco_unitario_sem_bdi: "100.00",
                        bdi_percentual: "24.51",
                        valor_unitario: "124.51",
                        valor_total: "1245.10",
                        ativo: true,
                        quantidade_acumulada_anterior: "1.0000",
                        saldo_disponivel: "9.0000",
                    },
                ]}
                onClose={vi.fn()}
                onSaved={vi.fn()}
            />,
        );

        expect(screen.getByPlaceholderText("0.0000")).toBeDisabled();
        expect(screen.queryByRole("button", { name: /Salvar quantitativos/i })).not.toBeInTheDocument();
    });
});

describe("MacroetapasEmpreendimento", () => {
    it("exibe percentual financeiro real e estado sem orçamento vinculado", () => {
        render(
            <MacroetapasEmpreendimento
                estado="disponivel"
                taxonomia={{
                    id: 1,
                    empreendimento_id: 1,
                    nome: "Padrão",
                    is_padrao: true,
                    etapas: [
                        { id: 10, taxonomia_id: 1, nome: "Estrutura", ordem: 1, marcos: [], subetapas: [] },
                        { id: 11, taxonomia_id: 1, nome: "Pintura", ordem: 2, marcos: [], subetapas: [] },
                    ],
                }}
                progresso={{
                    empreendimento_id: 1,
                    total: 2,
                    concluidos: 1,
                    em_andamento: 0,
                    nao_iniciados: 1,
                    percentual: 50,
                    percentual_fisico: "50.00",
                    percentual_financeiro: "50.00",
                    valor_contratado: "900.00",
                    valor_medido: "450.00",
                    status: "EM_ANDAMENTO",
                    macroetapas: [
                        {
                            etapa_id: 10,
                            nome: "Estrutura",
                            ordem: 1,
                            total: 2,
                            concluidos: 1,
                            em_andamento: 0,
                            nao_iniciados: 1,
                            percentual: 50,
                            percentual_fisico: "50.00",
                            percentual_financeiro: "50.00",
                            valor_contratado: "900.00",
                            valor_medido: "450.00",
                            status: "EM_ANDAMENTO",
                        },
                        {
                            etapa_id: 11,
                            nome: "Pintura",
                            ordem: 2,
                            total: 0,
                            concluidos: 0,
                            em_andamento: 0,
                            nao_iniciados: 0,
                            percentual: 0,
                            percentual_fisico: "0.00",
                            percentual_financeiro: "0.00",
                            valor_contratado: "0.00",
                            valor_medido: "0.00",
                            status: "NAO_INICIADO",
                        },
                    ],
                }}
            />,
        );

        expect(screen.getByText(/50\.00% financeiro · 50\.00% físico/)).toBeInTheDocument();
        expect(screen.getByText(/Sem itens orçamentários vinculados/)).toBeInTheDocument();
    });
});
