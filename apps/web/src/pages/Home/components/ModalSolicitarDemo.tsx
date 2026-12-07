import { type FormEvent, useEffect, useState } from "react";
import { registrarLeadConstrutora } from "../../../features/vitrine/vitrine.service";
import { ApiError } from "../../../services/api";

interface ModalSolicitarDemoProps {
    aberto: boolean;
    onFechar: () => void;
    empreendimentoId?: number | null;
    empreendimentoNome?: string | null;
}

const INPUT_CLASS =
    "!min-h-[44px] w-full !rounded-xl !border !border-[var(--lp-border)] !bg-[var(--lp-surface-muted)] !px-3.5 !py-2.5 text-sm text-[var(--lp-text-primary)] placeholder:text-[var(--lp-text-subtle)] !shadow-none transition-colors focus:!border-[var(--lp-gold)] focus:!outline-none focus:!ring-2 focus:!ring-[var(--lp-gold)]/20";

export default function ModalSolicitarDemo({
    aberto,
    onFechar,
    empreendimentoId = null,
    empreendimentoNome = null,
}: ModalSolicitarDemoProps) {
    if (!aberto) return null;

    return (
        <ModalSolicitarDemoConteudo
            key={`${empreendimentoId ?? "geral"}-${empreendimentoNome ?? "sem-obra"}`}
            onFechar={onFechar}
            empreendimentoId={empreendimentoId}
            empreendimentoNome={empreendimentoNome}
        />
    );
}

function ModalSolicitarDemoConteudo({
    onFechar,
    empreendimentoId = null,
    empreendimentoNome = null,
}: Omit<ModalSolicitarDemoProps, "aberto">) {
    const [nome, setNome] = useState("");
    const [empresa, setEmpresa] = useState("");
    const [email, setEmail] = useState("");
    const [telefone, setTelefone] = useState("");
    const [quantidadeObras, setQuantidadeObras] = useState("1 a 3 obras");
    const [mensagem, setMensagem] = useState(() =>
        empreendimentoNome
            ? `Interesse comercial no empreendimento ${empreendimentoNome}.`
            : "",
    );
    const [enviando, setEnviando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);
    const [enviado, setEnviado] = useState(false);

    useEffect(() => {
        function onKeyDown(e: KeyboardEvent) {
            if (e.key === "Escape") onFechar();
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [onFechar]);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setErro(null);
        if (!nome.trim() || !empresa.trim() || !email.trim()) {
            setErro(
                "Preencha o nome do responsável, construtora/incorporadora e e-mail corporativo.",
            );
            return;
        }

        const resumoObras = `Obras ativas: ${quantidadeObras}`;
        const textoFinal = mensagem.trim()
            ? `${resumoObras} — ${mensagem.trim()}`
            : resumoObras;

        setEnviando(true);
        try {
            await registrarLeadConstrutora({
                nome: nome.trim(),
                empresa: empresa.trim(),
                email: email.trim(),
                telefone: telefone.trim() || null,
                empreendimento_id: empreendimentoId,
                mensagem: textoFinal,
            });
            setEnviado(true);
            setNome("");
            setEmpresa("");
            setEmail("");
            setTelefone("");
        } catch (err) {
            setErro(
                err instanceof ApiError && err.message
                    ? err.message
                    : "Não foi possível enviar sua solicitação. Tente novamente.",
            );
        } finally {
            setEnviando(false);
        }
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--lp-backdrop)] p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-demo-titulo"
            onClick={(e) => {
                if (e.target === e.currentTarget) onFechar();
            }}
        >
            <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-6 shadow-[var(--lp-dropdown-shadow)] sm:p-8">
                <div className="flex items-start justify-between gap-4 border-b border-[var(--lp-border)] pb-5">
                    <div>
                        <p className="text-xs font-medium text-[var(--lp-gold-text)]">
                            {empreendimentoNome
                                ? "Contato comercial"
                                : "Para construtoras e incorporadoras"}
                        </p>
                        <h2
                            id="modal-demo-titulo"
                            className="mt-1.5 font-[var(--font-luxury-display)] text-xl font-semibold tracking-[-0.015em] text-[var(--lp-text-primary)] sm:text-2xl"
                        >
                            {empreendimentoNome
                                ? `Interesse: ${empreendimentoNome}`
                                : "Agendar Apresentação"}
                        </h2>
                        <p className="mt-1.5 text-sm text-[var(--lp-text-muted)]">
                            {empreendimentoNome
                                ? "Envie seus dados para receber informações comerciais diretamente da construtora."
                                : "Conheça como organizar empreendimentos, contratos, medições, evidências e o acompanhamento de seus clientes."}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onFechar}
                        aria-label="Fechar janela de contato"
                        className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] text-[var(--lp-text-muted)] transition-colors hover:border-[var(--lp-gold)] hover:text-[var(--lp-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)]"
                    >
                        ✕
                    </button>
                </div>

                {enviado ? (
                    <div className="mt-6 rounded-xl border border-[var(--lp-gold)]/35 bg-[var(--lp-surface-muted)] p-6 text-center">
                        <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--lp-gold)]/40 bg-[var(--lp-gold)]/10 text-lg text-[var(--lp-gold-text)]">
                            ✓
                        </div>
                        <h3 className="mt-4 font-[var(--font-luxury-display)] text-lg font-semibold text-[var(--lp-text-primary)]">
                            Solicitação registrada com sucesso
                        </h3>
                        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--lp-text-muted)]">
                            Nossa equipe comercial recebeu seus dados e entrará em contato
                            para agendar a apresentação executiva.
                        </p>
                        <button
                            type="button"
                            onClick={onFechar}
                            className="mt-6 cursor-pointer rounded-xl bg-[var(--lp-gold)] px-6 py-2.5 text-sm font-semibold text-[var(--lp-btn-gold-text)] transition-colors hover:bg-[var(--lp-gold-hover)]"
                        >
                            Concluir
                        </button>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
                        {erro ? (
                            <div
                                role="alert"
                                className="rounded-xl border border-[var(--lp-danger-border)] bg-[var(--lp-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--lp-danger-text)]"
                            >
                                {erro}
                            </div>
                        ) : null}

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label
                                    htmlFor="lead-nome"
                                    className="mb-1.5 block text-xs font-medium text-[var(--lp-text-body)]"
                                >
                                    Nome do Responsável *
                                </label>
                                <input
                                    id="lead-nome"
                                    type="text"
                                    required
                                    value={nome}
                                    onChange={(e) => setNome(e.target.value)}
                                    placeholder="Ex: Marina Albuquerque"
                                    className={INPUT_CLASS}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="lead-empresa"
                                    className="mb-1.5 block text-xs font-medium text-[var(--lp-text-body)]"
                                >
                                    Construtora / Incorporadora *
                                </label>
                                <input
                                    id="lead-empresa"
                                    type="text"
                                    required
                                    value={empresa}
                                    onChange={(e) => setEmpresa(e.target.value)}
                                    placeholder="Ex: Incorporadora Vértice"
                                    className={INPUT_CLASS}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label
                                    htmlFor="lead-email"
                                    className="mb-1.5 block text-xs font-medium text-[var(--lp-text-body)]"
                                >
                                    E-mail Corporativo *
                                </label>
                                <input
                                    id="lead-email"
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="diretoria@construtora.com.br"
                                    className={INPUT_CLASS}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="lead-telefone"
                                    className="mb-1.5 block text-xs font-medium text-[var(--lp-text-body)]"
                                >
                                    Telefone / WhatsApp
                                </label>
                                <input
                                    id="lead-telefone"
                                    type="tel"
                                    value={telefone}
                                    onChange={(e) => setTelefone(e.target.value)}
                                    placeholder="(63) 99999-0000"
                                    className={INPUT_CLASS}
                                />
                            </div>
                        </div>

                        <div>
                            <label
                                htmlFor="lead-qtd-obras"
                                className="mb-1.5 block text-xs font-medium text-[var(--lp-text-body)]"
                            >
                                Quantidade de Obras Ativas
                            </label>
                            <select
                                id="lead-qtd-obras"
                                value={quantidadeObras}
                                onChange={(e) => setQuantidadeObras(e.target.value)}
                                className={`${INPUT_CLASS} cursor-pointer`}
                            >
                                <option
                                    value="1 a 3 obras"
                                    className="bg-[var(--lp-surface)] text-[var(--lp-text-primary)]"
                                >
                                    1 a 3 obras
                                </option>
                                <option
                                    value="4 a 10 obras"
                                    className="bg-[var(--lp-surface)] text-[var(--lp-text-primary)]"
                                >
                                    4 a 10 obras
                                </option>
                                <option
                                    value="11 a 25 obras"
                                    className="bg-[var(--lp-surface)] text-[var(--lp-text-primary)]"
                                >
                                    11 a 25 obras
                                </option>
                                <option
                                    value="Acima de 25 obras"
                                    className="bg-[var(--lp-surface)] text-[var(--lp-text-primary)]"
                                >
                                    Acima de 25 obras
                                </option>
                            </select>
                        </div>

                        <div>
                            <label
                                htmlFor="lead-mensagem"
                                className="mb-1.5 block text-xs font-medium text-[var(--lp-text-body)]"
                            >
                                Observações (opcional)
                            </label>
                            <textarea
                                id="lead-mensagem"
                                rows={3}
                                value={mensagem}
                                onChange={(e) => setMensagem(e.target.value)}
                                placeholder="Objetivos de governança, estágio atual das obras ou interesse específico..."
                                className={`${INPUT_CLASS} !min-h-[88px] resize-y`}
                            />
                        </div>

                        <div className="flex flex-col-reverse gap-3 border-t border-[var(--lp-border)] pt-5 sm:flex-row sm:justify-end">
                            <button
                                type="button"
                                onClick={onFechar}
                                className="cursor-pointer rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] px-5 py-2.5 text-sm font-medium text-[var(--lp-text-muted)] transition-colors hover:border-[var(--lp-gold)]/60 hover:text-[var(--lp-text-primary)]"
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={enviando}
                                className="cursor-pointer rounded-xl bg-[var(--lp-gold)] px-6 py-2.5 text-sm font-semibold text-[var(--lp-btn-gold-text)] transition-colors hover:bg-[var(--lp-gold-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {enviando ? "Enviando..." : "Enviar solicitação"}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
