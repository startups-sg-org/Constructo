import type { EstadoProtocolo } from "../../features/protocolos/protocolos.service";
import "./ProtocolStatusIndicator.css";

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

export default function ProtocolStatusIndicator({
    estado,
    quantidadeRegistrada,
    quantidadeMinima,
    pendencias = [],
    compacto = false,
}: ProtocolStatusIndicatorProps) {
    return (
        <div
            className={`protocol-status protocol-status--${estado.toLowerCase()}`}
            data-estado={estado}
        >
            <span className="protocol-status__badge">{rotulos[estado]}</span>
            {estado !== "SEM_PROTOCOLO" && (
                <span className="protocol-status__quantidade">
                    {quantidadeRegistrada} / {quantidadeMinima} evidências
                </span>
            )}
            {!compacto && pendencias.length > 0 && (
                <details className="protocol-status__pendencias">
                    <summary>{pendencias.length} pendência(s)</summary>
                    <ul>
                        {pendencias.map((pendencia) => <li key={pendencia}>{pendencia}</li>)}
                    </ul>
                </details>
            )}
        </div>
    );
}

