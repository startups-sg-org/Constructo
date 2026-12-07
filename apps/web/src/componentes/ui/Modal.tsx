import {
    useEffect,
    useId,
    useRef,
    type MouseEvent,
    type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "../../utils/classes";

export type ModalSize = "sm" | "md" | "lg" | "xl";

export type ModalProps = {
    isOpen: boolean;
    onClose: () => void;
    title: ReactNode;
    subtitle?: ReactNode;
    description?: ReactNode;
    size?: ModalSize;
    closeOnBackdropClick?: boolean;
    isDismissDisabled?: boolean;
    footer?: ReactNode;
    className?: string;
    children: ReactNode;
};

const sizeClasses: Record<ModalSize, string> = {
    sm: "max-w-md",
    md: "max-w-lg",
    lg: "max-w-2xl",
    xl: "max-w-5xl",
};

const focusableSelector =
    'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function Modal({
    isOpen,
    onClose,
    title,
    subtitle,
    description,
    size = "md",
    closeOnBackdropClick = true,
    isDismissDisabled = false,
    footer,
    className,
    children,
}: ModalProps) {
    const titleId = useId();
    const descriptionId = useId();
    const dialogRef = useRef<HTMLElement>(null);
    const onCloseRef = useRef(onClose);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        if (!isOpen) return;

        const previousFocus =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const dialogEl = dialogRef.current;
        if (dialogEl) {
            const firstFocusable = dialogEl.querySelector<HTMLElement>(focusableSelector);
            if (firstFocusable) {
                firstFocusable.focus();
            } else {
                dialogEl.focus();
            }
        }

        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") {
                if (!isDismissDisabled) {
                    event.preventDefault();
                    onCloseRef.current();
                }
                return;
            }

            if (event.key === "Tab" && dialogRef.current) {
                const focusables = Array.from(
                    dialogRef.current.querySelectorAll<HTMLElement>(focusableSelector),
                ).filter((el) => el.offsetParent !== null || el === document.activeElement);

                if (focusables.length === 0) {
                    event.preventDefault();
                    return;
                }

                const first = focusables[0];
                const last = focusables[focusables.length - 1];

                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
        }

        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = previousOverflow;
            if (previousFocus && document.contains(previousFocus)) {
                previousFocus.focus();
            }
        };
    }, [isDismissDisabled, isOpen]);

    if (!isOpen) return null;

    function handleBackdropMouseDown(event: MouseEvent<HTMLDivElement>) {
        if (
            closeOnBackdropClick &&
            !isDismissDisabled &&
            event.target === event.currentTarget
        ) {
            onClose();
        }
    }

    const content = (
        <div
            className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="presentation"
            onMouseDown={handleBackdropMouseDown}
        >
            <section
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={description ? descriptionId : undefined}
                tabIndex={-1}
                className={cn(
                    "grid max-h-[90vh] w-full gap-4 overflow-y-auto rounded-xl border border-border-card bg-card p-5 text-foreground shadow-xl focus:outline-none",
                    sizeClasses[size],
                    className,
                )}
            >
                <header className="flex items-start justify-between gap-4 border-b border-border-muted pb-3">
                    <div className="min-w-0 grid gap-1">
                        {subtitle && (
                            <span className="font-overline text-[11px] font-semibold uppercase tracking-[0.08em] text-brand">
                                {subtitle}
                            </span>
                        )}
                        <h2
                            id={titleId}
                            className="m-0 font-display text-[18px] font-semibold leading-6 text-foreground-strong"
                        >
                            {title}
                        </h2>
                        {description && (
                            <p
                                id={descriptionId}
                                className="m-0 text-[13px] leading-5 text-foreground-muted"
                            >
                                {description}
                            </p>
                        )}
                    </div>
                    <button
                        type="button"
                        aria-label="Fechar janela"
                        disabled={isDismissDisabled}
                        onClick={onClose}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border-control bg-subtle text-foreground-muted transition-colors hover:bg-surface-hover hover:text-foreground-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <i className="bi bi-x-lg text-[13px]" aria-hidden="true" />
                    </button>
                </header>

                <div className="min-w-0">{children}</div>

                {footer && (
                    <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-border-muted pt-3">
                        {footer}
                    </footer>
                )}
            </section>
        </div>
    );

    if (typeof document === "undefined") return content;
    return createPortal(content, document.body);
}
