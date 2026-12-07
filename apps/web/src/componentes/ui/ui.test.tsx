import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
    Button,
    ConfirmDialog,
    DataState,
    DataTable,
    FeedbackBanner,
    Input,
    Modal,
    Select,
    Textarea,
} from "./index";

describe("Design System UI Primitives", () => {
    it("Button mostra spinner e bloqueia duplo clique em isLoading", async () => {
        const onClick = vi.fn();
        render(
            <Button isLoading loadingText="Salvando..." onClick={onClick}>
                Salvar
            </Button>,
        );

        const button = screen.getByRole("button", { name: "Salvando..." });
        expect(button).toBeDisabled();
        expect(button).toHaveAttribute("aria-busy", "true");
    });

    it("Input, Select e Textarea vinculam label, hint e erro acessível", () => {
        render(
            <form>
                <Input label="Nome" hint="Informe nome completo" error="Campo obrigatório" />
                <Select label="Status" defaultValue="ATIVO">
                    <option value="ATIVO">Ativo</option>
                </Select>
                <Textarea label="Descrição" error="Muito curto" />
            </form>,
        );

        const nomeInput = screen.getByLabelText("Nome");
        expect(nomeInput).toHaveAttribute("aria-invalid", "true");
        expect(nomeInput.getAttribute("aria-describedby")).toContain("-error");
        expect(nomeInput.getAttribute("aria-describedby")).toContain("-hint");
        expect(screen.getAllByRole("alert")).toHaveLength(2);
        expect(screen.getByLabelText("Status")).toHaveValue("ATIVO");
    });

    it("Modal fecha com Escape e clique no backdrop", async () => {
        const user = userEvent.setup();
        const onClose = vi.fn();
        render(
            <Modal isOpen title="Detalhes" onClose={onClose}>
                <p>Conteúdo</p>
            </Modal>,
        );

        expect(screen.getByRole("dialog", { name: "Detalhes" })).toBeInTheDocument();
        await user.keyboard("{Escape}");
        expect(onClose).toHaveBeenCalledTimes(1);

        const backdrop = screen.getByRole("presentation");
        await user.pointer({ keys: "[MouseLeft]", target: backdrop });
        expect(onClose).toHaveBeenCalledTimes(2);
    });

    it("ConfirmDialog aciona onConfirm", async () => {
        const user = userEvent.setup();
        const onConfirm = vi.fn();
        render(
            <ConfirmDialog
                isOpen
                onClose={vi.fn()}
                onConfirm={onConfirm}
                title="Estornar boletim"
                description="Esta ação reverte o lançamento financeiro."
                confirmLabel="Confirmar estorno"
            />,
        );

        await user.click(screen.getByRole("button", { name: "Confirmar estorno" }));
        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it("DataTable renderiza colunas e células alinhadas", () => {
        render(
            <DataTable
                data={[{ id: 1, nome: "Obra Alfa", status: "Ativa" }]}
                getRowKey={(row) => row.id}
                columns={[
                    { key: "nome", header: "Nome", cell: (row) => row.nome },
                    { key: "status", header: "Status", cell: (row) => row.status },
                ]}
            />,
        );

        const headers = screen.getAllByRole("columnheader").map((el) => el.textContent);
        expect(headers).toEqual(["Nome", "Status"]);
        expect(screen.getByText("Obra Alfa")).toBeInTheDocument();
        expect(screen.getByText("Ativa")).toBeInTheDocument();
    });

    it("DataState e FeedbackBanner tratam erro e retry", async () => {
        const user = userEvent.setup();
        const onRetry = vi.fn();
        render(
            <>
                <DataState error="Falha de rede" onRetry={onRetry}>
                    <span>OK</span>
                </DataState>
                <FeedbackBanner variant="success" message="Salvo com sucesso" />
            </>,
        );

        expect(screen.getByRole("alert")).toHaveTextContent("Falha de rede");
        expect(screen.getByRole("status")).toHaveTextContent("Salvo com sucesso");
        await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
        expect(onRetry).toHaveBeenCalledTimes(1);
    });
});
