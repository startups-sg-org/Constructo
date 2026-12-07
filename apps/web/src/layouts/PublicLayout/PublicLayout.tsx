import { useState } from "react";
import { Outlet } from "react-router-dom";

import Footer from "../../componentes/Footer/Footer";
import NavbarPublica from "../../componentes/NavbarPublica/NavbarPublica";
import { useTemaPublico, type TemaPublico } from "../../features/tema/useTemaPublico";
import ModalSolicitarDemo from "../../pages/Home/components/ModalSolicitarDemo";

export type { TemaPublico };

export type PublicLayoutContext = {
    abrirModalDemo: (opcoes?: { empreendimentoId?: number; empreendimentoNome?: string }) => void;
    tema: TemaPublico;
    alternarTema: () => void;
};

export default function PublicLayout() {
    const [demoAberto, setDemoAberto] = useState(false);
    const { tema, alternarTema } = useTemaPublico();
    const [contextoObra, setContextoObra] = useState<{
        empreendimentoId?: number | null;
        empreendimentoNome?: string | null;
    }>({});

    function abrirModalDemo(opcoes?: {
        empreendimentoId?: number;
        empreendimentoNome?: string;
    }) {
        setContextoObra({
            empreendimentoId: opcoes?.empreendimentoId ?? null,
            empreendimentoNome: opcoes?.empreendimentoNome ?? null,
        });
        setDemoAberto(true);
    }

    return (
        <div
            data-public-theme={tema}
            className="tema-publico layout-publico flex min-h-dvh min-w-0 flex-col overflow-x-clip bg-[var(--lp-bg-primary)] font-[var(--font-luxury-sans)] text-[var(--lp-text-primary)] transition-colors duration-200"
        >
            <NavbarPublica
                tema={tema}
                onAlternarTema={alternarTema}
                onAbrirDemo={() => abrirModalDemo()}
            />
            <div className="layout-publico__conteudo flex min-w-0 flex-1 flex-col [&>*]:w-full">
                <Outlet
                    context={{ abrirModalDemo, tema, alternarTema } satisfies PublicLayoutContext}
                />
            </div>
            <Footer />
            <ModalSolicitarDemo
                aberto={demoAberto}
                empreendimentoId={contextoObra.empreendimentoId}
                empreendimentoNome={contextoObra.empreendimentoNome}
                onFechar={() => setDemoAberto(false)}
            />
        </div>
    );
}
