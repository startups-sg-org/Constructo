import type { ReactNode } from "react";
import EstadoVazio from "../EstadoVazio/EstadoVazio";
import Button from "./Button";
import FeedbackBanner from "./FeedbackBanner";
import { SkeletonCard } from "./Skeleton";

export type DataStateProps = {
    isLoading?: boolean;
    error?: string | null;
    isEmpty?: boolean;
    onRetry?: () => void;
    loadingFallback?: ReactNode;
    emptyTitle?: string;
    emptyDescription?: string;
    emptyIcon?: ReactNode;
    emptyFallback?: ReactNode;
    children: ReactNode;
};

export default function DataState({
    isLoading = false,
    error = null,
    isEmpty = false,
    onRetry,
    loadingFallback,
    emptyTitle = "Nenhum registro encontrado",
    emptyDescription,
    emptyIcon,
    emptyFallback,
    children,
}: DataStateProps) {
    if (isLoading) {
        return <>{loadingFallback ?? <SkeletonCard />}</>;
    }

    if (error) {
        return (
            <FeedbackBanner
                variant="error"
                title="Não foi possível carregar os dados"
                message={error}
                action={
                    onRetry && (
                        <Button variant="secondary" size="sm" onClick={onRetry}>
                            Tentar novamente
                        </Button>
                    )
                }
            />
        );
    }

    if (isEmpty) {
        if (emptyFallback) return <>{emptyFallback}</>;
        return (
            <EstadoVazio
                titulo={emptyTitle}
                descricao={emptyDescription}
                icone={emptyIcon}
            />
        );
    }

    return <>{children}</>;
}
