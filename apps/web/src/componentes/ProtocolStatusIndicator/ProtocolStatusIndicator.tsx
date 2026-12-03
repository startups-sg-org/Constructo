import type { EstadoProtocolo } from "../../features/protocolos/protocolos.service";
import { cn } from "../../utils/classes";

type ProtocolStatusIndicatorProps = {
    estado: EstadoProtocolo;
    quantidadeRegistrada: number;
    quantidadeMinima: number;
    pendencias?: string[];
    compacto?: boolean;
};

const rotulos: Record<EstadoProtocolo, string> = {
    SEM_PROTOCOLO: "Sem protocolo",
    INCOMPLETO: "Incompleto",
    COMPLETO: "Completo",
};

const estilosEstado: Record<EstadoProtocolo, string> = {
    SEM_PROTOCOLO: "border-border-control bg-subtle text-foreground-muted",
    INCOMPLETO: "border-warning-border bg-warning-bg text-warning",
    COMPLETO: "border-success-border bg-success-bg text-success",
};

export default function ProtocolStatusIndicator({
    estado,
    quantidadeRegistrada,
    quantidadeMinima,
    pendencias = [],
    compacto = false,
}: ProtocolStatusIndicatorProps) {
    return (
        <div
            className="flex flex-wrap items-center gap-3 rounded-lg border border-border-card bg-card px-4 py-3"
            data-estado={estado}
        >
            <span
                className={cn(
                    "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-semibold",
                    estilosEstado[estado],
                )}
            >
                {rotulos[estado]}
            </span>
            {estado !== "SEM_PROTOCOLO" && (
                <span className="font-mono text-[13px] text-foreground-strong">
                    {quantidadeRegistrada} / {quantidadeMinima} evidências
                </span>
            )}
            {!compacto && pendencias.length > 0 && (
                <details className="w-full border-t border-border-muted pt-2 text-[13px] text-foreground-muted">
                    <summary className="cursor-pointer font-medium text-foreground-strong">
                        {pendencias.length} pendência(s)
                    </summary>
                    <ul className="mt-2 grid list-disc gap-1 pl-5">
                        {pendencias.map((pendencia) => <li key={pendencia}>{pendencia}</li>)}
                    </ul>
                </details>
            )}
        </div>
    );
}

