import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getAuthenticatedUser } from "../../features/auth/auth.service";
import {
    listarEmpreendimentos,
    obterEmpreendimento,
    obterEstruturaFisica,
    obterTaxonomia,
} from "../../features/empreendimentos/empreendimentos.service";
import {
    listarEvidencias,
    listarProtocolosRecentes,
} from "../../features/evidencias/evidencias.service";
import { getUsersCount } from "../../features/usuarios/usuarios.service";
import { rotasAplicacao } from "../../router/router";

vi.mock("../../features/auth/auth.service", () => ({
    getAuthenticatedUser: vi.fn(),
    loginUser: vi.fn(),
    logoutUser: vi.fn(),
}));

vi.mock("../../features/usuarios/usuarios.service", () => ({
    createUser: vi.fn(),
    deleteUser: vi.fn(),
    getUsers: vi.fn(),
    getUsersCount: vi.fn(),
    updateUser: vi.fn(),
}));

vi.mock("../../features/empreendimentos/empreendimentos.service", () => ({
    atualizarEmpreendimento: vi.fn(),
    atualizarLocal: vi.fn(),
    criarEmpreendimento: vi.fn(),
    criarLocalRaiz: vi.fn(),
    criarPavimento: vi.fn(),
    criarUnidade: vi.fn(),
    listarCompradoresDaUnidade: vi.fn(),
    listarEmpreendimentos: vi.fn(),
    obterEmpreendimento: vi.fn(),
    obterEstruturaFisica: vi.fn(),
    obterTaxonomia: vi.fn(),
    vincularCompradorAUnidade: vi.fn(),
}));

vi.mock("../../features/evidencias/evidencias.service", async (importOriginal) => {
    const original =
        await importOriginal<typeof import("../../features/evidencias/evidencias.service")>();
    return {
        ...original,
        listarEvidencias: vi.fn(),
        listarProtocolosRecentes: vi.fn(),
    };
});

const getAuthenticatedUserMock = vi.mocked(getAuthenticatedUser);
const getUsersCountMock = vi.mocked(getUsersCount);
const listarEmpreendimentosMock = vi.mocked(listarEmpreendimentos);
const obterEmpreendimentoMock = vi.mocked(obterEmpreendimento);
const obterEstruturaFisicaMock = vi.mocked(obterEstruturaFisica);
const obterTaxonomiaMock = vi.mocked(obterTaxonomia);
const listarEvidenciasMock = vi.mocked(listarEvidencias);
const listarProtocolosRecentesMock = vi.mocked(listarProtocolosRecentes);

const obrasMock = [
    {
        id: 12,
        nome: "Residencial Aurora",
        descricao: "Torre residencial de alto padrão.",
        endereco: "Avenida Central, 100",
        status: "EM_ANDAMENTO" as const,
        criado_em: "2026-09-25T12:00:00Z",
        atualizado_em: "2026-10-12T15:00:00Z",
    },
    {
        id: 18,
        nome: "Corporate Horizon",
        descricao: "Empreendimento corporativo com fachada ativa.",
        endereco: "Av. Teotônio Segurado, 450",
        status: "PLANEJADO" as const,
        criado_em: "2026-10-01T12:00:00Z",
        atualizado_em: "2026-10-10T10:00:00Z",
    },
];

describe("Home da incorporadora e Visão Geral executiva", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        window.localStorage.clear();

        getAuthenticatedUserMock.mockResolvedValue({
            id: 1,
            cpf: "12345678901",
            nome: "Marina",
            sobrenome: "Albuquerque",
            email: "marina@incorporadora.com.br",
            telefone: "63999999999",
            canal_preferido: "email",
            receber_atualizacoes: true,
            empreendimento: "Residencial Aurora",
            unidade: "101",
            ativo: true,
            papel: "ADMIN",
        });
        getUsersCountMock.mockResolvedValue(4);
        listarEmpreendimentosMock.mockResolvedValue(obrasMock);
        obterEmpreendimentoMock.mockResolvedValue(obrasMock[0]);
        obterEstruturaFisicaMock.mockResolvedValue([
            {
                id: 1,
                empreendimento_id: 12,
                parent_id: null,
                nome: "Torre A",
                tipo: "TORRE",
                ordem: 1,
                criado_em: "2026-10-01T12:00:00Z",
                atualizado_em: "2026-10-01T12:00:00Z",
                filhos: [],
            },
        ]);
        obterTaxonomiaMock.mockResolvedValue({
            id: 3,
            nome: "Padrão Vertical",
            empreendimento_id: 12,
            is_padrao: false,
            etapas: [
                {
                    id: 10,
                    taxonomia_id: 3,
                    nome: "Estrutura",
                    ordem: 1,
                    marcos: [{ id: 101, etapa_id: 10, nome: "Laje 5", ordem: 1 }],
                },
            ],
        });
        listarProtocolosRecentesMock.mockResolvedValue([]);
        listarEvidenciasMock.mockResolvedValue([
            {
                id: 99,
                arquivo_url: "/uploads/estagio-laje5.jpg",
                descricao_tecnica: "Evolução da estrutura da torre principal",
                local_obra_id: 1,
                marco_id: 101,
                item_protocolo_id: 1,
                capturado_por: 1,
                capturado_em: "2026-11-15T14:00:00Z",
                criado_em: "2026-11-15T14:00:00Z",
                atualizado_em: "2026-11-15T14:00:00Z",
                local_obra: { id: 1, nome: "Torre A", tipo: "TORRE", parent_id: null },
                marco: {
                    id: 101,
                    nome: "Concretagem Laje 5",
                    descricao_tecnica: "Laje estrutural",
                },
                responsavel: {
                    id: 1,
                    nome: "Eng. Carlos",
                    email: "carlos@incorporadora.com.br",
                    papel: "GESTOR",
                },
            },
        ]);
    });

    it("lista cards dos empreendimentos na Home, alterna Dark/Light e abre visão geral com foto do estágio", async () => {
        const user = userEvent.setup();
        const router = createMemoryRouter(rotasAplicacao, { initialEntries: ["/admin"] });
        const { container } = render(<RouterProvider router={router} />);

        expect(
            await screen.findByRole("heading", { name: "Empreendimentos da empresa" }),
        ).toBeInTheDocument();

        const linkAurora = await screen.findByRole("link", { name: /Residencial Aurora/i });
        const linkHorizon = screen.getByRole("link", { name: /Corporate Horizon/i });
        expect(linkAurora).toHaveAttribute("href", "/admin/empreendimentos/12");
        expect(linkHorizon).toHaveAttribute("href", "/admin/empreendimentos/18");

        const wrapperAdmin = container.querySelector(".layout-admin");
        expect(wrapperAdmin).toHaveAttribute("data-public-theme", "light");

        await user.click(screen.getByRole("button", { name: /Ativar modo escuro/i }));
        expect(wrapperAdmin).toHaveAttribute("data-public-theme", "dark");
        expect(window.localStorage.getItem("constructo-public-theme")).toBe("dark");

        await user.click(screen.getByRole("button", { name: "Painel Consolidado" }));
        expect(screen.getByRole("heading", { name: "Obras por Status do Portfólio" })).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Cards" }));

        await user.click(await screen.findByRole("link", { name: /Residencial Aurora/i }));

        await waitFor(() =>
            expect(router.state.location.pathname).toBe("/admin/empreendimentos/12"),
        );

        expect(await screen.findByRole("heading", { name: "Visão geral" })).toBeInTheDocument();

        const fotoFundo = await screen.findByAltText(
            "Estágio atual da construção de Residencial Aurora",
        );
        expect(fotoFundo).toHaveAttribute(
            "src",
            expect.stringContaining("/uploads/estagio-laje5.jpg"),
        );
        expect(screen.getByText("Foto do estágio atual")).toBeInTheDocument();
        expect(screen.getByText("Distribuição da execução")).toBeInTheDocument();

        const tabObra = screen.getByRole("tab", { name: "OBRA" });
        const tabPainel = screen.getByRole("tab", { name: "PAINEL" });
        const tabDocumentos = screen.getByRole("tab", { name: "DOCUMENTOS" });
        expect(tabObra).toHaveAttribute("aria-selected", "true");
        expect(screen.queryByRole("heading", { name: "Informações gerais" })).not.toBeInTheDocument();

        await user.click(screen.getByRole("tab", { name: "Ficha & Estrutura" }));
        expect(screen.getByRole("heading", { name: "Informações gerais" })).toBeInTheDocument();

        await user.click(screen.getByRole("tab", { name: "Macroetapas" }));
        expect(screen.getByRole("heading", { name: "Macroetapas construtivas" })).toBeInTheDocument();

        await user.click(tabPainel);
        expect(await screen.findByRole("heading", { name: /Painel — Residencial Aurora/i })).toBeInTheDocument();
        expect(screen.getByRole("tab", { name: "PAINEL" })).toHaveAttribute("aria-selected", "true");

        await user.click(tabDocumentos);
        expect(await screen.findByRole("heading", { name: "Biblioteca de documentos" })).toBeInTheDocument();
        expect(screen.getByRole("tab", { name: "DOCUMENTOS" })).toHaveAttribute("aria-selected", "true");
    });
});
