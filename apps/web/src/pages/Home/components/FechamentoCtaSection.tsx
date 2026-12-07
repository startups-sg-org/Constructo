import { type FormEvent, useState } from "react";
import { registrarLeadConstrutora } from "../../../features/vitrine/vitrine.service";
import { ApiError } from "../../../services/api";

const INPUT_CLASS =
    "!min-h-[48px] w-full !rounded-xl !border !border-[var(--lp-border)] !bg-[var(--lp-surface)] !px-4 !py-3 text-sm text-[var(--lp-text-primary)] placeholder:text-[var(--lp-text-subtle)] !shadow-none transition-colors hover:!border-[var(--lp-gold-border)] focus:!border-[var(--lp-gold)] focus:!outline-none focus:!ring-2 focus:!ring-[var(--lp-gold)]/20";

export function FechamentoCtaSection() {
    const [nome, setNome] = useState("");
    const [empresa, setEmpresa] = useState("");
    const [email, setEmail] = useState("");
    const [telefone, setTelefone] = useState("");
    const [enviando, setEnviando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);
    const [enviado, setEnviado] = useState(false);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setErro(null);

        if (!nome.trim() || !empresa.trim() || !email.trim()) {
            setErro(
                "Preencha seu nome, construtora/empresa e e-mail corporativo para continuar.",
            );
            return;
        }

        setEnviando(true);
        try {
            // Integração direta com POST /publico/leads-construtoras (ou substitua pelo destino comercial desejado)
            await registrarLeadConstrutora({
                nome: nome.trim(),
                empresa: empresa.trim(),
                email: email.trim(),
                telefone: telefone.trim() || null,
                empreendimento_id: null,
                mensagem: "Solicitação de apresentação via CTA final.",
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
        <section
            id="fechamento"
            className="relative overflow-hidden border-t border-[var(--lp-border-soft)] bg-[var(--lp-bg-primary)] py-20 transition-colors duration-200 lg:py-24"
        >
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(197,160,89,0.06),transparent_60%)]"
            />
            <div
                id="construtoras"
                className="relative z-10 mx-auto w-full max-w-[1600px] px-4 sm:px-6 lg:px-10 xl:px-12"
            >
                <div className="mb-12 text-center">
                    <div className="flex w-full items-center gap-4 sm:gap-8">
                        <span
                            aria-hidden="true"
                            className="h-px flex-1 bg-gradient-to-r from-transparent via-[var(--lp-border)] to-[var(--lp-gold)]/75"
                        />

                        <h2 className="font-[var(--font-luxury-display)] text-xl font-semibold tracking-[-0.02em] text-[var(--lp-text-primary)] sm:shrink-0 sm:text-3xl lg:text-[34px]">
                            Seja um parceiro{" "}
                            <span className="text-[var(--lp-gold)]">Constructo</span>
                        </h2>

                        <span
                            aria-hidden="true"
                            className="h-px flex-1 bg-gradient-to-l from-transparent via-[var(--lp-border)] to-[var(--lp-gold)]/75"
                        />
                    </div>
                </div>

                {/* Call e formulário enxuto de conversão sem card envolvente */}
                <div className="mx-auto max-w-2xl">
                    {enviado ? (
                        <div className="rounded-xl border border-[var(--lp-gold-border)] bg-[var(--lp-surface)] p-8 text-center shadow-[var(--lp-card-shadow)]">
                            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--lp-gold-border)] bg-[var(--lp-gold-soft)] text-xl text-[var(--lp-gold)]">
                                ✓
                            </div>
                            <h3 className="mt-4 font-[var(--font-luxury-display)] text-xl font-semibold text-[var(--lp-text-primary)]">
                                Solicitação recebida com sucesso
                            </h3>
                            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--lp-text-muted)]">
                                Nossa equipe recebeu seus dados e entrará em contato para apresentar
                                o Constructo conforme a realidade das suas obras.
                            </p>
                            <button
                                type="button"
                                onClick={() => setEnviado(false)}
                                className="mt-6 cursor-pointer rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-muted)] px-5 py-2.5 text-sm font-medium text-[var(--lp-text-primary)] transition-colors hover:border-[var(--lp-gold)]"
                            >
                                Enviar nova solicitação
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="text-center">
                                <h3 className="font-[var(--font-luxury-display)] text-xl font-semibold text-[var(--lp-text-primary)] sm:text-2xl">
                                    Fale com nossa equipe
                                </h3>
                                <p className="mt-1.5 text-sm text-[var(--lp-text-muted)]">
                                    Preencha os campos abaixo para conhecer o Constructo de perto.
                                </p>
                            </div>

                            <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
                                {erro ? (
                                    <div
                                        role="alert"
                                        className="rounded-lg border border-[var(--lp-danger-border)] bg-[var(--lp-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--lp-danger-text)]"
                                    >
                                        {erro}
                                    </div>
                                ) : null}

                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div>
                                        <label
                                            htmlFor="cta-nome"
                                            className="mb-1.5 block text-xs font-medium text-[var(--lp-text-body)]"
                                        >
                                            Nome completo *
                                        </label>
                                        <input
                                            id="cta-nome"
                                            type="text"
                                            required
                                            value={nome}
                                            onChange={(e) => setNome(e.target.value)}
                                            placeholder="Seu nome"
                                            className={INPUT_CLASS}
                                        />
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="cta-empresa"
                                            className="mb-1.5 block text-xs font-medium text-[var(--lp-text-body)]"
                                        >
                                            Construtora / Empresa *
                                        </label>
                                        <input
                                            id="cta-empresa"
                                            type="text"
                                            required
                                            value={empresa}
                                            onChange={(e) => setEmpresa(e.target.value)}
                                            placeholder="Nome da empresa"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div>
                                        <label
                                            htmlFor="cta-email"
                                            className="mb-1.5 block text-xs font-medium text-[var(--lp-text-body)]"
                                        >
                                            E-mail corporativo *
                                        </label>
                                        <input
                                            id="cta-email"
                                            type="email"
                                            required
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="voce@construtora.com.br"
                                            className={INPUT_CLASS}
                                        />
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="cta-telefone"
                                            className="mb-1.5 block text-xs font-medium text-[var(--lp-text-body)]"
                                        >
                                            WhatsApp (opcional)
                                        </label>
                                        <input
                                            id="cta-telefone"
                                            type="tel"
                                            value={telefone}
                                            onChange={(e) => setTelefone(e.target.value)}
                                            placeholder="(63) 99999-0000"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={enviando}
                                    className="mt-2 inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center rounded-lg bg-[var(--lp-gold)] px-6 py-3.5 text-sm font-semibold text-[var(--lp-btn-gold-text)] transition-colors hover:bg-[var(--lp-gold-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lp-gold)] disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    {enviando
                                        ? "Enviando solicitação..."
                                        : "Quero conhecer o Constructo"}
                                </button>
                            </form>
                        </>
                    )}
                </div>
            </div>
        </section>
    );
}

export default FechamentoCtaSection;
