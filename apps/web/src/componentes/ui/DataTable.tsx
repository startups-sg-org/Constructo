import type { ReactNode } from "react";
import { cn } from "../../utils/classes";

export type DataTableColumn<T> = {
    key: string;
    header: ReactNode;
    cell: (row: T, index: number) => ReactNode;
    headerClassName?: string;
    cellClassName?: string;
};

export type DataTableProps<T> = {
    data: T[];
    columns: DataTableColumn<T>[];
    getRowKey: (row: T, index: number) => string | number;
    caption?: string;
    emptyState?: ReactNode;
    className?: string;
    tableClassName?: string;
};

export default function DataTable<T>({
    data,
    columns,
    getRowKey,
    caption,
    emptyState,
    className,
    tableClassName,
}: DataTableProps<T>) {
    if (data.length === 0 && emptyState) {
        return <>{emptyState}</>;
    }

    return (
        <div
            className={cn(
                "w-full overflow-x-auto rounded-lg border border-border-card bg-card shadow-[0_2px_8px_rgb(15_42_39_/_4%)]",
                className,
            )}
        >
            <table className={cn("w-full border-collapse text-left text-[13px]", tableClassName)}>
                {caption && <caption className="sr-only">{caption}</caption>}
                <thead>
                    <tr className="border-b border-border-muted bg-subtle">
                        {columns.map((column) => (
                            <th
                                key={column.key}
                                scope="col"
                                className={cn(
                                    "whitespace-nowrap px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-foreground-muted",
                                    column.headerClassName,
                                )}
                            >
                                {column.header}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-border-muted">
                    {data.map((row, rowIndex) => (
                        <tr
                            key={getRowKey(row, rowIndex)}
                            className="transition-colors hover:bg-surface-hover/50"
                        >
                            {columns.map((column) => (
                                <td
                                    key={column.key}
                                    className={cn(
                                        "px-3.5 py-3 align-middle text-foreground",
                                        column.cellClassName,
                                    )}
                                >
                                    {column.cell(row, rowIndex)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
