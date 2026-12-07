import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { obterProgressoLocal } from "../../features/empreendimentos/empreendimentos.service";
import ProgressOverview, { PROGRESS_UPDATED_EVENT } from "./ProgressOverview";

vi.mock("../../features/empreendimentos/empreendimentos.service", () => ({
    obterProgressoLocal: vi.fn(),
}));

const obterProgressoLocalMock = vi.mocked(obterProgressoLocal);
const dados = {
    local: { id: 42, nome: "Unidade 704", tipo: "UNIDADE" as const },
    progresso: 68,
    total_marcos: 25,
    concluidos: 17,
    em_andamento: 3,
    nao_iniciados: 5,
    quantidade_pavimentos: 0,
    quantidade_unidades: 1,
    progresso_por_etapa: [{
        etapa_id: 1,
        nome: "Estrutura",
        percentual: 100,
        total_marcos: 10,
        concluidos: 10,
        em_andamento: 0,
        nao_iniciados: 0,
    }],
};

describe("ProgressOverview", () => {
    beforeEach(() => vi.clearAllMocks());

    it("trata loading e exibe percentual, contadores e etapas", async () => {
        let resolver: (valor: typeof dados) => void = () => undefined;
        obterProgressoLocalMock.mockReturnValue(new Promise((resolve) => {
            resolver = resolve;
        }));
        render(<ProgressOverview localId={42} />);

        expect(screen.getByRole("status")).toHaveTextContent("Carregando progresso");
        await act(async () => resolver(dados));

        expect(await screen.findByRole("heading", { name: "Unidade 704" })).toBeInTheDocument();
        expect(screen.getByText("68%")).toBeInTheDocument();
        expect(screen.getByRole("progressbar", { name: /progresso geral/i })).toHaveValue(68);
        expect(screen.getByText("17")).toBeInTheDocument();
        expect(screen.getByText("3")).toBeInTheDocument();
        expect(screen.getByText("5")).toBeInTheDocument();
        expect(screen.getByText("Estrutura")).toBeInTheDocument();
    });

    it("trata erro e permite tentar novamente", async () => {
        const user = userEvent.setup();
        obterProgressoLocalMock
            .mockRejectedValueOnce(new Error("Falha ao carregar"))
            .mockResolvedValueOnce(dados);
        render(<ProgressOverview localId={42} />);

        expect(await screen.findByRole("alert")).toHaveTextContent("Falha ao carregar");
        await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
        expect(await screen.findByText("68%")).toBeInTheDocument();
        expect(obterProgressoLocalMock).toHaveBeenCalledTimes(2);
    });

    it("trata ausência de marcos e recarrega após alteração", async () => {
        obterProgressoLocalMock.mockResolvedValue({
            ...dados,
            progresso: 0,
            total_marcos: 0,
            concluidos: 0,
            em_andamento: 0,
            nao_iniciados: 0,
            progresso_por_etapa: [],
        });
        render(<ProgressOverview localId={42} />);

        expect(await screen.findByText(/ainda não há marcos aplicáveis/i)).toBeInTheDocument();
        act(() => window.dispatchEvent(new Event(PROGRESS_UPDATED_EVENT)));
        expect(obterProgressoLocalMock).toHaveBeenCalledTimes(2);
    });
});
