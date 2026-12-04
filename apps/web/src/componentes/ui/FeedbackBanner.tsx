import type { ReactNode } from "react";
import { cn } from "../../utils/classes";

export type FeedbackVariant = "success" | "error" | "warning" | "info";

export type FeedbackBannerProps = {
    variant: FeedbackVariant;
    title?: string;
    message?: ReactNode;
    children?: ReactNode;
    action?: ReactNode;
    onDismiss?: () => void;
    className?: string;
};

const variantStyles: Record<FeedbackVariant, { container: string; icon: string }> = {
    success: {
        container: "border-success-border bg-success-bg text-success",
        icon: "bi-check-circle",
    },
    error: {
        container: "border-danger-border bg-danger-bg text-danger",
        icon: "bi-exclamation-octagon",
    },
    warning: {
        container: "border-warning-border bg-warning-bg text-warning",
        icon: "bi-exclamation-triangle",
    },
    info: {
        container: "border-info-border bg-info-bg text-info",
        icon: "bi-info-circle",
    },
};

export default function FeedbackBanner({
    variant,
    title,
    message,
    children,
    action,
    onDismiss,
    className,
}: FeedbackBannerProps) {
    const styles = variantStyles[variant];
    const role = variant === "error" || variant === "warning" ? "alert" : "status";
    const content = children ?? message;

    return (
        <div
            role={role}
            className={cn(
                "flex items-start justify-between gap-3 rounded-md border px-3.5 py-2.5 text-[13px] leading-5",
                styles.container,
                className,
            )}
        >
            <div className="flex min-w-0 items-start gap-2.5">
                <i className={cn("bi mt-0.5 shrink-0 text-[15px]", styles.icon)} aria-hidden="true" />
                <div className="min-w-0 grid gap-0.5">
                    {title && <strong className="font-semibold">{title}</strong>}
                    {content && <div className="break-words">{content}</div>}
                </div>
            </div>
            {(action || onDismiss) && (
                <div className="flex shrink-0 items-center gap-2">
                    {action}
                    {onDismiss && (
                        <button
                            type="button"
                            onClick={onDismiss}
                            aria-label="Dispensar aviso"
                            className="inline-flex h-7 w-7 items-center justify-center rounded text-current opacity-75 transition-opacity hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current"
                        >
                            <i className="bi bi-x-lg text-[12px]" aria-hidden="true" />
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
