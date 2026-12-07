import { useEffect, useState } from "react";

export type TemaPublico = "dark" | "light";

export const STORAGE_TEMA_PUBLICO_KEY = "constructo-public-theme";

/** Lê a preferência de tema salva, assumindo modo claro como padrão inicial. */
export function lerTemaPublicoInicial(): TemaPublico {
    if (typeof window === "undefined") return "light";
    try {
        const salvo = window.localStorage.getItem(STORAGE_TEMA_PUBLICO_KEY);
        return salvo === "dark" ? "dark" : "light";
    } catch {
        return "light";
    }
}

/** Gerencia e persiste o tema claro/escuro nas páginas públicas e de autenticação. */
export function useTemaPublico() {
    const [tema, setTema] = useState<TemaPublico>(lerTemaPublicoInicial);

    useEffect(() => {
        try {
            window.localStorage.setItem(STORAGE_TEMA_PUBLICO_KEY, tema);
        } catch {
            // Ignora erro caso localStorage não esteja disponível
        }
    }, [tema]);

    function alternarTema() {
        setTema((atual) => (atual === "dark" ? "light" : "dark"));
    }

    return { tema, alternarTema };
}
