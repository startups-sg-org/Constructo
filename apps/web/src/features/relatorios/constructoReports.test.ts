import { afterEach, describe, expect, it, vi } from "vitest";
import {
    formatarCnpj,
    formatarDataHoraSegura,
    resolverCapaDossiePdf,
    type BoletimMedicaoDossie,
} from "../contratos/contratos.service";
import {
    buildDocumentoBibliotecaReport,
    buildDossieBoletimReport,
    buildPainelObraReport,
} from "./constructoReports";
import * as pdfCanvas from "./pdfCanvas";
import { pdfText, wrap } from "./pdfCanvas";
import { drawSection } from "./pdfDraw";
import { compilarDocumentoPdf } from "./pdfGenerator";
import { PageFlow, rowsThatFit, splitNote, tableBlock } from "./pdfLayout";
import { CONSTRUCTO_PALETTES, SECTION, TABLE } from "./pdfStyles";
import type { SecaoRelatorio } from "./pdfTypes";

function criarDossieTeste(): BoletimMedicaoDossie {
    return {
        empreendimento: {
            id: 1,
            nome: "Parque das Águas",
            descricao: "Torre residencial alto padrão",
            endereco: "Av. das Nações, 1000",
            status: "ativo",
            cidade_uf: "Palmas / TO",
            tipologia: "Residencial vertical",
            construtora_nome: "Constructo Engenharia Ltda.",
            previsao_entrega: "2027-06-30",
        },
        contrato: {
            id: "ctr-1",
            objeto: "Execução de Estrutura e Supraestrutura Torre A",
            descricao: "Serviços de concretagem e formas",
            status: "ativo",
            bdi_padrao: "22.50",
            valor_total: "2500000.00",
            iniciado_em: "2026-01-10",
            finalizado_em: null,
            contratante: {
                id: "emp-1",
                razao_social: "Parque das Águas SPE Ltda.",
                nome_fantasia: "Parque das Águas",
                cnpj: "12.345.678/0001-90",
                email: "engenharia@parquedasaguas.com.br",
                telefone: "(63) 3214-0000",
                type: "contratante",
            },
            contratado: {
                id: "emp-2",
                razao_social: "Construtora Horizonte S.A.",
                nome_fantasia: "Horizonte Obras",
                cnpj: "98.765.432/0001-10",
                email: "medicoes@horizontesa.com.br",
                telefone: "(63) 3219-9999",
                type: "contratada",
            },
            valor_medido_anterior: "800000.00",
            valor_medido_atual: "250000.00",
            valor_medido_acumulado: "1050000.00",
            saldo_contratual: "1450000.00",
            percentual_executado: "42.00",
        },
        boletim: {
            id: "bm-5",
            contrato_id: "ctr-1",
            numero_sequencial: 5,
            competencia: "2026-11",
            status: "EM_ANALISE",
            percentual_retencao: "5.00",
            percentual_reajuste: "2.00",
            valor_bruto: "250000.00",
            valor_glosa: "5000.00",
            valor_reajuste: "4900.00",
            valor_retencao: "12495.00",
            valor_liquido: "237405.00",
            numero_nota_fiscal: null,
            aprovado_em: null,
            faturado_em: null,
            criado_em: "2026-11-28T10:00:00Z",
            atualizado_em: "2026-11-30T15:30:00Z",
            itens: [],
        },
        itens: Array.from({ length: 8 }, (_, idx) => ({
            id: `item-${idx + 1}`,
            boletim_id: "bm-5",
            item_contratual_id: `ctr-item-${idx + 1}`,
            quantidade_medida: "25.00",
            valor_unitario_snapshot: "1250.00",
            bdi_snapshot: "22.50",
            valor_bruto_item: "31250.00",
            valor_glosa_item: idx === 0 ? "5000.00" : "0.00",
            boletim_estornado_id: null,
            descricao_item: `Serviço estrutural frente ${idx + 1}`,
            unidade: "m³",
            quantidade_contratada: "200.00",
            quantidade_acumulada_anterior: "80.00",
            quantidade_acumulada_atual: "105.00",
            saldo_restante: "95.00",
            percentual_fisico_acumulado: "52.50",
            etapa_id: 1,
            etapa_nome: "Supraestrutura",
            preco_unitario_sem_bdi: "1020.41",
            valor_liquido_item: "31250.00",
        })),
        serie_boletins: [
            {
                id: "bm-1",
                numero_sequencial: 1,
                competencia: "2026-07",
                status: "FATURADO",
                valor_bruto: "180000.00",
                valor_glosa: "0.00",
                valor_reajuste: "0.00",
                valor_retencao: "9000.00",
                valor_liquido: "171000.00",
                numero_nota_fiscal: "NF-1001",
                aprovado_em: "2026-08-02T12:00:00Z",
                faturado_em: "2026-08-05T14:00:00Z",
            },
            {
                id: "bm-5",
                numero_sequencial: 5,
                competencia: "2026-11",
                status: "EM_ANALISE",
                valor_bruto: "250000.00",
                valor_glosa: "5000.00",
                valor_reajuste: "4900.00",
                valor_retencao: "12495.00",
                valor_liquido: "237405.00",
                numero_nota_fiscal: null,
                aprovado_em: null,
                faturado_em: null,
            },
        ],
        aditivos: [
            {
                id: "add-1",
                item_contratual_id: "ctr-item-1",
                item_descricao: "Concreto usinado fck 40 MPa",
                numero_termo: "TA-01",
                delta_quantidade: "30.00",
                justificativa: "Reforço de fundação bloco central",
                criado_em: "2026-09-12T10:00:00Z",
            },
        ],
        macroetapas_lastro: [
            {
                etapa_id: 1,
                etapa_nome: "Supraestrutura",
                valor_contratado_etapa: "1400000.00",
                valor_medido_anterior_etapa: "600000.00",
                valor_medido_atual_etapa: "250000.00",
                percentual_fisico_etapa: "61.00",
                marcos: [
                    {
                        marco_id: 11,
                        marco_nome: "Laje Tipo 4º Pavimento",
                        etapa_id: 1,
                        etapa_nome: "Supraestrutura",
                        total_locais: 4,
                        concluidos: 3,
                        em_andamento: 1,
                        nao_iniciados: 0,
                        percentual_concluido: "75.00",
                        locais_concluidos: ["Torre A - Pav 1", "Torre A - Pav 2", "Torre A - Pav 3"],
                    },
                ],
            },
        ],
        protocolos_conformidade: [
            {
                protocolo_id: 7,
                protocolo_nome: "FVS Concretagem de Lajes",
                descricao: "Conferência de armação e escoramento",
                marco_id: 11,
                marco_nome: "Laje Tipo 4º Pavimento",
                etapa_nome: "Supraestrutura",
                quantidade_minima: 3,
                evidencias_registradas: 4,
                itens_obrigatorios_total: 4,
                itens_obrigatorios_atendidos: 4,
                itens_totais: 5,
                atendido: true,
                itens: [
                    { id: 1, nome: "Slump test conferido", obrigatorio: true, atendido: true },
                ],
            },
        ],
        evidencias: [
            {
                id: 101,
                arquivo_url: "/uploads/empreendimentos/1/evidencias/parque-das-aguas-01.jpeg",
                descricao_tecnica: "Armadura negativa conferida antes da concretagem",
                capturado_em: "2026-11-22T14:20:00Z",
                na_competencia: true,
                local_nome: "Torre A - 4º Pavimento",
                local_tipo: "Pavimento",
                marco_id: 11,
                marco_nome: "Laje Tipo 4º Pavimento",
                etapa_id: 1,
                etapa_nome: "Supraestrutura",
                item_protocolo_nome: "Checklist Armação",
                responsavel_nome: "Eng. Carlos Mendes",
            },
        ],
        lancamentos_financeiros: [
            {
                id: "lan-1",
                tipo: "DESPESA",
                categoria_dre: "CUSTO_DIRETO_MATERIAL",
                descricao: "Medição #5 Supraestrutura",
                competencia: "2026-11",
                status: "PREVISTO",
                valor: "237405.00",
                data_vencimento: "2026-12-10",
                data_pagamento: null,
            },
        ],
        historico_eventos: [
            {
                data_hora: "2026-11-28T10:00:00Z",
                tipo: "CRIACAO",
                titulo: "Boletim emitido para medição",
                detalhe: "BM-05 aberto com 8 itens",
                responsavel: "Eng. Marina Albuquerque",
            },
        ],
        analise_auditoria: {
            status_geral: "APTO",
            resumo_escopo: "Medição contemplando avanços de supraestrutura → bloco A.",
            memoria_calculo_texto: "Valor líquido ≥ R$ 237 mil após retenção contratual de 5%.",
            lastro_fisico_texto: "Progresso físico aderente ao avanço das frentes de laje.",
            recomendacao_final: "Recomendada a aprovação técnica do BM-05.",
            verificacoes: [
                {
                    codigo: "V01",
                    titulo: "Coerência físico-financeira",
                    aprovado: true,
                    detalhe: "Avanço medido compatível com o cronograma de lajes.",
                },
            ],
        },
    };
}

describe("motor editorial de relatórios PDF Constructo", () => {
    it("sanitiza símbolos Unicode fora de WinAnsi para fonte Helvetica do jsPDF", () => {
        const entrada = "Avanço → Laje ≥ 75% • Saldo ≈ R$\u20091.200 × 2 − 10";
        expect(pdfText(entrada)).toBe("Avanço -> Laje >= 75% • Saldo ~ R$ 1.200 × 2 - 10");
    });

    it("aplica regra anti-órfã em rowsThatFit e divide tabelas grandes em múltiplas páginas", () => {
        expect(rowsThatFit(120)).toBe(0);
        const muitasLinhas = Array.from({ length: 45 }, (_, i) => [String(i + 1), "Item"]);
        const blocos = tableBlock(
            {
                id: "t",
                kind: "table",
                title: "Planilha",
                columns: [
                    { label: "#" },
                    { label: "Descrição" },
                ],
                highlightLastRow: true,
            },
            muitasLinhas,
            20,
        );
        expect(blocos).toHaveLength(3);
        expect(blocos[0].highlightLastRow).toBe(false);
        expect(blocos[2].highlightLastRow).toBe(true);
        expect(TABLE.minRows).toBe(4);
    });

    it("divide textos técnicos extensos sem cortar sentenças e preserva etiqueta na PageFlow", () => {
        const textoLongo = Array.from(
            { length: 18 },
            (_, i) => `Sentença técnica de auditoria número ${i + 1} detalhando execução em campo.`,
        ).join(" ");
        const partes = splitNote({ title: "Parecer", body: textoLongo }, 320);
        expect(partes.length).toBeGreaterThan(1);
        expect(partes[1].title).toContain("(cont.)");

        const flow = new PageFlow("Resumo");
        const secaoBase: SecaoRelatorio = {
            id: "s1",
            kind: "facts",
            title: "Bloco",
            layout: "half",
            items: [{ label: "A", value: "1" }, { label: "B", value: "2" }],
        };
        flow.add(secaoBase).add({ ...secaoBase, id: "s2" });
        flow.nextPage("Anexos");
        flow.add({ ...secaoBase, id: "s3", layout: "full" });
        const paginas = flow.build();
        expect(paginas).toHaveLength(2);
        expect(paginas[0].sections).toHaveLength(2);
        expect(paginas[1].sectionTag).toBe("Anexos");
    });

    it("monta especificação completa do Dossiê de Boletim com parecer, aditivos, fotos e assinaturas", () => {
        const spec = buildDossieBoletimReport(criarDossieTeste(), {
            parecerGestor: "Conferido em vistoria presencial com engenheiro residente.",
        });

        expect(spec.filename).toBe("dossie-bm-05-parque-das-aguas.pdf");
        expect(spec.cover.stats).toHaveLength(4);
        const todasSecoes = spec.pages.flatMap((p) => p.sections);
        expect(todasSecoes.some((s) => s.kind === "highlight")).toBe(true);
        expect(todasSecoes.some((s) => s.kind === "composition")).toBe(true);
        expect(todasSecoes.some((s) => s.kind === "columns")).toBe(true);
        expect(todasSecoes.some((s) => s.kind === "photos")).toBe(true);
        expect(todasSecoes.some((s) => s.kind === "signatures")).toBe(true);
        expect(spec.backCover?.filters.length).toBeGreaterThan(3);
    });

    it("monta relatório do Painel Analítico refletindo filtros ativos e ficha da Biblioteca", () => {
        const specPainel = buildPainelObraReport({
            empreendimento: {
                id: 1,
                nome: "Parque das Águas",
                descricao: "Residencial",
                endereco: "Av. das Nações",
                status: "EM_ANDAMENTO",
                criado_em: "2026-01-01T00:00:00Z",
                atualizado_em: "2026-11-01T00:00:00Z",
            },
            progresso: {
                empreendimento_id: 1,
                total: 10,
                concluidos: 6,
                em_andamento: 3,
                nao_iniciados: 1,
                percentual: 60,
                percentual_fisico: "60.00",
                percentual_financeiro: "42.00",
                valor_contratado: "2500000.00",
                valor_medido: "1050000.00",
                status: "EM_ANDAMENTO",
                macroetapas: [
                    {
                        etapa_id: 1,
                        nome: "Supraestrutura",
                        ordem: 1,
                        total: 5,
                        concluidos: 3,
                        em_andamento: 2,
                        nao_iniciados: 0,
                        percentual: 60,
                        percentual_fisico: "60.00",
                        percentual_financeiro: "60.71",
                        valor_contratado: "1400000.00",
                        valor_medido: "850000.00",
                        status: "EM_ANDAMENTO",
                    },
                ],
            },
            dre: {
                empreendimento_id: 1,
                regime: "caixa",
                competencia_selecionada: null,
                kpis: {
                    receita_liquida: "2000000.00",
                    custo_total: "1050000.00",
                    resultado_liquido: "950000.00",
                    margem_liquida_percentual: "47.5",
                },
                linhas: [
                    {
                        codigo: "3.1",
                        nome: "Custos Diretos — Materiais e Insumos",
                        valor: "-700000.00",
                        percentual_av: "-35.0",
                        tipo_linha: "CUSTO",
                        nivel: 2,
                        origem_automatica: false,
                    },
                ],
            },
            evolucao: [
                {
                    competencia: "2026-10",
                    entradas: "400000.00",
                    saidas: "220000.00",
                    resultado_mes: "180000.00",
                    saldo_acumulado: "750000.00",
                },
            ],
            contratos: [],
            boletins: [],
            regime: "caixa",
            etapaFiltroNome: "Supraestrutura",
            contratoFiltroNome: "Todos os contratos",
        });

        expect(specPainel.filename).toBe("relatorio-painel-parque-das-aguas.pdf");
        expect(specPainel.filterSummary).toContain("Regime: Caixa");
        expect(specPainel.filterSummary).toContain("Macroetapa: Supraestrutura");

        const docSpec = buildDocumentoBibliotecaReport({
            id: "contrato-1",
            categoriaEtiqueta: "CONTRATO",
            titulo: "Contrato de Estrutura",
            subtitulo: "SPE x Horizonte",
            dataExibicao: "10/01/2026",
            detalheMeta: "R$ 2.500.000,00",
            descricaoCompleta: "Execução de estrutura armada.",
            empreendimentoNome: "Parque das Águas",
        });
        expect(docSpec.pages).toHaveLength(1);
    });

    it("formata CNPJs e data/hora sem caracteres concatenados ou vírgulas soltas", () => {
        expect(formatarCnpj("11222333000181")).toBe("11.222.333/0001-81");
        expect(formatarCnpj("11111111111111")).toContain("(Inválido)");
        expect(formatarCnpj("123")).toContain("inválido");

        const dtFmt = formatarDataHoraSegura("2026-12-08T14:42:00");
        expect(dtFmt).toBe("08/12/2026 às 14:42");
        expect(dtFmt).not.toContain(",");
    });

    it("mantém exatidão matemática em Destino da Medição, EAP completo, FVS N/A e sem fotos", () => {
        const dossie = criarDossieTeste();
        dossie.evidencias = [];
        dossie.protocolos_conformidade = [];
        dossie.macroetapas_lastro[0].tem_locais_aferidos = false;
        dossie.macroetapas_lastro[0].divergencia_fisico_financeira = true;
        dossie.analise_auditoria.status_geral = "PENDENTE_DE_REVISAO";

        const spec = buildDossieBoletimReport(dossie);
        const todasSecoes = spec.pages.flatMap((p) => p.sections);

        // Verifica exatidão da soma do Destino da Medição = Bruto + Reajuste
        const compCascata = todasSecoes.find((s) => s.id === "bm-composicao-cascata");
        expect(compCascata?.kind).toBe("composition");
        if (compCascata?.kind === "composition") {
            const somaSegmentos = compCascata.segments.reduce((acc, s) => acc + s.value, 0);
            expect(somaSegmentos).toBeCloseTo(250000 + 4900, 2);
        }

        // Verifica aviso explícito quando não há protocolos FVS
        expect(todasSecoes.some((s) => s.id === "bm-protocolos-na")).toBe(true);

        // Verifica colunas completas da EAP (unitário, saldo qtd + R$)
        const tabelaEap = todasSecoes.find((s) => s.id === "bm-tabela-eap");
        expect(tabelaEap?.kind).toBe("table");
        if (tabelaEap?.kind === "table") {
            expect(tabelaEap.columns.some((c) => c.label.includes("Unit. c/ BDI"))).toBe(true);
            expect(tabelaEap.columns.some((c) => c.label.includes("Saldo"))).toBe(true);
            expect(tabelaEap.columns.every((c) => c.label === "Item / Macroetapa" || c.noEllipsize)).toBe(true);
        }
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("rebaixa a auditoria no PDF para PENDENTE (IMAGEM) se imagem falhar com canvas ativo", async () => {
        const spec = buildDossieBoletimReport(criarDossieTeste());
        vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
            fillStyle: "",
            fillRect: vi.fn(),
            drawImage: vi.fn(),
        } as unknown as CanvasRenderingContext2D);
        vi.spyOn(pdfCanvas, "rasterizeSvgStringToPng").mockResolvedValue(null);
        vi.spyOn(pdfCanvas, "rasterizeUrlToPng").mockResolvedValue(null);

        const { doc, falhaImagemCritica, failedPhotosCount } = await compilarDocumentoPdf(spec);
        expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(7);
        expect(falhaImagemCritica).toBe(true);
        expect(failedPhotosCount).toBe(1);
    });

    it("compila o documento PDF completo via jsPDF com múltiplas páginas e assinatura %PDF-", async () => {
        const spec = buildDossieBoletimReport(criarDossieTeste(), {
            parecerGestor: "Conferido para liberação de faturamento.",
        });
        const { doc, filename } = await compilarDocumentoPdf(spec);
        expect(filename).toBe("dossie-bm-05-parque-das-aguas.pdf");
        expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(7);

        const bytes = new Uint8Array(doc.output("arraybuffer"));
        expect(bytes.byteLength).toBeGreaterThan(5000);
        const header = String.fromCharCode(...bytes.slice(0, 5));
        expect(header).toBe("%PDF-");
        expect(typeof wrap).toBe("function");
    });

    it("quebra textos de notas na largura útil real de 8pt sem estourar a borda do cartão", async () => {
        const { jsPDF } = await import("jspdf");
        const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
        const boxW = 520;
        const innerW = boxW - SECTION.paddingX * 2 - 4;
        const textosDesenhados: Array<{ texto: string; fontSize: number }> = [];
        const origText = doc.text.bind(doc);
        vi.spyOn(doc, "text").mockImplementation(((text: string | string[], x: number, y: number, options?: unknown) => {
            if (typeof text === "string") {
                textosDesenhados.push({ texto: text, fontSize: doc.getFontSize() });
            }
            return origText(text, x, y, options as never);
        }) as typeof doc.text);

        // Simula fonte pequena ativa antes de desenhar a seção
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6);

        drawSection(
            doc,
            {
                x: 36,
                y: 96,
                w: boxW,
                h: 260,
                section: {
                    id: "teste-nota-wrap",
                    kind: "notes",
                    title: "Memória Técnica e Parecer de Engenharia",
                    source: "Auditoria Constructo",
                    layout: "full",
                    items: [
                        {
                            title: "1. Resumo Executivo e Escopo Medido",
                            badge: "Aprovado",
                            tone: "padrao",
                            body: 'O Boletim de Medição Nº 01 (competência 2026-11) abrange 1 item(ns) contratuais ligados a Fundação no contrato "Empreitada Principal — Maison Champagne", executado por Vértice Acabamentos. Esta medição soma R$ 45.312,00 após glosas, elevando o acumulado para R$ 45.312,00.',
                        },
                    ],
                },
            },
            CONSTRUCTO_PALETTES.dossie,
        );

        const linhasCorpo = textosDesenhados.filter((item) => item.fontSize === 8);
        expect(linhasCorpo.length).toBeGreaterThanOrEqual(2);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        for (const linha of linhasCorpo) {
            expect(doc.getTextWidth(linha.texto)).toBeLessThanOrEqual(innerW - 22 + 0.5);
        }
    });

    it("sempre inclui seção fotográfica e capa representativa no dossiê mesmo sem evidências no escopo", () => {
        const dossieComGaleria = criarDossieTeste();
        dossieComGaleria.evidencias_obra_galeria = dossieComGaleria.evidencias.map((ev) => ({
            ...ev,
            etapa_nome: "Fundação",
            arquivo_url: "/uploads/fundacao-geral.jpg",
            pertence_escopo_contrato: false,
        }));
        dossieComGaleria.evidencias = [];

        const specGaleria = buildDossieBoletimReport(dossieComGaleria);
        expect(specGaleria.requireAllPhotos).toBe(false);
        const photoSectionsGaleria = specGaleria.pages
            .flatMap((p) => p.sections)
            .filter((s) => s.kind === "photos");
        expect(photoSectionsGaleria).toHaveLength(1);
        expect(photoSectionsGaleria[0]?.items[0]?.badge).toBe("REGISTRO DA OBRA");
        expect(resolverCapaDossiePdf(dossieComGaleria)).toContain("/uploads/fundacao-geral.jpg");

        const dossieSemNenhumaFoto = criarDossieTeste();
        dossieSemNenhumaFoto.evidencias = [];
        dossieSemNenhumaFoto.evidencias_obra_galeria = [];
        dossieSemNenhumaFoto.empreendimento.capa_url = "/uploads/capa-edificio.jpg";

        const specCapa = buildDossieBoletimReport(dossieSemNenhumaFoto);
        const photoSectionsCapa = specCapa.pages
            .flatMap((p) => p.sections)
            .filter((s) => s.kind === "photos");
        expect(photoSectionsCapa).toHaveLength(1);
        expect(photoSectionsCapa[0]?.items[0]?.url).toContain("/uploads/capa-edificio.jpg");
        expect(photoSectionsCapa[0]?.items[0]?.badge).toBe("CAPA DA OBRA");
        expect(resolverCapaDossiePdf(dossieSemNenhumaFoto)).toContain("/uploads/capa-edificio.jpg");

        // Evidência que não é imagem (.pdf) deve ser ignorada em favor da imagem de capa estática (/images/)
        const dossieSomentePdf = criarDossieTeste();
        dossieSomentePdf.evidencias = dossieSomentePdf.evidencias.map((ev) => ({
            ...ev,
            arquivo_url: "/uploads/ficha-tecnica.pdf",
        }));
        dossieSomentePdf.empreendimento.capa_url = "/images/obra-horizon.jpg";
        const specPdf = buildDossieBoletimReport(dossieSomentePdf);
        expect(specPdf.requireAllPhotos).toBe(false);
        expect(resolverCapaDossiePdf(dossieSomentePdf)).toBe("/images/obra-horizon.jpg");
    });

    it("inclui seção de Registro Fotográfico da Obra no relatório do Painel quando fotosObra é informado", () => {
        const spec = buildPainelObraReport({
            empreendimento: {
                id: 1,
                nome: "Residencial Vitória",
                endereco: "Palmas - TO",
                status: "EM_ANDAMENTO",
                criado_em: "2026-01-01T00:00:00Z",
                atualizado_em: "2026-01-01T00:00:00Z",
            },
            progresso: null,
            dre: null,
            evolucao: [],
            contratos: [],
            boletins: [],
            regime: "competencia",
            etapaFiltroNome: "Todas as macroetapas",
            contratoFiltroNome: "Todos os contratos",
            fotosObra: [
                {
                    url: "https://cdn.constructo.test/obra-1.jpg",
                    badge: "CAMPO",
                    title: "Estrutura Pavimento 3",
                    subtitle: "Concretagem concluída",
                    meta: "Torre A • Eng. Marcos",
                },
            ],
        });

        const secaoFotos = spec.pages
            .flatMap((p) => p.sections)
            .find((s) => s.id === "painel-fotos-obra");
        expect(secaoFotos).toBeDefined();
        expect(secaoFotos?.kind).toBe("photos");
        if (secaoFotos?.kind === "photos") {
            expect(secaoFotos.items).toHaveLength(1);
        }
    });
});
