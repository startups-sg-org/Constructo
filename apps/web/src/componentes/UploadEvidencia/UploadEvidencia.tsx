import { useEffect, useId, useRef, useState, type ChangeEvent, type DragEvent } from "react";

import {
    enviarEvidencia,
    TAMANHO_MAXIMO_EVIDENCIA,
    TIPOS_EVIDENCIA_PERMITIDOS,
} from "../../features/evidencias/evidencias.service";
import { ApiError } from "../../services/api";
import { cn } from "../../utils/classes";
import CabecalhoSecao from "../CabecalhoSecao/CabecalhoSecao";
import { Button, FeedbackBanner } from "../ui";

type UploadEvidenciaProps = {
    empreendimentoId: number;
};

function validarArquivo(arquivo: File): string | null {
    if (!(TIPOS_EVIDENCIA_PERMITIDOS as readonly string[]).includes(arquivo.type)) {
        return "Formato inválido. Selecione uma imagem JPEG, PNG ou WEBP.";
    }
    if (arquivo.size > TAMANHO_MAXIMO_EVIDENCIA) {
        return "A imagem deve ter no máximo 5 MB.";
    }
    if (arquivo.size === 0) return "O arquivo selecionado está vazio.";
    return null;
}

function mensagemDoErro(erro: unknown): string {
    if (erro instanceof ApiError) return erro.message;
    return "Não foi possível enviar a imagem. Verifique sua conexão e tente novamente.";
}

export default function UploadEvidencia({ empreendimentoId }: UploadEvidenciaProps) {
    const inputId = useId();
    const inputRef = useRef<HTMLInputElement>(null);
    const [arquivo, setArquivo] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [arrastando, setArrastando] = useState(false);
    const [enviando, setEnviando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);
    const [sucesso, setSucesso] = useState<string | null>(null);

    useEffect(() => () => {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
    }, [previewUrl]);

    function limparSelecao() {
        setArquivo(null);
        setPreviewUrl(null);
        if (inputRef.current) inputRef.current.value = "";
    }

    function selecionarArquivo(novoArquivo?: File) {
        setErro(null);
        setSucesso(null);
        if (!novoArquivo) return;

        const mensagem = validarArquivo(novoArquivo);
        if (mensagem) {
            limparSelecao();
            setErro(mensagem);
            return;
        }

        setArquivo(novoArquivo);
        setPreviewUrl(URL.createObjectURL(novoArquivo));
    }

    function aoSelecionar(evento: ChangeEvent<HTMLInputElement>) {
        selecionarArquivo(evento.target.files?.[0]);
    }

    function aoSoltar(evento: DragEvent<HTMLDivElement>) {
        evento.preventDefault();
        setArrastando(false);
        if (!enviando) selecionarArquivo(evento.dataTransfer.files[0]);
    }

    async function enviar() {
        if (!arquivo || enviando) return;
        setEnviando(true);
        setErro(null);
        setSucesso(null);
        try {
            await enviarEvidencia(empreendimentoId, arquivo);
            limparSelecao();
            setSucesso("Evidência enviada com sucesso.");
        } catch (error) {
            setErro(mensagemDoErro(error));
        } finally {
            setEnviando(false);
        }
    }

    return (
        <section className="ds-panel grid gap-4 p-5" aria-labelledby={`${inputId}-titulo`}>
            <CabecalhoSecao
                etiqueta="Progresso visual"
                titulo="Adicionar evidência"
                tituloId={`${inputId}-titulo`}
                descricao="Envie uma imagem JPEG, PNG ou WEBP de até 5 MB."
                nivel={3}
                comDivisor
            />

            <div
                className={cn(
                    "grid place-items-center gap-3 rounded-lg border-2 border-dashed p-6 text-center transition-colors",
                    arrastando
                        ? "border-brand bg-surface-selected"
                        : "border-border-control bg-subtle",
                )}
                onDragEnter={(evento) => { evento.preventDefault(); setArrastando(true); }}
                onDragOver={(evento) => evento.preventDefault()}
                onDragLeave={() => setArrastando(false)}
                onDrop={aoSoltar}
            >
                <input
                    ref={inputRef}
                    id={inputId}
                    className="sr-only"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={aoSelecionar}
                    disabled={enviando}
                />
                <p className="m-0 text-[13px] text-foreground-muted">Arraste uma imagem para cá ou</p>
                <label
                    className="ds-focus-ring inline-flex min-h-9 cursor-pointer items-center rounded-md border border-border-control bg-card px-3.5 py-1.5 text-[13px] font-medium text-foreground-strong hover:bg-surface-hover"
                    htmlFor={inputId}
                >
                    Selecionar imagem
                </label>
            </div>

            {previewUrl && arquivo && (
                <div className="flex items-center gap-3 rounded-md border border-border-muted bg-subtle p-3">
                    <img className="h-14 w-14 rounded object-cover" src={previewUrl} alt={`Pré-visualização de ${arquivo.name}`} />
                    <div className="min-w-0 grid gap-0.5 text-[13px]">
                        <strong className="truncate text-foreground-strong">{arquivo.name}</strong>
                        <span className="text-[12px] text-foreground-muted">{(arquivo.size / 1024 / 1024).toFixed(2)} MB</span>
                    </div>
                </div>
            )}

            <div aria-live="polite">
                {erro && <FeedbackBanner variant="error" message={erro} />}
                {sucesso && <FeedbackBanner variant="success" message={sucesso} />}
            </div>

            {arquivo && (
                <div className="flex flex-wrap items-center justify-end gap-2">
                    <Button variant="secondary" size="sm" onClick={limparSelecao} disabled={enviando}>
                        Remover
                    </Button>
                    <Button variant="primary" size="sm" onClick={enviar} isLoading={enviando} loadingText="Enviando...">
                        Enviar evidência
                    </Button>
                </div>
            )}
        </section>
    );
}
