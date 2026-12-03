import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { describe, expect, it } from "vitest";

import TaxonomyEditor from "./TaxonomyEditor";

const etapa = {
    id: 10,
    taxonomia_id: 3,
    parent_id: null,
    nome: "Estrutura",
    ordem: 1,
    descricao_tecnica: "Execução estrutural",
    descricao_cliente: "Construção da estrutura",
    subetapas: [{
        id: 11,
        taxonomia_id: 3,
        parent_id: 10,
        nome: "Fundação",
        ordem: 1,
        descricao_tecnica: null,
        descricao_cliente: null,
        subetapas: [],
        marcos: [],
    }],
    marcos: [{
        id: 20,
        etapa_id: 10,
        nome: "Laje concluída",
        ordem: 2,
        descricao_tecnica: null,
        descricao_cliente: "Laje finalizada",
    }],
};

const dados = {
    empreendimento: {
        id: 7,
        nome: "Residencial Aurora",
        descricao: null,
        endereco: "Avenida Central",
        status: "PLANEJADO" as const,
        criado_em: "2026-09-28T00:00:00Z",
        atualizado_em: "2026-09-28T00:00:00Z",
    },
    taxonomia: {
        id: 3,
        nome: "Residencial",
        descricao: "Jornada padrão da obra",
        empreendimento_id: 7,
        origem_taxonomia_id: 1,
        is_padrao: false,
        etapas: [etapa],
    },
};

function renderizar(etapas = dados.taxonomia.etapas) {
    const router = createMemoryRouter([{
        path: "/admin/empreendimentos/:empreendimentoId/taxonomia",
        loader: () => ({ ...dados, taxonomia: { ...dados.taxonomia, etapas } }),
        action: () => ({ ok: false, erro: "Não foi possível salvar a taxonomia." }),
        element: <TaxonomyEditor />,
    }], { initialEntries: ["/admin/empreendimentos/7/taxonomia"] });
    render(<RouterProvider router={router} />);
    return router;
}

describe("TaxonomyEditor", () => {
    it("usa o padrão do painel e mantém apenas um formulário contextual", async () => {
        const user = userEvent.setup();
        renderizar();

        expect(await screen.findByRole("heading", { name: "Residencial Aurora" })).toBeInTheDocument();
        expect(screen.getByRole("tree", { name: "Taxonomia do empreendimento" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Voltar aos detalhes" })).toHaveAttribute(
            "href",
            "/admin/empreendimentos/7",
        );
        expect(screen.getByText("1 etapa principal")).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Editar Estrutura" }));
        expect(screen.getByRole("form", { name: "Editar etapa" })).toBeInTheDocument();
        expect(screen.getByLabelText(/Nome/)).toHaveValue("Estrutura");
        expect(screen.queryByRole("form", { name: "Adicionar subetapa" })).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Cancelar" }));
        expect(screen.getByRole("button", { name: "Adicionar subetapa" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Adicionar marco" })).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Adicionar subetapa" }));
        expect(screen.getByRole("form", { name: "Adicionar subetapa" })).toBeInTheDocument();
    });

    it("apresenta o erro da action junto ao formulário", async () => {
        const user = userEvent.setup();
        renderizar();

        await user.click(await screen.findByRole("button", { name: "Editar Estrutura" }));
        await user.click(screen.getByRole("button", { name: "Salvar alterações" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível salvar a taxonomia.");
    });

    it("apresenta estado vazio e permite iniciar a primeira etapa", async () => {
        const user = userEvent.setup();
        renderizar([]);

        expect(await screen.findByRole("heading", { name: "Nenhuma etapa cadastrada" })).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Adicionar etapa" }));
        expect(screen.getByRole("form", { name: "Adicionar etapa" })).toBeInTheDocument();
    });
});
