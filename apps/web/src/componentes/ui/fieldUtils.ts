import { cn } from "../../utils/classes";

export type FieldSize = "sm" | "md";

export const fieldBaseClasses =
    "w-full min-w-0 rounded-md border border-border-control bg-card text-foreground-strong shadow-xs transition-colors placeholder:text-foreground-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger/20 disabled:cursor-not-allowed disabled:border-border-muted disabled:bg-surface-hover disabled:text-foreground-muted";

export const fieldSizeClasses: Record<FieldSize, string> = {
    sm: "min-h-8 px-2.5 py-1.5 text-[12px] leading-4",
    md: "min-h-10 px-3 py-2 text-[14px] leading-5",
};

export function resolveFieldDescribedBy(
    fieldId: string,
    hint?: string,
    error?: string,
    externalDescribedBy?: string,
): string | undefined {
    const ids = [
        externalDescribedBy,
        error ? `${fieldId}-error` : undefined,
        hint ? `${fieldId}-hint` : undefined,
    ].filter(Boolean);

    return ids.length > 0 ? ids.join(" ") : undefined;
}

export function getFieldControlClassName(
    sizeVariant: FieldSize = "md",
    className?: string,
): string {
    return cn(fieldBaseClasses, fieldSizeClasses[sizeVariant], className);
}
