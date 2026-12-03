import type { ReactNode } from "react";
import Button from "./Button";
import Modal from "./Modal";

export type ConfirmDialogProps = {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void | Promise<void>;
    title: string;
    description: ReactNode;
    confirmLabel?: string;
    cancelLabel?: string;
    variant?: "danger" | "primary";
    isLoading?: boolean;
};

export default function ConfirmDialog({
    isOpen,
    onClose,
    onConfirm,
    title,
    description,
    confirmLabel = "Confirmar",
    cancelLabel = "Cancelar",
    variant = "danger",
    isLoading = false,
}: ConfirmDialogProps) {
    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={title}
            size="sm"
            isDismissDisabled={isLoading}
            footer={
                <>
                    <Button
                        variant="secondary"
                        onClick={onClose}
                        disabled={isLoading}
                    >
                        {cancelLabel}
                    </Button>
                    <Button
                        variant={variant}
                        isLoading={isLoading}
                        onClick={() => void onConfirm()}
                    >
                        {confirmLabel}
                    </Button>
                </>
            }
        >
            <div className="text-[14px] leading-6 text-foreground">
                {description}
            </div>
        </Modal>
    );
}
