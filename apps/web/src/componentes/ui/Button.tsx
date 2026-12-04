import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "../../utils/classes";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
    size?: ButtonSize;
    isLoading?: boolean;
    loadingText?: string;
    leftIcon?: ReactNode;
    rightIcon?: ReactNode;
    fullWidth?: boolean;
};

const variantClasses: Record<ButtonVariant, string> = {
    primary:
        "border border-brand bg-brand text-white shadow-xs hover:border-brand-hover hover:bg-brand-hover",
    secondary:
        "border border-border-control bg-card text-foreground-strong hover:border-border-strong hover:bg-surface-hover",
    ghost:
        "border border-transparent bg-transparent text-foreground hover:bg-surface-hover hover:text-foreground-strong",
    danger:
        "border border-danger-border bg-danger-bg text-danger hover:border-danger hover:bg-danger hover:text-white",
};

const sizeClasses: Record<ButtonSize, string> = {
    sm: "min-h-8 px-2.5 py-1 text-[12px] gap-1.5 rounded-md",
    md: "min-h-10 px-4 py-2 text-[14px] gap-2 rounded-md",
    lg: "min-h-11 px-5 py-2.5 text-[15px] gap-2 rounded-lg",
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
    {
        variant = "primary",
        size = "md",
        isLoading = false,
        loadingText,
        leftIcon,
        rightIcon,
        fullWidth = false,
        disabled,
        type = "button",
        className,
        children,
        ...props
    },
    ref,
) {
    const isDisabled = Boolean(disabled || isLoading);

    return (
        <button
            ref={ref}
            type={type}
            disabled={isDisabled}
            aria-busy={isLoading || undefined}
            className={cn(
                "inline-flex items-center justify-center font-medium transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                "disabled:cursor-not-allowed disabled:opacity-60",
                variantClasses[variant],
                sizeClasses[size],
                fullWidth && "w-full",
                className,
            )}
            {...props}
        >
            {isLoading ? (
                <svg
                    className="h-4 w-4 shrink-0 animate-spin"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                >
                    <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="3"
                    />
                    <path
                        className="opacity-85"
                        fill="currentColor"
                        d="M4 12a8 8 0 0 1 8-8v3a5 5 0 0 0-5 5H4Z"
                    />
                </svg>
            ) : (
                leftIcon && (
                    <span className="inline-flex shrink-0 items-center" aria-hidden="true">
                        {leftIcon}
                    </span>
                )
            )}
            <span>{isLoading && loadingText ? loadingText : children}</span>
            {!isLoading && rightIcon && (
                <span className="inline-flex shrink-0 items-center" aria-hidden="true">
                    {rightIcon}
                </span>
            )}
        </button>
    );
});

export default Button;
