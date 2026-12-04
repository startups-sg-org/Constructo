import type { ReactNode } from "react";
import { cn } from "../../utils/classes";

export type FormFieldProps = {
    htmlFor: string;
    label?: ReactNode;
    required?: boolean;
    hint?: string;
    error?: string;
    hideLabel?: boolean;
    className?: string;
    children: ReactNode;
};

export default function FormField({
    htmlFor,
    label,
    required = false,
    hint,
    error,
    hideLabel = false,
    className,
    children,
}: FormFieldProps) {
    return (
        <div className={cn("grid min-w-0 gap-1.5", className)}>
            {label && (
                <label
                    htmlFor={htmlFor}
                    className={cn(
                        hideLabel
                            ? "sr-only"
                            : "text-[13px] font-medium leading-4 text-foreground-strong",
                    )}
                >
                    {label}
                    {required && (
                        <span className="ml-1 text-brand" aria-hidden="true">
                            *
                        </span>
                    )}
                </label>
            )}
            {children}
            {error && (
                <p
                    id={`${htmlFor}-error`}
                    className="m-0 text-[12px] leading-4 text-danger"
                    role="alert"
                >
                    {error}
                </p>
            )}
            {hint && (
                <p
                    id={`${htmlFor}-hint`}
                    className="m-0 text-[12px] leading-4 text-foreground-muted"
                >
                    {hint}
                </p>
            )}
        </div>
    );
}
