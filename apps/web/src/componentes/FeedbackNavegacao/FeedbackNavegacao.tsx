import { Outlet, useFetchers, useNavigation } from "react-router-dom";

export default function FeedbackNavegacao() {
    const navigation = useNavigation();
    const fetchers = useFetchers();
    const fetcherEnviando = fetchers.some((fetcher) => fetcher.state === "submitting");
    const fetcherCarregando = fetchers.some((fetcher) => fetcher.state === "loading");
    const fetcherEmAndamento = fetcherEnviando || fetcherCarregando;
    const emAndamento = navigation.state !== "idle" || fetcherEmAndamento;

    let mensagem = fetcherEnviando
        ? "Enviando dados..."
        : "Concluindo operação...";

    if (navigation.state === "submitting") {
        mensagem = "Enviando dados...";
    } else if (navigation.state === "loading") {
        mensagem = navigation.formData
            ? "Concluindo operação..."
            : "Carregando página...";
    }

    return (
        <>
            {emAndamento && <IndicadorCarregamento mensagem={mensagem} />}
            <Outlet />
        </>
    );
}

function IndicadorCarregamento({ mensagem }: { mensagem: string }) {
    return (
        <div
            className="pointer-events-none fixed inset-x-0 top-0 z-50"
            role="status"
            aria-live="polite"
            aria-atomic="true"
        >
            <span className="block h-1 w-full animate-pulse bg-brand" aria-hidden="true" />
            <span className="fixed bottom-4 right-4 inline-flex items-center gap-2 rounded-lg border border-border-card bg-card px-3.5 py-2 text-[13px] font-medium text-foreground-strong shadow-lg">
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-brand/30 border-t-brand" aria-hidden="true" />
                <span>{mensagem}</span>
            </span>
        </div>
    );
}
