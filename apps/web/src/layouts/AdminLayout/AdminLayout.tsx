import { useState } from "react";
import { Outlet } from "react-router-dom";
import AdminContent from "../../componentes/AdminContent/AdminContent";
import Navbar from "../../componentes/Navbar/Navbar";
import MobileDrawer from "../../componentes/Sidebar/MobileDrawer";
import Sidebar from "../../componentes/Sidebar/Sidebar";
import { useTemaPublico } from "../../features/tema/useTemaPublico";

export default function AdminLayout() {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const { tema, alternarTema } = useTemaPublico();

    return (
        <div
            data-public-theme={tema}
            className="tema-publico layout-admin flex min-h-dvh w-full items-start bg-[var(--lp-bg-secondary)] font-[var(--font-luxury-sans)] text-[var(--lp-text-primary)] transition-colors duration-200"
        >
            <Sidebar />
            <MobileDrawer
                isOpen={mobileMenuOpen}
                onClose={() => setMobileMenuOpen(false)}
                tema={tema}
            />
            <div className="layout-admin__principal flex min-h-dvh min-w-0 flex-1 flex-col items-start self-stretch bg-[var(--lp-bg-secondary)]">
                <Navbar
                    mobileMenuOpen={mobileMenuOpen}
                    onOpenMobileMenu={() => setMobileMenuOpen(true)}
                    tema={tema}
                    onAlternarTema={alternarTema}
                />
                <AdminContent>
                    <Outlet />
                </AdminContent>
            </div>
        </div>
    );
}
