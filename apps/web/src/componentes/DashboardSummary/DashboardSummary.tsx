import type { SVGProps } from "react";
import SummaryCard from "../CardIndicador/CardIndicador";

type IconProps = SVGProps<SVGSVGElement>;

export type DashboardSummaryData = {
    quantidadeDeObras: number;
    obrasEmAndamento: number;
    obrasConcluidas: number;
    usuariosCadastrados: number | null;
};

export type DashboardSummaryProps = {
    dados?: Partial<DashboardSummaryData>;
};

export default function DashboardSummary({
    dados
}: DashboardSummaryProps) {
    const quantidadeDeObras = dados?.quantidadeDeObras ?? 0;
    const obrasEmAndamento = dados?.obrasEmAndamento ?? 0;
    const obrasConcluidas = dados?.obrasConcluidas ?? 0;
    const usuariosCadastrados = dados?.usuariosCadastrados;

    const indicadores = [
        {
            titulo: "Quantidade de obras",
            valor: quantidadeDeObras,
            descricao: quantidadeDeObras === 0 ? "Nenhuma obra cadastrada" : "Obras cadastradas",
            icone: <IconeObras />
        },
        {
            titulo: "Obras em andamento",
            valor: obrasEmAndamento,
            descricao: obrasEmAndamento === 0 ? "Nenhuma obra em execução" : "Obras em execução",
            icone: <IconeEmAndamento />
        },
        {
            titulo: "Obras concluídas",
            valor: obrasConcluidas,
            descricao: obrasConcluidas === 0 ? "Nenhuma obra finalizada" : "Obras finalizadas",
            icone: <IconeConcluidas />
        },
        {
            titulo: "Usuários cadastrados",
            valor: usuariosCadastrados ?? "Restrito a admin",
            descricao: usuariosCadastrados == null ? "Visível apenas para administradores" : "Usuários com acesso",
            icone: <IconeUsuarios />
        }
    ];

    return (
        <section
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            aria-label="Resumo dos indicadores"
        >
            {indicadores.map((indicador) => (
                <SummaryCard key={indicador.titulo} {...indicador} />
            ))}
        </section>
    );
}

function IconeObras(props: IconProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
            <path d="M3 21h18M5 21V9l7-4v16M12 10h7v11" />
            <path d="M8 12h1M8 16h1M15 13h1M15 17h1M10 5V3h4v4" />
        </svg>
    );
}

function IconeEmAndamento(props: IconProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
            <path d="M4 21h16M6 21v-5h12v5M8 16V9h8v7M10 9V5h4v4" />
            <path d="M3 12h18M12 2v3" />
        </svg>
    );
}

function IconeUsuarios(props: IconProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
    );
}

function IconeConcluidas(props: IconProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
            <path d="M20 6 9 17l-5-5" />
        </svg>
    );
}
