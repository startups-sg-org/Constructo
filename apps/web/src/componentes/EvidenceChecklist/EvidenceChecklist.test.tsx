import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import EvidenceChecklist from "./EvidenceChecklist";
import type { StatusProtocolo } from "../../features/protocolos/protocolos.service";

const status: StatusProtocolo = {
    estado: "INCOMPLETO",
    protocolo: {
        id: 1,
        nome: "Impermeabilização",
        descricao: "Documentação",
        quantidade_minima: 5,
        criado_em: "2026-09-28T12:00:00Z",
        atualizado_em: "2026-09-28T12:00:00Z",
        itens: [],
    },
    quantidade_registrada: 3,
    quantidade_minima: 5,
    quantidade_atendida: false,
    itens: [
        {
            id: 10,
            nome: "Visão geral",
            descricao: null,
            obrigatorio: true,
            ordem: 0,
            concluido: true,
            evidencias_registradas: 1,
        },
        {
            id: 11,
            nome: "Teste",
            descricao: "Registrar o resultado",
            obrigatorio: true,
            ordem: 1,
            concluido: false,
            evidencias_registradas: 0,
        },
        {
            id: 12,
            nome: "Detalhe lateral",
            descricao: null,
            obrigatorio: false,
            ordem: 2,
            concluido: false,
            evidencias_registradas: 0,
        },
    ],
    itens_obrigatorios_pendentes: [],
    pendencias: ["quantidade mínima: 3 de 5 evidências", "item obrigatório sem evidência: Teste"],
};

describe("EvidenceChecklist", () => {
    it("mostra progresso, itens concluídos, pendentes e obrigatórios", () => {
        render(<EvidenceChecklist status={status} />);

        expect(screen.getByRole("heading", { name: "Impermeabilização" })).toBeInTheDocument();
        expect(screen.getByText("3 / 5")).toBeInTheDocument();
        expect(screen.getByRole("progressbar", { name: /progresso geral/i })).toHaveValue(60);
        expect(screen.getByText("Visão geral").closest("li")).toHaveClass("is-complete");
        expect(screen.getByText("Teste").closest("li")).toHaveClass("is-pending");
        expect(screen.getAllByText("Obrigatório")).toHaveLength(2);
    });

    it("permite selecionar o item para relacionar a próxima evidência", async () => {
        const selecionar = vi.fn();
        render(<EvidenceChecklist status={status} onSelectItem={selecionar} />);

        await userEvent.click(screen.getByRole("button", { name: /teste/i }));
        expect(selecionar).toHaveBeenCalledWith(11);
    });

    it("define claramente o comportamento sem protocolo", () => {
        render(
            <MemoryRouter>
                <EvidenceChecklist
                    status={{
                        estado: "SEM_PROTOCOLO",
                        protocolo: null,
                        quantidade_registrada: 0,
                        quantidade_minima: 0,
                        quantidade_atendida: true,
                        itens: [],
                        itens_obrigatorios_pendentes: [],
                        pendencias: [],
                    }}
                />
            </MemoryRouter>,
        );

        expect(screen.getByText("Sem protocolo")).toBeInTheDocument();
        expect(screen.getByText(/não exige um protocolo/i)).toBeInTheDocument();
    });
});

