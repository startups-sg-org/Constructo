import type { ButtonHTMLAttributes, ReactNode } from "react";
import Button from "../ui/Button";

type BotaoAutenticacaoProps = ButtonHTMLAttributes<HTMLButtonElement> & {
    carregando?: boolean;
    children: ReactNode;
    textoCarregando: string;
};

export default function BotaoAutenticacao({
    carregando = false,
    children,
    textoCarregando,
    className,
    disabled,
    type = "submit",
    ...props
}: BotaoAutenticacaoProps) {
    return (
        <Button
            type={type}
            variant="primary"
            size="lg"
            fullWidth
            isLoading={carregando}
            loadingText={textoCarregando}
            disabled={disabled}
            className={className}
            rightIcon={
                <svg className="h-4 w-4 fill-none stroke-current stroke-2" viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M4 10h12M11 5l5 5-5 5" />
                </svg>
            }
            {...props}
        >
            {children}
        </Button>
    );
}
