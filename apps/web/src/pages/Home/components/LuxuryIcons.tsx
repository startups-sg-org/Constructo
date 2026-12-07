import type { SVGProps } from "react";
import { LogoConstructo } from "../../../componentes/LogoConstructo/LogoConstructo";

type IconProps = SVGProps<SVGSVGElement>;

export function LogoArquitetonicaDourada({ className = "h-8 w-8", ...props }: IconProps) {
    return (
        <LogoConstructo
            className={`text-[var(--lp-gold)] ${className}`}
            topoClassName="text-[var(--lp-gold-hover)]"
            {...props}
        />
    );
}

export function IconePinDourado(props: IconProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21Z"
            />
            <circle cx="12" cy="9.5" r="2.5" />
        </svg>
    );
}

export function IconePredioDourado(props: IconProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-4h6v4M9 9h.01M15 9h.01M9 13h.01M15 13h.01"
            />
        </svg>
    );
}

export function IconeCamadasDourado(props: IconProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m12 3 9 4.5-9 4.5-9-4.5L12 3Zm-9 9 9 4.5 9-4.5M3 16.5 12 21l9-4.5"
            />
        </svg>
    );
}

export function IconeUnidadesDourado(props: IconProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 4h16v16H4V4Zm0 8h10M10 4v16"
            />
        </svg>
    );
}

export function IconeReguaDourado(props: IconProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 16 16 4l4 4L8 20H4v-4ZM13 7l2 2M10 10l2 2M7 13l2 2"
            />
        </svg>
    );
}

export function IconeEscudoCheckDourado(props: IconProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 3 5 6v6c0 5 3.1 8.5 7 9.9 3.9-1.4 7-4.9 7-9.9V6l-7-3Z"
            />
            <path strokeLinecap="round" strokeLinejoin="round" d="m9 12 2 2 4-4" />
        </svg>
    );
}

export function IconeBuscaDourado(props: IconProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
            <circle cx="11" cy="11" r="7" />
            <path strokeLinecap="round" d="m20 20-3.5-3.5" />
        </svg>
    );
}

export function IconeAvancoDourado(props: IconProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h16M7 15v-4m5 4V7m5 8V9" />
        </svg>
    );
}

export function IconeVitrineDourado(props: IconProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
            <rect x="3" y="4" width="18" height="14" rx="2" />
            <path strokeLinecap="round" d="M8 21h8M12 18v3M7 13l3-3 3 2 4-4" />
        </svg>
    );
}

export function IconeMedicoesDourado(props: IconProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 3h6l4 4v14H5V3h4Zm0 0v4h6V3M8 12h8M8 16h5"
            />
        </svg>
    );
}

export function IconeDreDourado(props: IconProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 3v18h18" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M7 15l4-4 4 2 5-6" />
        </svg>
    );
}

export function IconeRastreabilidadeDourado(props: IconProps) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 7h4l2-2h4l2 2h4v12H4V7Z"
            />
            <circle cx="12" cy="13" r="3" />
        </svg>
    );
}
