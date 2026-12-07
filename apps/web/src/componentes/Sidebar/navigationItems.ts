export type NavIconKey = "home" | "usuarios" | "obras" | "protocolos";

export type ItemNavegacao = {
    rotulo: string;
    rota: string;
    iconeKey: NavIconKey;
    exato?: boolean;
};

export const itensNavegacao: ItemNavegacao[] = [
    { rotulo: "Home", rota: "/admin", iconeKey: "home", exato: true },
    { rotulo: "Usuários", rota: "/admin/usuarios", iconeKey: "usuarios" },
    { rotulo: "Empreendimentos", rota: "/admin/obras", iconeKey: "obras" },
    { rotulo: "Protocolos", rota: "/admin/protocolos", iconeKey: "protocolos" },
];

export function obterItensNavegacaoVisiveis(papel?: string | null): ItemNavegacao[] {
    return itensNavegacao.filter(
        (item) => papel === "ADMIN" || item.rota !== "/admin/usuarios",
    );
}
