import { useEffect, useState, type FormEvent } from "react";

import CabecalhoSecao from "../../../componentes/CabecalhoSecao/CabecalhoSecao";
import { PROGRESS_UPDATED_EVENT } from "../../../componentes/ProgressOverview/ProgressOverview";
import { Button, FeedbackBanner, Input, Select } from "../../../componentes/ui";
import {
    atualizarConfigVitrine,
    obterConfigVitrine,
} from "../../../features/vitrine/vitrine.service";
import { ApiError } from "../../../services/api";

type ConfiguracaoVitrineEmpreendimentoProps = {
    empreendimentoId: number;
};

export default function ConfiguracaoVitrineEmpreendimento({
    empreendimentoId,
}: ConfiguracaoVitrineEmpreendimentoProps) {
    const [carregadoId, setCarregadoId] = useState<number | null>(null);
    const carregando = carregadoId !== empreendimentoId;
    const [salvando, setSalvando] = useState(false);
    const [publicoVitrine, setPublicoVitrine] = useState(false);
    const [destaqueVitrine, setDestaqueVitrine] = useState(false);
    const [construtoraNome, setConstrutoraNome] = useState("");
    const [cidadeUf, setCidadeUf] = useState("");
    const [tipologia, setTipologia] = useState("");
    const [previsaoEntrega, setPrevisaoEntrega] = useState("");
    const [areaTotalM2, setAreaTotalM2] = useState("");
    const [capaUrl, setCapaUrl] = useState("");
    const [contatoComercial, setContatoComercial] = useState("");
    const [erro, setErro] = useState<string | null>(null);
    const [sucesso, setSucesso] = useState<string | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        obterConfigVitrine(empreendimentoId, { signal: controller.signal })
            .then((dados) => {
                if (controller.signal.aborted) return;
                setPublicoVitrine(dados.publico_vitrine);
                setDestaqueVitrine(dados.destaque_vitrine);
                setConstrutoraNome(dados.construtora_nome ?? "");
                setCidadeUf(dados.cidade_uf ?? "");
                setTipologia(dados.tipologia ?? "");
                setPrevisaoEntrega(dados.previsao_entrega ?? "");
                setAreaTotalM2(dados.area_total_m2 ?? "");
                setCapaUrl(dados.capa_url ?? "");
                setContatoComercial(dados.contato_comercial ?? "");
            })
            .catch(() => undefined)
            .finally(() => {
                if (!controller.signal.aborted) {
                    setCarregadoId(empreendimentoId);
                }
            });
        return () => controller.abort();
    }, [empreendimentoId]);

    async function salvarVitrine(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setErro(null);
        setSucesso(null);

        const areaLimpa = areaTotalM2.trim();
        if (areaLimpa && !/^\d+(?:\.\d{1,2})?$/.test(areaLimpa)) {
            setErro("Informe a área total em m² com até 2 casas decimais (ex: 12400.00).");
            return;
        }

        setSalvando(true);
        try {
            const atualizado = await atualizarConfigVitrine(empreendimentoId, {
                publico_vitrine: publicoVitrine,
                destaque_vitrine: destaqueVitrine,
                construtora_nome: construtoraNome.trim() || null,
                cidade_uf: cidadeUf.trim() || null,
                tipologia: tipologia.trim() || null,
                previsao_entrega: previsaoEntrega.trim() || null,
                area_total_m2: areaLimpa || null,
                capa_url: capaUrl.trim() || null,
                contato_comercial: contatoComercial.trim() || null,
            });
            setPublicoVitrine(atualizado.publico_vitrine);
            setDestaqueVitrine(atualizado.destaque_vitrine);
            setSucesso(
                atualizado.publico_vitrine
                    ? "Divulgação pública ativada na vitrine do Constructo."
                    : "Configurações de vitrine salvas (empreendimento oculto da vitrine pública).",
            );
            window.dispatchEvent(new Event(PROGRESS_UPDATED_EVENT));
        } catch (err) {
            setErro(
                err instanceof ApiError && err.message
                    ? err.message
                    : "Não foi possível salvar as configurações de vitrine.",
            );
        } finally {
            setSalvando(false);
        }
    }

    return (
        <section className="ds-panel grid gap-5 p-6" aria-labelledby="vitrine-publica-titulo">
            <CabecalhoSecao
                etiqueta="Divulgação"
                titulo="Vitrine Pública (Landing Page)"
                tituloId="vitrine-publica-titulo"
                descricao="Escolha se este empreendimento deve ser divulgado na página inicial pública do Constructo."
                comDivisor
            />

            <form className="grid gap-4 md:grid-cols-3" onSubmit={salvarVitrine} noValidate>
                <div className="flex flex-wrap gap-6 rounded-md border border-border-muted bg-subtle px-4 py-3 md:col-span-3">
                    <label className="inline-flex cursor-pointer items-center gap-2.5 text-[14px] font-medium text-foreground-strong">
                        <input
                            type="checkbox"
                            className="h-4 w-4 accent-brand"
                            checked={publicoVitrine}
                            disabled={carregando || salvando}
                            onChange={(e) => setPublicoVitrine(e.target.checked)}
                        />
                        Exibir obra na vitrine pública
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2.5 text-[14px] font-medium text-foreground-strong">
                        <input
                            type="checkbox"
                            className="h-4 w-4 accent-brand"
                            checked={destaqueVitrine}
                            disabled={carregando || salvando}
                            onChange={(e) => setDestaqueVitrine(e.target.checked)}
                        />
                        Priorizar nos destaques
                    </label>
                </div>

                <Input
                    id="vitrine-construtora"
                    label="Construtora responsável"
                    placeholder="Ex: Construtora Alpha"
                    value={construtoraNome}
                    disabled={carregando || salvando}
                    onChange={(e) => setConstrutoraNome(e.target.value)}
                />

                <Input
                    id="vitrine-cidade"
                    label="Cidade / UF"
                    placeholder="Ex: Palmas, TO"
                    value={cidadeUf}
                    disabled={carregando || salvando}
                    onChange={(e) => setCidadeUf(e.target.value)}
                />

                <Select
                    id="vitrine-tipologia"
                    label="Padrão / Tipologia"
                    value={tipologia}
                    disabled={carregando || salvando}
                    onChange={(e) => setTipologia(e.target.value)}
                >
                    <option value="">Selecione...</option>
                    <option value="Alto Padrão">Alto Padrão</option>
                    <option value="Residencial">Residencial</option>
                    <option value="Comercial">Comercial</option>
                    <option value="Misto">Misto</option>
                </Select>

                <Input
                    id="vitrine-entrega"
                    label="Previsão de entrega"
                    placeholder="Ex: Dez/2026"
                    value={previsaoEntrega}
                    disabled={carregando || salvando}
                    onChange={(e) => setPrevisaoEntrega(e.target.value)}
                />

                <Input
                    id="vitrine-area"
                    label="Área construída (m²)"
                    placeholder="Ex: 12400.00"
                    inputMode="decimal"
                    value={areaTotalM2}
                    disabled={carregando || salvando}
                    onChange={(e) => setAreaTotalM2(e.target.value)}
                />

                <Input
                    id="vitrine-contato"
                    label="Contato comercial"
                    placeholder="Ex: comercial@construtora.com.br"
                    value={contatoComercial}
                    disabled={carregando || salvando}
                    onChange={(e) => setContatoComercial(e.target.value)}
                />

                <Input
                    id="vitrine-capa"
                    label="URL da foto de capa (opcional)"
                    placeholder="Ex: /images/obra-parque-aguas.jpg"
                    value={capaUrl}
                    disabled={carregando || salvando}
                    wrapperClassName="md:col-span-3"
                    hint="Se vazio, será usada automaticamente a foto de evidência mais recente da obra."
                    onChange={(e) => setCapaUrl(e.target.value)}
                />

                {sucesso && (
                    <FeedbackBanner
                        variant="success"
                        className="md:col-span-3"
                        message={sucesso}
                    />
                )}
                {erro && (
                    <FeedbackBanner
                        variant="error"
                        className="md:col-span-3"
                        message={erro}
                    />
                )}

                <div className="flex justify-end border-t border-border-muted pt-4 md:col-span-3">
                    <Button
                        type="submit"
                        variant="secondary"
                        isLoading={salvando}
                        loadingText="Salvando vitrine..."
                        disabled={carregando}
                    >
                        Salvar divulgação pública
                    </Button>
                </div>
            </form>
        </section>
    );
}
