import type { SVGProps } from "react";
import type { NavIconKey } from "./navigationItems";

type SidebarNavIconProps = SVGProps<SVGSVGElement> & {
    iconKey: NavIconKey;
};

export default function SidebarNavIcon({ iconKey, ...props }: SidebarNavIconProps) {
    switch (iconKey) {
        case "home":
            return (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
                    <path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9Z" />
                    <path d="M9 21v-8h6v8" />
                </svg>
            );
        case "usuarios":
            return (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
            );
        case "obras":
            return (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
                    <path d="M3 21h18M5 21V9l7-4v16M12 10h7v11" />
                    <path d="M8 12h1M8 16h1M15 13h1M15 17h1" />
                    <path d="M10 5V3h4v4" />
                </svg>
            );
        case "protocolos":
            return (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                    <path d="M14 2v6h6M8 13h8M8 17h5" />
                </svg>
            );
    }
}
