import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PROGRESS_UPDATED_EVENT } from "../../../componentes/ProgressOverview/ProgressOverview";
import {
    listarBoletinsMedicao,
    listarContratosEmpreendimento,
    obterProgressoEmpreendimento,
    type ProgressoEmpreendimento,
} from "../../../features/contratos/contratos.service";
import { buildPainelObraReport } from "../../../features/relatorios/constructoReports";
import {
    concluirProgressoMarco,
    criarProgressoMarco,
    iniciarProgressoMarco,
    listarMarcosProgressoUnidade,
} from "../../../features/empreendimentos/empreendimentos.service";
import {
    obterDreEmpreendimento,
    obterEvolucaoMensal,
    type DreEmpreendimento,
} from "../../../features/financeiro/financeiro.service";
import { ApiError } from "../../../services/api";
import PainelAnaliticoObra from "./PainelAnaliticoObra";
import PainelExecutivoObra from "./PainelExecutivoObra";
import UnitMilestonesPanel from "./UnitMilestonesPanel";

vi.mock("recharts", async () => {
    const actual = await vi.importActual<typeof import("recharts")>("recharts");
    return {
        ...actual,
        ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
            <div style={{ width: 400, height: 240 }}>{children}</div>
        ),
    };
});

vi.mock("../../../features/contratos/contratos.service", async (importOriginal) => {
    const original =
        await importOriginal<typeof import("../../../features/contratos/contratos.service")>();
    return {
        ...original,
        listarContratosEmpreendimento: vi.fn(),
        listarBoletinsMedicao: vi.fn(),
        obterProgressoEmpreendimento: vi.fn(),
    };
});

vi.mock("../../../features/financeiro/financeiro.service", async (importOriginal) => {
    const original =
        await importOriginal<typeof import("../../../features/financeiro/financeiro.service")>();
    return {
        ...original,
        obterDreEmpreendimento: vi.fn(),
        obterEvolucaoMensal: vi.fn(),
    };
});

vi.mock("../../../features/empreendimentos/empreendimentos.service", async (importOriginal) => {
    const original =
        await importOriginal<typeof import("../../../features/empreendimentos/empreendimentos.service")>();
    return {
        ...original,
        listarMarcosProgressoUnidade: vi.fn(),
        criarProgressoMarco: vi.fn(),
        iniciarProgressoMarco: vi.fn(),
        concluirProgressoMarco: vi.fn(),
    };
});

const empreendimento = {
    id: 1,
    nome: "Residencial Constructo",
    descricao: "Obra modelo",
    endereco: "Av. Central, 100",
    status: "EM_ANDAMENTO" as const,
    criado_em: "2026-01-10T10:00:00Z",
    atualizado_em: "2026-12-01T10:00:00Z",
};

const progressoBase: ProgressoEmpreendimento = {
    empreendimento_id: 1,
    total: 10,
    concluidos: 4,
    em_andamento: 2,
    nao_iniciados: 4,
    percentual: 40,
    percentual_fisico: "40.00",
    percentual_financeiro: "50.00",
    valor_contratado: "200000.00",
    valor_medido: "100000.00",
    status: "EM_ANDAMENTO",
    macroetapas: [
        {
            etapa_id: 10,
            nome: "Estrutura",
            ordem: 1,
            total: 5,
            concluidos: 4,
            em_andamento: 1,
            nao_iniciados: 0,
            percentual: 80,
            percentual_fisico: "80.00",
            percentual_financeiro: "80.00",
            valor_contratado: "100000.00",
            valor_medido: "80000.00",
            status: "EM_ANDAMENTO",
        },
        {
            etapa_id: 20,
            nome: "Acabamentos",
            ordem: 2,
            total: 5,
            concluidos: 0,
            em_andamento: 1,
            nao_iniciados: 4,
            percentual: 0,
            percentual_fisico: "0.00",
            percentual_financeiro: "20.00",
            valor_contratado: "100000.00",
            valor_medido: "20000.00",
            status: "EM_ANDAMENTO",
        },
    ],
};

const dreVazia: DreEmpreendimento = {
    empreendimento_id: 1,
    regime: "competencia",
    competencia_selecionada: null,
    kpis: {
        receita_liquida: "0.00",
        custo_total: "0.00",
        resultado_liquido: "0.00",
        margem_liquida_percentual: "0.00",
    },
    linhas: [],
};

describe("Cálculos e atualização nos painéis e marcos", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(obterDreEmpreendimento).mockResolvedValue(dreVazia);
        vi.mocked(obterEvolucaoMensal).mockResolvedValue([]);
        vi.mocked(obterProgressoEmpreendimento).mockResolvedValue(progressoBase);
        vi.mocked(listarContratosEmpreendimento).mockResolvedValue([
            {
                id: "ctr-1",
                empreendimento_id: 1,
                objeto: "Contrato Estrutura",
                descricao: "Estrutura",
                valor_total: "100000.00",
                bdi_padrao: "20.00",
                status: "ativo",
                iniciado_em: "2026-01-10T10:00:00Z",
                finalizado_em: null,
                contratante: { id: "e1", nome_fantasia: "Inc" },
                contratado: { id: "e2", nome_fantasia: "Emp" },
            },
        ]);
        vi.mocked(listarBoletinsMedicao).mockResolvedValue([]);
    });

    it("PainelExecutivoObra exibe avanço físico e valor medido quando DRE não possui receita/movimento", () => {
        render(
            <PainelExecutivoObra
                empreendimento={empreendimento}
                fotoEstagio={{ url: "/uploads/foto.jpg", origem: "evidencia", legenda: null, capturadoEm: null }}
                vitrine={null}
                progresso={progressoBase}
                resumoEstrutura={{ torres: 1, pavimentos: 2, unidades: 4 }}
                taxonomia={null}
                dre={dreVazia}
                evolucao={[]}
            />,
        );

        expect(screen.getByText("Valor Medido Acumulado")).toBeInTheDocument();
        expect(screen.getAllByText(/100\.000,00/).length).toBeGreaterThan(0);
        expect(screen.getByRole("heading", { name: "Avanço físico global" })).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Margem de lucro" })).not.toBeInTheDocument();
        expect(screen.getAllByText("40%").length).toBeGreaterThan(0);
    });

    it("PainelAnaliticoObra recalcula KPIs ao filtrar Macroetapa e consulta DRE/Evolução por Contrato", async () => {
        const user = userEvent.setup();
        render(
            <MemoryRouter>
                <PainelAnaliticoObra
                    empreendimento={empreendimento}
                    progresso={progressoBase}
                    resumoEstrutura={{ torres: 1, pavimentos: 2, unidades: 4 }}
                    taxonomia={null}
                    dreInicial={dreVazia}
                    evolucaoInicial={[]}
                    onIrParaObra={vi.fn()}
                    onIrParaDocumentos={vi.fn()}
                />
            </MemoryRouter>,
        );

        expect(screen.getByText(/4 de 10 marcos concluídos/)).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: /Expandir/i }));

        await user.selectOptions(screen.getByLabelText("Macroetapa"), "10");
        expect(screen.getByText(/4 de 5 marcos concluídos/)).toBeInTheDocument();
        expect(screen.getAllByText("80%").length).toBeGreaterThan(0);
        expect(screen.getAllByText(/80\.000,00/).length).toBeGreaterThan(0);

        await user.selectOptions(screen.getByLabelText("Contrato"), "ctr-1");
        await waitFor(() => {
            expect(obterDreEmpreendimento).toHaveBeenCalledWith(
                1,
                "competencia",
                null,
                expect.anything(),
                "ctr-1",
            );
            expect(obterEvolucaoMensal).toHaveBeenCalledWith(
                1,
                "competencia",
                expect.anything(),
                "ctr-1",
            );
            expect(obterProgressoEmpreendimento).toHaveBeenCalledWith(
                1,
                expect.anything(),
                "ctr-1",
            );
        });

        await user.selectOptions(screen.getByLabelText("Macroetapa"), "TODAS");
        await user.selectOptions(screen.getByLabelText("Contrato"), "TODOS");
        await user.selectOptions(screen.getByLabelText("Regime contábil"), "caixa");
        await waitFor(() => {
            expect(obterDreEmpreendimento).toHaveBeenCalledWith(
                1,
                "caixa",
                null,
                expect.anything(),
                null,
            );
        });
        expect(screen.getByText("R$ 0,00")).toBeInTheDocument();
    });

    it("buildPainelObraReport desconsidera rascunhos/análise e abate estornos na tabela de contratos", () => {
        const spec = buildPainelObraReport({
            empreendimento,
            progresso: progressoBase,
            dre: dreVazia,
            evolucao: [],
            contratos: [
                {
                    id: "ctr-1",
                    empreendimento_id: 1,
                    objeto: "Contrato Estrutura",
                    descricao: "Estrutura",
                    valor_total: "100000.00",
                    bdi_padrao: "20.00",
                    status: "ativo",
                    iniciado_em: "2026-01-10T10:00:00Z",
                    finalizado_em: null,
                    contratante: { id: "e1", nome_fantasia: "Inc" },
                    contratado: { id: "e2", nome_fantasia: "Emp" },
                },
            ],
            boletins: [
                {
                    id: "bm-1",
                    contrato_id: "ctr-1",
                    numero_sequencial: 1,
                    competencia: "2026-10",
                    status: "APROVADO",
                    percentual_retencao: "0.00",
                    percentual_reajuste: "0.00",
                    valor_bruto: "40000.00",
                    valor_glosa: "0.00",
                    valor_reajuste: "0.00",
                    valor_retencao: "0.00",
                    valor_liquido: "40000.00",
                    numero_nota_fiscal: null,
                    aprovado_em: "2026-10-20T10:00:00Z",
                    faturado_em: null,
                    criado_em: "2026-10-10T10:00:00Z",
                    atualizado_em: "2026-10-20T10:00:00Z",
                    itens: [],
                },
                {
                    id: "bm-est",
                    contrato_id: "ctr-1",
                    numero_sequencial: 2,
                    competencia: "2026-10",
                    status: "ESTORNADO",
                    percentual_retencao: "0.00",
                    percentual_reajuste: "0.00",
                    valor_bruto: "-40000.00",
                    valor_glosa: "0.00",
                    valor_reajuste: "0.00",
                    valor_retencao: "0.00",
                    valor_liquido: "-40000.00",
                    numero_nota_fiscal: null,
                    aprovado_em: "2026-10-21T10:00:00Z",
                    faturado_em: null,
                    criado_em: "2026-10-21T10:00:00Z",
                    atualizado_em: "2026-10-21T10:00:00Z",
                    itens: [],
                },
                {
                    id: "bm-rasc",
                    contrato_id: "ctr-1",
                    numero_sequencial: 3,
                    competencia: "2026-11",
                    status: "RASCUNHO",
                    percentual_retencao: "0.00",
                    percentual_reajuste: "0.00",
                    valor_bruto: "25000.00",
                    valor_glosa: "0.00",
                    valor_reajuste: "0.00",
                    valor_retencao: "0.00",
                    valor_liquido: "25000.00",
                    numero_nota_fiscal: null,
                    aprovado_em: null,
                    faturado_em: null,
                    criado_em: "2026-11-10T10:00:00Z",
                    atualizado_em: "2026-11-10T10:00:00Z",
                    itens: [],
                },
            ],
            regime: "competencia",
            etapaFiltroNome: "Todas as macroetapas",
            contratoFiltroNome: "Todos os contratos",
        });

        const tabelaContratos = spec.pages
            .flatMap((p) => p.sections)
            .find((s) => s.id === "painel-tabela-contratos");
        expect(tabelaContratos).toBeDefined();
        if (tabelaContratos && tabelaContratos.kind === "table") {
            expect(tabelaContratos.rows[0][4]).toBe("R$ 0,00");
            expect(tabelaContratos.rows[0][5]).toBe("0.0%");
        }
    });

    it("PainelAnaliticoObra descarta filtro de macroetapa órfão ao selecionar contrato sem essa etapa e PDF respeita filtro de etapa", async () => {
        const user = userEvent.setup();
        vi.mocked(obterProgressoEmpreendimento).mockResolvedValue({
            ...progressoBase,
            total: 5,
            concluidos: 4,
            percentual: 80,
            percentual_fisico: "80.00",
            valor_contratado: "100000.00",
            valor_medido: "80000.00",
            macroetapas: [progressoBase.macroetapas[0]],
        });

        render(
            <MemoryRouter>
                <PainelAnaliticoObra
                    empreendimento={empreendimento}
                    progresso={progressoBase}
                    resumoEstrutura={{ torres: 1, pavimentos: 2, unidades: 4 }}
                    taxonomia={null}
                    dreInicial={dreVazia}
                    evolucaoInicial={[]}
                    onIrParaObra={vi.fn()}
                    onIrParaDocumentos={vi.fn()}
                />
            </MemoryRouter>,
        );

        await user.click(screen.getByRole("button", { name: /Expandir/i }));
        await user.selectOptions(screen.getByLabelText("Macroetapa"), "20");
        expect(screen.getByText(/0 de 5 marcos concluídos/)).toBeInTheDocument();

        await user.selectOptions(screen.getByLabelText("Contrato"), "ctr-1");
        expect(await screen.findByText(/4 de 5 marcos concluídos/)).toBeInTheDocument();

        const specEtapa = buildPainelObraReport({
            empreendimento,
            progresso: {
                ...progressoBase,
                valor_medido: "80000.00",
                macroetapas: [progressoBase.macroetapas[0]],
            },
            dre: {
                ...dreVazia,
                kpis: { ...dreVazia.kpis, custo_total: "100000.00" },
            },
            evolucao: [],
            contratos: [],
            boletins: [],
            regime: "competencia",
            etapaFiltroNome: "Estrutura",
            contratoFiltroNome: "Todos os contratos",
        });
        const highlight = specEtapa.pages
            .flatMap((p) => p.sections)
            .find((s) => s.id === "painel-highlight");
        expect(highlight && highlight.kind === "highlight" ? highlight.data.breakdown?.[0].value : null).toBe(
            "R$ 80.000,00",
        );
    });

    it("UnitMilestonesPanel permite iniciar marco, dispara evento global e exibe link de protocolo pendente no 409", async () => {
        const user = userEvent.setup();
        const listener = vi.fn();
        window.addEventListener(PROGRESS_UPDATED_EVENT, listener);

        vi.mocked(listarMarcosProgressoUnidade)
            .mockResolvedValueOnce([
                {
                    marco_id: 101,
                    etapa_id: 10,
                    etapa_nome: "Estrutura",
                    marco_nome: "Concretagem",
                    ordem: 1,
                    progresso_id: null,
                    status: "NAO_INICIADO",
                    iniciado_em: null,
                    concluido_em: null,
                },
            ])
            .mockResolvedValueOnce([
                {
                    marco_id: 101,
                    etapa_id: 10,
                    etapa_nome: "Estrutura",
                    marco_nome: "Concretagem",
                    ordem: 1,
                    progresso_id: 77,
                    status: "EM_ANDAMENTO",
                    iniciado_em: "2026-12-01T10:00:00Z",
                    concluido_em: null,
                },
            ]);
        vi.mocked(criarProgressoMarco).mockResolvedValue({
            id: 77,
            local_obra_id: 5,
            marco_id: 101,
            status: "NAO_INICIADO",
            iniciado_em: null,
            concluido_em: null,
            criado_em: "2026-12-01T10:00:00Z",
            atualizado_em: "2026-12-01T10:00:00Z",
        });
        vi.mocked(iniciarProgressoMarco).mockResolvedValue({
            id: 77,
            local_obra_id: 5,
            marco_id: 101,
            status: "EM_ANDAMENTO",
            iniciado_em: "2026-12-01T10:00:00Z",
            concluido_em: null,
            criado_em: "2026-12-01T10:00:00Z",
            atualizado_em: "2026-12-01T10:00:00Z",
        });
        vi.mocked(concluirProgressoMarco).mockRejectedValue(
            new ApiError("Protocolo incompleto", 409, "Conflict", {
                detail: {
                    message: "Protocolo incompleto",
                    pendencias: ["Falta foto da armadura"],
                },
            }),
        );

        render(
            <MemoryRouter>
                <UnitMilestonesPanel empreendimentoId={1} unidadeId={5} />
            </MemoryRouter>,
        );

        await user.click(await screen.findByRole("button", { name: "Iniciar" }));

        expect(criarProgressoMarco).toHaveBeenCalledWith(1, { local_obra_id: 5, marco_id: 101 });
        expect(iniciarProgressoMarco).toHaveBeenCalledWith(1, 77);
        expect(listener).toHaveBeenCalledTimes(1);

        await user.click(await screen.findByRole("button", { name: "Concluir" }));
        expect(await screen.findByText("Falta foto da armadura")).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: /Registrar evidências obrigatórias/i }),
        ).toHaveAttribute("href", "/admin/empreendimentos/1/progressos/77/evidencias");

        window.removeEventListener(PROGRESS_UPDATED_EVENT, listener);
    });
});
