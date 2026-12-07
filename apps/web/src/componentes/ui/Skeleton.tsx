import { cn } from "../../utils/classes";

export type SkeletonProps = {
    className?: string;
};

export function Skeleton({ className }: SkeletonProps) {
    return (
        <div
            aria-hidden="true"
            className={cn("animate-pulse rounded bg-surface-hover", className)}
        />
    );
}

export function SkeletonTable({
    rows = 4,
    cols = 5,
    label = "Carregando tabela...",
}: {
    rows?: number;
    cols?: number;
    label?: string;
}) {
    return (
        <div
            role="status"
            aria-label={label}
            className="grid gap-2.5 rounded-lg border border-border-muted bg-card p-4"
        >
            <span className="sr-only">{label}</span>
            <div
                className="grid gap-3 border-b border-border-muted pb-2.5"
                style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            >
                {Array.from({ length: cols }, (_, colIndex) => (
                    <Skeleton key={colIndex} className="h-3.5 w-3/4" />
                ))}
            </div>
            {Array.from({ length: rows }, (_, rowIndex) => (
                <div
                    key={rowIndex}
                    className="grid gap-3 py-1.5"
                    style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
                >
                    {Array.from({ length: cols }, (_, colIndex) => (
                        <Skeleton key={colIndex} className="h-4 w-full" />
                    ))}
                </div>
            ))}
        </div>
    );
}

export function SkeletonCard({
    lines = 3,
    label = "Carregando informações...",
}: {
    lines?: number;
    label?: string;
}) {
    return (
        <div
            role="status"
            aria-label={label}
            className="grid gap-3 rounded-lg border border-border-card bg-card p-4"
        >
            <span className="sr-only">{label}</span>
            <Skeleton className="h-5 w-1/3" />
            {Array.from({ length: lines }, (_, index) => (
                <Skeleton
                    key={index}
                    className={cn("h-3.5", index === lines - 1 ? "w-2/3" : "w-full")}
                />
            ))}
        </div>
    );
}
