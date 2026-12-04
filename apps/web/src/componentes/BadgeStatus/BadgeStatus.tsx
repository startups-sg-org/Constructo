import type { ReactNode } from "react";
import { cn } from "../../utils/classes";

export type TomBadgeStatus =
    | "informativo"
    | "alerta"
    | "sucesso"
    | "neutro"
    | "erro";

type BadgeStatusProps = {
    children: ReactNode;
    tom?: TomBadgeStatus;
    className?: string;
};

const estilosTom: Record<TomBadgeStatus, string> = {
    informativo: "border-info-border bg-info-bg text-info",
    alerta: "border-warning-border bg-warning-bg text-warning",
    sucesso: "border-success-border bg-success-bg text-success",
    neutro: "border-border-control bg-subtle text-foreground-muted",
    erro: "border-danger-border bg-danger-bg text-danger",
};

export default function BadgeStatus({
    children,
    tom = "neutro",
    className,
}: BadgeStatusProps) {
    return (
        <span
            className={cn(
                "badge-status",
                `badge-status--${tom}`,
                "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[12px] font-medium leading-4",
                estilosTom[tom],
                className,
            )}
        >
            {children}
        </span>
    );
}
