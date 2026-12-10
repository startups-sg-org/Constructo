import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown } from 'react-native-reanimated';
import {
  Badge,
  BottomSheet,
  BottomTabBar,
  Button,
  Card,
  Icon,
  Input,
  SegmentedControl,
  SkeletonLoader,
  Typography,
} from '../components/ui';
import { ConstructoColors, ConstructoRadius } from '../constants/theme';
import { useAuth } from '../context/auth-context';
import {
  ContratoObra,
  Empreendimento,
  Etapa,
  LocalHierarquia,
  LocalObra,
  Marco,
  ProgressoEmpreendimento,
  StatusMarco,
  TipoLocal,
} from '../types/obras';
import {
  EvidenciaBackend,
  ProtocoloEvidencia,
  StatusValidacaoEvidencia,
} from '../types/evidencias';
import { UsuarioSessao } from '../types/auth';
import { obrasService } from '../services/obras.service';
import { evidenciasService } from '../services/evidencias.service';
import { authService } from '../services/auth.service';
import { achatarLocaisHierarquia, PROTOCOLOS_SEED, snapshotStore, USUARIOS_DEMO_HOMOLOGADOS } from '../services/demo-seed';
import { API_BASE_URL } from '../services/api';
import { resolverUrlMidia } from '../features/feed/feed.adapter';
import { CameraSelector } from '../features/empresa/camera-selector';
import { SubmissaoRapidaModal } from '../features/empresa/submissao-rapida';
import { SincronizadorOffline } from '../features/empresa/sincronizador-offline';
import { InspetorEvidenciaSheet } from '../features/empresa/inspetor-evidencia-sheet';
import { fotoDemo } from '../features/cliente/foto-demo';
import { ImageLightbox } from '../features/cliente/image-lightbox';
import { ContratosSheet } from '../features/empresa/contratos-sheet';

type AbaEmpresa = 'canteiro' | 'cronograma' | 'estrutura' | 'contratos';
type FiltroStatusEvidencia = 'TODAS' | StatusValidacaoEvidencia;

const ARDOSIA = ConstructoColors.textoArdosia;
const ESTADOS_EVIDENCIA = {
  PENDENTE: { rotulo: 'Em auditoria', cor: ConstructoColors.ouro },
  VALIDA: { rotulo: 'Aprovada', cor: ConstructoColors.textoSuave },
  INVALIDA: { rotulo: 'Reprovada', cor: ConstructoColors.erro },
};
const FILTROS_VALIDACAO: { id: FiltroStatusEvidencia; label: string }[] = [
  { id: 'TODAS', label: 'Todas' },
  { id: 'PENDENTE', label: 'Em auditoria' },
  { id: 'VALIDA', label: 'Aprovadas' },
  { id: 'INVALIDA', label: 'Reprovadas' },
];
const STATUS_OBRA = {
  PLANEJADO: 'Planejada',
  EM_ANDAMENTO: 'Em andamento',
  CONCLUIDO: 'Concluída',
  INATIVO: 'Inativa',
};

export default function EmpresaScreen() {
  const router = useRouter();
  const { usuario, logout } = useAuth();

  const [abaAtiva, setAbaAtiva] = useState<AbaEmpresa>('canteiro');
  const [etapasAbertas, setEtapasAbertas] = useState<ReadonlySet<number>>(() => new Set());
  const [empreendimentos, setEmpreendimentos] = useState<Empreendimento[]>([]);
  const [obraSelecionada, setObraSelecionada] = useState<Empreendimento | null>(null);
  const [progresso, setProgresso] = useState<ProgressoEmpreendimento | null>(null);
  const [etapas, setEtapas] = useState<Etapa[]>([]);
  const [marcos, setMarcos] = useState<Marco[]>([]);
  const [locais, setLocais] = useState<LocalObra[]>([]);
  const [estruturaFisica, setEstruturaFisica] = useState<LocalHierarquia[]>([]);
  const [evidencias, setEvidencias] = useState<EvidenciaBackend[]>([]);
  const [protocolos, setProtocolos] = useState<ProtocoloEvidencia[]>([]);
  const [contratos, setContratos] = useState<ContratoObra[]>([]);
  const [equipeUsuarios, setEquipeUsuarios] = useState<UsuarioSessao[]>([]);

  const [carregando, setCarregando] = useState<boolean>(true);
  const [dadosObraId, setDadosObraId] = useState<number | null>(null);
  const [erroCanteiro, setErroCanteiro] = useState(false);
  const revisaoObra = useRef(0);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [toastMensagem, setToastMensagem] = useState<string | null>(null);

  // Filtros de Evidências (Aba Canteiro)
  const [filtrosEvidenciaAbertos, setFiltrosEvidenciaAbertos] = useState(false);
  const [buscaEvidencia, setBuscaEvidencia] = useState<string>('');
  const [filtroValidacao, setFiltroValidacao] = useState<FiltroStatusEvidencia>('TODAS');
  const [filtroEtapaId, setFiltroEtapaId] = useState<number | null>(null);

  // Estado do Modal de Submissão Rápida em 3 Cliques
  const [fotoModalUri, setFotoModalUri] = useState<string | null>(null);
  const [modalEnvioAberto, setModalEnvioAberto] = useState<boolean>(false);
  const [marcoPreSelecionadoId, setMarcoPreSelecionadoId] = useState<number | null>(null);
  const [localPreSelecionadoId, setLocalPreSelecionadoId] = useState<number | null>(null);

  // Inspetor de Evidência & Lightbox (#226, #227, #228)
  const [evidenciaInspecionadaId, setEvidenciaInspecionadaId] = useState<number | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Modais de Gestão Operacional (Obra, Etapa/Marco, Local, Contrato, Protocolo)
  const [sheetObrasAberto, setSheetObrasAberto] = useState<boolean>(false);
  const [sheetContratosAberto, setSheetContratosAberto] = useState<boolean>(false);
  const [modoCriarObra, setModoCriarObra] = useState<boolean>(false);
  const [novaObraNome, setNovaObraNome] = useState<string>('');
  const [novaObraDescricao, setNovaObraDescricao] = useState<string>(
    'Torre residencial de alto padrão construtivo'
  );
  const [novaObraEndereco, setNovaObraEndereco] = useState<string>('');

  const [sheetCronogramaAberto, setSheetCronogramaAberto] = useState<boolean>(false);
  const [tipoNovoItemCrono, setTipoNovoItemCrono] = useState<'ETAPA' | 'MARCO'>('MARCO');
  const [novoItemCronoNome, setNovoItemCronoNome] = useState<string>('');
  const [novoItemCronoDesc, setNovoItemCronoDesc] = useState<string>('');
  const [etapaPaiNovoMarcoId, setEtapaPaiNovoMarcoId] = useState<number | null>(null);

  const [sheetLocalAberto, setSheetLocalAberto] = useState<boolean>(false);
  const [novoLocalNome, setNovoLocalNome] = useState<string>('');
  const [novoLocalTipo, setNovoLocalTipo] = useState<TipoLocal>('UNIDADE');
  const [novoLocalPaiId, setNovoLocalPaiId] = useState<number | null>(null);

  const [sheetContratoAberto, setSheetContratoAberto] = useState<boolean>(false);
  const [novoContratoCodigo, setNovoContratoCodigo] = useState<string>('CTR-2026/005');
  const [novoContratoFornecedor, setNovoContratoFornecedor] = useState<string>('');
  const [novoContratoCnpj, setNovoContratoCnpj] = useState<string>('18.420.990/0001-11');
  const [novoContratoEscopo, setNovoContratoEscopo] = useState<string>('');
  const [novoContratoValor, setNovoContratoValor] = useState<string>('320000');

  const [marcoProtocoloAtivo, setMarcoProtocoloAtivo] = useState<Marco | null>(null);
  const [salvandoModal, setSalvandoModal] = useState<boolean>(false);

  const exibirToast = useCallback((mensagem: string) => {
    setToastMensagem(mensagem);
    setTimeout(() => {
      setToastMensagem((atual) => (atual === mensagem ? null : atual));
    }, 4000);
  }, []);

  const carregarDadosObra = useCallback(async (empreendimentoId: number) => {
    const revisao = ++revisaoObra.current;
    setErroCanteiro(false);
    try {
      const [
        progressoData,
        etapasData,
        locaisData,
        estruturaData,
        evidenciasData,
        protocolosData,
        contratosData,
        usuariosData,
      ] = await Promise.all([
        obrasService.obterProgresso(empreendimentoId),
        obrasService.listarEtapas(empreendimentoId),
        obrasService.listarLocais(empreendimentoId),
        obrasService.listarEstruturaFisica(empreendimentoId),
        evidenciasService.listarEvidencias(empreendimentoId),
        obrasService.listarProtocolos(empreendimentoId),
        obrasService.listarContratos(empreendimentoId),
        authService.listarUsuarios(),
      ]);

      const marcosResultados = await Promise.all(
        etapasData.map((etapa) => obrasService.listarMarcos(empreendimentoId, etapa.id).catch(() => []))
      );
      if (revisao !== revisaoObra.current) return;

      setProgresso(progressoData.empreendimento_id === empreendimentoId ? progressoData : null);
      setEtapas(etapasData);
      setLocais(locaisData);
      setEstruturaFisica(estruturaData);
      setEvidencias(evidenciasData);
      setProtocolos(protocolosData);
      setContratos(contratosData);
      setEquipeUsuarios(usuariosData);
      setMarcos(marcosResultados.flat());
      setEtapaPaiNovoMarcoId((atual) =>
        etapasData.some((etapa) => etapa.id === atual) ? atual : etapasData[0]?.id ?? null
      );
      setDadosObraId(empreendimentoId);
    } catch (erro) {
      if (revisao === revisaoObra.current) setErroCanteiro(true);
      console.warn('[EmpresaScreen] Erro ao carregar dados da obra:', erro);
    }
  }, []);

  useEffect(() => {
    let ativo = true;

    async function inicializar() {
      // 1. Resposta imediata em 0ms a partir do snapshot local para evitar delays
      try {
        const snap = await snapshotStore.obter();
        if (snap.empreendimentos.length > 0) {
          const primeira = snap.empreendimentos[0];
          setDadosObraId(primeira.id);
          setEmpreendimentos(snap.empreendimentos);
          setObraSelecionada(primeira);
          setProgresso(snap.progresso);
          setEtapas(snap.etapas);
          setMarcos(snap.marcos);
          setLocais(achatarLocaisHierarquia(snap.estruturaFisica));
          setEstruturaFisica(snap.estruturaFisica);
          setEvidencias(snap.evidencias);
          setProtocolos(PROTOCOLOS_SEED);
          setContratos(snap.contratos);
          setCarregando(false);
        }
      } catch (err) {
        console.warn('[EmpresaScreen] Erro na hidratação instantânea:', err);
      }

      // 2. Revalidação em background se conectado
      try {
        const lista = await obrasService.listarEmpreendimentos();
        if (!ativo) return;
        setEmpreendimentos(lista);

        if (lista.length > 0) {
          const primeira = lista[0];
          setObraSelecionada(primeira);
          await carregarDadosObra(primeira.id);
        }
      } catch (erro) {
        if (ativo) setErroCanteiro(true);
        console.warn('[EmpresaScreen] Erro ao listar empreendimentos:', erro);
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    inicializar();

    return () => {
      ativo = false;
    };
  }, [carregarDadosObra]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      if (obraSelecionada) {
        await carregarDadosObra(obraSelecionada.id);
      } else {
        setErroCanteiro(false);
        const lista = await obrasService.listarEmpreendimentos();
        setEmpreendimentos(lista);
        const primeira = lista[0];
        if (primeira) {
          setObraSelecionada(primeira);
          await carregarDadosObra(primeira.id);
        }
      }
    } catch {
      setErroCanteiro(true);
    } finally {
      setRefreshing(false);
    }
  };

  const handleFotoCapturada = (
    uri: string,
    opcoes?: { marcoId?: number | null; localId?: number | null }
  ) => {
    setMarcoPreSelecionadoId(opcoes?.marcoId ?? null);
    setLocalPreSelecionadoId(opcoes?.localId ?? null);
    setFotoModalUri(uri);
    setModalEnvioAberto(true);
  };

  const handleDispararFotoContextual = (opcoes: {
    marcoId?: number | null;
    localId?: number | null;
  }) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const amostraContextual = `${API_BASE_URL}/uploads/empreendimentos/1/evidencias/parque-das-aguas-04.jpeg`;
    handleFotoCapturada(amostraContextual, opcoes);
  };

  const handleSucessoEnvio = async (msg: string) => {
    exibirToast(msg);
    if (obraSelecionada) {
      await carregarDadosObra(obraSelecionada.id);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const obterStatusEvidencia = (ev: EvidenciaBackend): StatusValidacaoEvidencia =>
    ev.status_validacao || 'PENDENTE';

  const dadosDaObraAtiva = obraSelecionada !== null && dadosObraId === obraSelecionada.id;
  const demonstracao = Boolean(usuario
    && Object.hasOwn(USUARIOS_DEMO_HOMOLOGADOS, usuario.email.toLowerCase()));
  const evidenciasDaObra = useMemo(() => {
    if (!dadosDaObraAtiva) return [];
    return evidencias.filter((evidencia) => evidencia.empreendimento_id == null
      || evidencia.empreendimento_id === obraSelecionada?.id);
  }, [dadosDaObraAtiva, evidencias, obraSelecionada?.id]);

  const avancoGlobal = dadosDaObraAtiva && progresso?.empreendimento_id === obraSelecionada?.id
    && typeof progresso.percentual === 'number' && Number.isFinite(progresso.percentual)
    && progresso.percentual >= 0 && progresso.percentual <= 100 ? progresso.percentual : null;
  const pendentes = evidenciasDaObra.filter((item) => obterStatusEvidencia(item) === 'PENDENTE').length;
  const aprovadas = evidenciasDaObra.filter((item) => obterStatusEvidencia(item) === 'VALIDA').length;
  const filtrosAtivos = Boolean(buscaEvidencia.trim()) || filtroValidacao !== 'TODAS' || filtroEtapaId !== null;
  const marcosConcluidos = marcos.filter((marco) => marco.status === 'CONCLUIDO').length;

  function limparFiltrosEvidencia() {
    setBuscaEvidencia('');
    setFiltroValidacao('TODAS');
    setFiltroEtapaId(null);
  }

  const evidenciasFiltradas = useMemo(() => {
    const termo = buscaEvidencia.trim().toLocaleLowerCase('pt-BR');
    const marcosPorId = new Map(marcos.map((marco) => [marco.id, marco]));
    const candidatas = evidenciasDaObra.filter((ev) => {
      if (filtroValidacao !== 'TODAS' && obterStatusEvidencia(ev) !== filtroValidacao) return false;
      if (filtroEtapaId !== null && marcosPorId.get(ev.marco_id)?.etapa_id !== filtroEtapaId) return false;
      return !termo || [ev.descricao_tecnica, ev.local_obra?.nome, ev.marco?.nome, ev.responsavel?.nome]
        .some((valor) => valor?.toLocaleLowerCase('pt-BR').includes(termo));
    });
    return candidatas.sort((a, b) => (Date.parse(b.capturado_em) || 0) - (Date.parse(a.capturado_em) || 0)
      || b.id - a.id);
  }, [evidenciasDaObra, filtroValidacao, filtroEtapaId, buscaEvidencia, marcos]);

  const indiceEvidenciaInspecionada = useMemo(() => {
    if (evidenciaInspecionadaId === null) return -1;
    return evidenciasFiltradas.findIndex((e) => e.id === evidenciaInspecionadaId);
  }, [evidenciaInspecionadaId, evidenciasFiltradas]);

  const evidenciaInspecionada =
    indiceEvidenciaInspecionada >= 0
      ? evidenciasFiltradas[indiceEvidenciaInspecionada]
      : null;

  // Handlers de Auditoria de Evidência (#226, #227, #228)
  const handleSalvarDescricaoEvidencia = async (
    evidenciaId: number,
    descricao: string
  ) => {
    if (!obraSelecionada) return;
    await evidenciasService.atualizarDescricaoEvidencia(
      obraSelecionada.id,
      evidenciaId,
      descricao
    );
    await carregarDadosObra(obraSelecionada.id);
    exibirToast('Laudo técnico atualizado com sucesso.');
  };

  const handleValidarEvidencia = async (
    evidenciaId: number,
    status: StatusValidacaoEvidencia,
    motivo?: string
  ) => {
    if (!obraSelecionada) return;
    await evidenciasService.alterarValidacaoEvidencia(
      obraSelecionada.id,
      evidenciaId,
      status,
      motivo,
      usuario?.nome
    );
    await carregarDadosObra(obraSelecionada.id);
    exibirToast(
      status === 'VALIDA'
        ? 'Evidência homologada pela engenharia.'
        : 'Evidência reprovada e marcada para retrabalho.'
    );
  };

  const handleRemoverEvidencia = async (evidenciaId: number) => {
    if (!obraSelecionada) return;
    await evidenciasService.removerEvidencia(obraSelecionada.id, evidenciaId);
    setEvidenciaInspecionadaId(null);
    await carregarDadosObra(obraSelecionada.id);
    exibirToast('Evidência removida permanentemente.');
  };

  // Handlers de Cronograma e Marcos
  const handleAlternarStatusMarco = async (marco: Marco) => {
    if (!obraSelecionada) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const proximoStatus: StatusMarco =
      marco.status === 'NAO_INICIADO'
        ? 'EM_ANDAMENTO'
        : marco.status === 'EM_ANDAMENTO'
          ? 'CONCLUIDO'
          : 'EM_ANDAMENTO';

    await obrasService.atualizarStatusMarco(
      obraSelecionada.id,
      marco.id,
      proximoStatus
    );
    await carregarDadosObra(obraSelecionada.id);
    exibirToast(`Marco "${marco.nome}" atualizado para ${proximoStatus.replace('_', ' ')}.`);
  };

  const handleCriarObra = async () => {
    if (!novaObraNome.trim()) return;
    setSalvandoModal(true);
    try {
      const criada = await obrasService.criarEmpreendimento({
        nome: novaObraNome.trim(),
        descricao: novaObraDescricao.trim() || 'Empreendimento corporativo',
        endereco: novaObraEndereco.trim() || 'Canteiro Central',
        status: 'EM_ANDAMENTO',
      });
      const lista = await obrasService.listarEmpreendimentos();
      setEmpreendimentos(lista);
      setObraSelecionada(criada);
      await carregarDadosObra(criada.id);
      setModoCriarObra(false);
      setSheetObrasAberto(false);
      setNovaObraNome('');
      exibirToast(`Empreendimento "${criada.nome}" criado e ativado.`);
    } finally {
      setSalvandoModal(false);
    }
  };

  const handleCriarItemCronograma = async () => {
    if (!obraSelecionada || !novoItemCronoNome.trim()) return;
    setSalvandoModal(true);
    try {
      if (tipoNovoItemCrono === 'ETAPA') {
        await obrasService.criarEtapa(obraSelecionada.id, {
          nome: novoItemCronoNome.trim(),
          descricao_tecnica:
            novoItemCronoDesc.trim() || 'Macroetapa técnica de engenharia',
          descricao_cliente:
            novoItemCronoDesc.trim() || 'Nova fase construtiva do empreendimento',
        });
        exibirToast(`Etapa "${novoItemCronoNome.trim()}" adicionada ao cronograma.`);
      } else {
        const etapaAlvo = etapaPaiNovoMarcoId ?? etapas[0]?.id;
        if (etapaAlvo) {
          await obrasService.criarMarco(obraSelecionada.id, etapaAlvo, {
            nome: novoItemCronoNome.trim(),
            descricao_tecnica:
              novoItemCronoDesc.trim() || 'Verificação de conformidade em campo',
            descricao_cliente:
              novoItemCronoDesc.trim() || 'Avanço físico de etapa homologado',
          });
          exibirToast(`Marco "${novoItemCronoNome.trim()}" vinculado à etapa.`);
        }
      }
      await carregarDadosObra(obraSelecionada.id);
      setNovoItemCronoNome('');
      setNovoItemCronoDesc('');
      setSheetCronogramaAberto(false);
    } finally {
      setSalvandoModal(false);
    }
  };

  const handleCriarLocalFisico = async () => {
    if (!obraSelecionada || !novoLocalNome.trim()) return;
    setSalvandoModal(true);
    try {
      await obrasService.criarLocalFisico(obraSelecionada.id, {
        nome: novoLocalNome.trim(),
        tipo: novoLocalTipo,
        parentId: novoLocalPaiId,
      });
      await carregarDadosObra(obraSelecionada.id);
      setNovoLocalNome('');
      setSheetLocalAberto(false);
      exibirToast(`Local físico "${novoLocalNome.trim()}" cadastrado na árvore.`);
    } finally {
      setSalvandoModal(false);
    }
  };

  const handleCriarContrato = async () => {
    if (!obraSelecionada || !novoContratoFornecedor.trim() || !novoContratoEscopo.trim()) {
      return;
    }
    setSalvandoModal(true);
    try {
      await obrasService.criarContrato(obraSelecionada.id, {
        numero_contrato: novoContratoCodigo.trim() || 'CTR-2026/NOVO',
        fornecedor_nome: novoContratoFornecedor.trim(),
        fornecedor_cnpj: novoContratoCnpj.trim() || '00.000.000/0001-00',
        objeto: novoContratoEscopo.trim(),
        valor_total: Number(novoContratoValor) || 150000,
      });
      await carregarDadosObra(obraSelecionada.id);
      setNovoContratoFornecedor('');
      setNovoContratoEscopo('');
      setSheetContratoAberto(false);
      exibirToast('Contrato registrado e vinculado ao empreendimento.');
    } finally {
      setSalvandoModal(false);
    }
  };

  const handleAlternarStatusContrato = async (contrato: ContratoObra) => {
    if (!obraSelecionada) return;
    Haptics.selectionAsync();
    const novoStatus = contrato.status === 'ATIVO' ? 'CONCLUIDO' : 'ATIVO';
    await obrasService.atualizarStatusContrato(contrato.id, novoStatus);
    await carregarDadosObra(obraSelecionada.id);
    exibirToast(`Contrato ${contrato.numero_contrato} marcado como ${novoStatus}.`);
  };

  const renderNoHierarquia = (no: LocalHierarquia, nivel = 0) => {
    // Contagem agregada: o local e todos os descendentes (Bloco > Pavimento > Unidade)
    const idsSubarvore = new Set<number>();
    const coletarIds = (n: LocalHierarquia) => {
      idsSubarvore.add(n.id);
      n.filhos?.forEach(coletarIds);
    };
    coletarIds(no);
    const evidenciasDoNo = evidencias.filter((e) => idsSubarvore.has(e.local_obra_id));
    const qtdEvidenciasNoLocal = evidenciasDoNo.length;
    const qtdPendentesNoLocal = evidenciasDoNo.filter(
      (e) => obterStatusEvidencia(e) === 'PENDENTE'
    ).length;
    const numeroUnidade = no.tipo === 'UNIDADE' ? no.nome.replace(/\D/g, '') : '';
    const compradorVinculado = numeroUnidade
      ? equipeUsuarios.find(
          (u) => u.papel === 'COMPRADOR' && (u.unidade || '').includes(numeroUnidade)
        )
      : undefined;
    const isUnidadeDestaque = Boolean(compradorVinculado);

    return (
      <Animated.View
        key={no.id}
        entering={FadeInDown.delay(Math.min(nivel, 4) * 35).duration(200)}
        style={[
          styles.noHierarquiaContainer,
          nivel > 0 && { marginLeft: 8 },
        ]}
      >
        <View
          style={[
            styles.noHierarquiaCard,
            isUnidadeDestaque && styles.noHierarquiaDestaque,
          ]}
        >
          <View style={styles.noHierarquiaHeader}>
            <View style={styles.noHierarquiaTituloRow}>
              <View
                style={[
                  styles.iconeLocalBox,
                  {
                    backgroundColor:
                      no.tipo === 'BLOCO' || no.tipo === 'TORRE'
                        ? '#E0F2FE'
                        : no.tipo === 'PAVIMENTO'
                          ? '#EDE9FE'
                          : '#D1FAE5',
                    borderColor:
                      no.tipo === 'BLOCO' || no.tipo === 'TORRE'
                        ? '#0284C7'
                        : no.tipo === 'PAVIMENTO'
                          ? '#7C3AED'
                          : '#059669',
                  },
                ]}
              >
                <Icon
                  name={
                    no.tipo === 'BLOCO' || no.tipo === 'TORRE'
                      ? 'building'
                      : no.tipo === 'PAVIMENTO'
                        ? 'layers'
                        : 'home'
                  }
                  size={16}
                  color={
                    no.tipo === 'BLOCO' || no.tipo === 'TORRE'
                      ? '#0284C7'
                      : no.tipo === 'PAVIMENTO'
                        ? '#7C3AED'
                        : '#059669'
                  }
                />
              </View>
              <View style={styles.flex1}>
                <Typography variant="bodyStrong" color="strong">
                  {no.nome}
                </Typography>
                <Typography variant="caption" color="muted">
                  {no.tipo} • ID #{no.id}
                  {isUnidadeDestaque && compradorVinculado
                    ? ` • Comprador: ${compradorVinculado.nome} ${compradorVinculado.sobrenome}`
                    : ''}
                </Typography>
              </View>
            </View>

            <View style={styles.noHierarquiaAcoes}>
              {qtdPendentesNoLocal > 0 ? (
                <Badge
                  label={`${qtdPendentesNoLocal} pend.`}
                  variant="destaqueSuave"
                  size="sm"
                  dot
                />
              ) : null}
              <Badge
                label={`${qtdEvidenciasNoLocal} fotos`}
                variant={qtdEvidenciasNoLocal > 0 ? 'primariaSuave' : 'neutro'}
                size="sm"
              />
              <Pressable
                onPress={() => handleDispararFotoContextual({ localId: no.id })}
                style={styles.botaoCameraMini}
                accessibilityRole="button"
                accessibilityLabel={`Fotografar ${no.nome}`}
              >
                <Icon name="camera" size={15} color={ARDOSIA} />
              </Pressable>
            </View>
          </View>
        </View>

        {no.filhos && no.filhos.length > 0 ? (
          <View style={styles.filhosContainer}>
            {no.filhos.map((filho) => renderNoHierarquia(filho, nivel + 1))}
          </View>
        ) : null}
      </Animated.View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Top Bar Corporativa */}
      <View style={styles.topHeader}>
        <View style={styles.topHeaderLeft}>
          <Image source={require('../../assets/login/constructo-mark.svg')} style={styles.marcaCanteiro}
            contentFit="contain" accessibilityLabel="Constructo" />
          <View style={styles.topHeaderTitleCol}>
            <Typography variant="titleSmall" numberOfLines={1} style={styles.ardosia}>
              {abaAtiva === 'canteiro' ? 'Canteiro' : usuario?.nome || 'Equipe de obra'}
            </Typography>
          </View>
        </View>

        <View style={styles.topHeaderActions}>
          <Button
            label="Visão Cliente"
            variant="secondary"
            size="sm"
            iconName="eye"
            onPress={() => router.push('/cliente')}
          />
          <Pressable
            onPress={handleLogout}
            style={styles.logoutIconBtn}
            accessibilityRole="button"
            accessibilityLabel="Encerrar sessão"
          >
            <Icon name="logout" size={18} color={ConstructoColors.textoSuave} />
          </Pressable>
        </View>
      </View>

      {abaAtiva !== 'canteiro' ? <View style={styles.obraSelectorBar}>
        <Card padding={10} elevated={false} style={styles.obraSelectorPill}
          accessibilityLabel={obraSelecionada ? `Trocar obra, ${obraSelecionada.nome}` : 'Selecionar obra'}
          onPress={() => {
            setModoCriarObra(false);
            setSheetObrasAberto(true);
          }}>
          <Icon name="building" size={18} color={ARDOSIA} />
          <View style={styles.flex1}>
            <Typography variant="bodyStrong" numberOfLines={1} style={styles.ardosia}>
              {obraSelecionada?.nome || (carregando ? 'Carregando obra…' : 'Selecionar obra')}
            </Typography>
            {obraSelecionada ? (
              <Typography variant="caption" color="muted" numberOfLines={1}>
                {[STATUS_OBRA[obraSelecionada.status], obraSelecionada.endereco].filter(Boolean).join(' · ')}
              </Typography>
            ) : null}
          </View>
          <Icon name="chevron-down" size={16} color={ARDOSIA} />
        </Card>
      </View> : null}

      {/* Toast Flutuante */}
      {toastMensagem ? (
        <View style={styles.toastBanner}>
          <Icon name="check-circle" size={16} color={ConstructoColors.textoInvertido} />
          <Typography variant="bodyStrong" color="inverted" style={styles.flex1}>
            {toastMensagem}
          </Typography>
        </View>
      ) : null}

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[styles.scrollContent, abaAtiva === 'canteiro' ? styles.canteiroConteudo : null]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={ARDOSIA}
            colors={[ARDOSIA]}
          />
        }
      >
        {abaAtiva === 'canteiro' ? (
          <View style={styles.canteiro}>
            <Card padding={0} elevated={false} style={styles.canteiroObra}
              accessibilityLabel={obraSelecionada ? `Trocar obra, ${obraSelecionada.nome}` : 'Selecionar obra'}
              onPress={() => {
                setModoCriarObra(false);
                setSheetObrasAberto(true);
              }}>
              <View style={styles.flex1}>
                <Typography variant="display" accessibilityRole="header" style={styles.nomeCanteiro}>
                  {obraSelecionada?.nome ?? (carregando ? 'Carregando obra…' : 'Selecionar obra')}
                </Typography>
                {obraSelecionada ? (
                  <Typography variant="body" color="muted" numberOfLines={2}>
                    {obraSelecionada.endereco || STATUS_OBRA[obraSelecionada.status]}
                  </Typography>
                ) : null}
              </View>
              <Icon name="chevron-down" size={17} color={ARDOSIA} />
            </Card>
            <CameraSelector onFotoCapturada={handleFotoCapturada} demonstracao={demonstracao}
              disabled={!dadosDaObraAtiva} />

            <SincronizadorOffline onSincronizacaoConcluida={() => {
              if (obraSelecionada) void carregarDadosObra(obraSelecionada.id);
            }} />

            {erroCanteiro ? (
              <View style={styles.avisoCanteiro} accessibilityLiveRegion="polite">
                <Typography color="muted">Não foi possível atualizar o canteiro.</Typography>
                <Button label="Tentar novamente" variant="secondary" onPress={handleRefresh} disabled={refreshing} />
              </View>
            ) : null}

            {!dadosDaObraAtiva && !erroCanteiro && (carregando || obraSelecionada) ? (
              <Card elevated={false} style={styles.resumoCanteiro}
                accessibilityLabel="Carregando dados do canteiro">
                <SkeletonLoader width={112} height={17} />
                <SkeletonLoader width={62} height={32} />
                <SkeletonLoader height={8} />
              </Card>
            ) : null}

            {dadosDaObraAtiva ? (
              <>
                <Card elevated={false} style={[styles.resumoCanteiro, styles.medicaoCanteiro]}>
                  <View style={styles.medicaoCabecalho}>
                    <Typography variant="titleMedium" style={styles.ardosia}>Avanço da obra</Typography>
                    {avancoGlobal === null ? (
                      <Typography variant="caption" color="muted">Indisponível</Typography>
                    ) : (
                      <Typography variant="display" tabular style={styles.percentualCanteiro}>
                        {avancoGlobal}%
                      </Typography>
                    )}
                  </View>
                  {avancoGlobal !== null ? (
                    <View accessibilityRole="progressbar" accessibilityLabel="Avanço da obra"
                      accessibilityValue={{ min: 0, max: 100, now: avancoGlobal }}>
                      <View style={styles.trilhaCanteiro}>
                        <View style={[styles.barraCanteiro, { width: `${avancoGlobal}%` }]} />
                        <View style={styles.incrementosCanteiro} pointerEvents="none" aria-hidden>
                          {[0, 1, 2].map((indice) => <View key={indice} style={styles.incrementoCanteiro} />)}
                          <View style={styles.flex1} />
                        </View>
                      </View>
                    </View>
                  ) : null}
                  <View style={styles.resumoSecundario}>
                    <Typography variant="caption" color="muted">
                      {marcos.length ? `${marcosConcluidos} de ${marcos.length} marcos concluídos` : 'Marcos indisponíveis'}
                    </Typography>
                    <Typography variant="caption" color="muted">
                      {aprovadas} {aprovadas === 1 ? 'evidência aprovada' : 'evidências aprovadas'}
                    </Typography>
                  </View>
                </Card>

                <Card elevated={false} padding={0} style={styles.filaCanteiro}
                  accessibilityLabel={`Em auditoria, ${pendentes} ${pendentes === 1 ? 'registro' : 'registros'}`}
                  onPress={() => {
                    limparFiltrosEvidencia();
                    setFiltroValidacao('PENDENTE');
                  }}>
                  <View style={styles.linhaAuditoria}>
                    <View style={[styles.pontoStatus, {
                      backgroundColor: pendentes ? ConstructoColors.ouro : ConstructoColors.bordaFoco,
                    }]} />
                    <Typography variant="bodyStrong" style={styles.ardosia}>Em auditoria</Typography>
                  </View>
                  <Typography variant="bodyStrong" tabular style={[styles.ardosia, styles.totalAuditoria]}>
                    {pendentes}
                  </Typography>
                  <Icon name="chevron-right" size={16} color={ConstructoColors.textoSuave} />
                </Card>

                <View style={styles.tituloEvidencias}>
                  <Typography variant="titleLarge" style={styles.ardosia}>Evidências</Typography>
                  <Button label={filtrosAtivos ? 'Filtros ativos' : 'Filtros'} iconName="filter"
                    variant="ghost" size="sm" textStyle={styles.ardosia}
                    onPress={() => setFiltrosEvidenciaAbertos(true)} />
                </View>
                {filtrosAtivos ? (
                  <View style={styles.linhaResumo}>
                    <Typography variant="caption" color="muted" style={styles.flex1}>
                      {filtroValidacao === 'TODAS' ? 'Resultados filtrados'
                        : FILTROS_VALIDACAO.find((filtro) => filtro.id === filtroValidacao)?.label}
                    </Typography>
                    <Button label="Limpar filtros" variant="ghost" size="sm" textStyle={styles.ardosia}
                      onPress={limparFiltrosEvidencia} />
                  </View>
                ) : null}

                {evidenciasFiltradas.length ? (
                  <View style={styles.listaEvidencias}>
                    {evidenciasFiltradas.map((item) => {
                      const status = obterStatusEvidencia(item);
                      const url = resolverUrlMidia(item.arquivo_url);
                      const data = Date.parse(item.capturado_em);
                      const fonteDemo = fotoDemo({ evidenciaId: item.id, timestampCaptura: data, imagemUrl: url });
                      return (
                        <View key={item.id} style={styles.registro}>
                          <Card padding={0} elevated={false} style={styles.cardEvidenciaItem}
                            accessibilityLabel={`Inspecionar evidência ${item.id}`}
                            onPress={() => setEvidenciaInspecionadaId(item.id)}>
                            <View style={styles.thumbEvidencia}>
                              <Icon name="photo-library" size={20} color={ConstructoColors.textoSuave} />
                              {url ? (
                                <Image source={fonteDemo ?? { uri: url }} style={StyleSheet.absoluteFill}
                                  contentFit="cover" accessible={false} />
                              ) : null}
                            </View>
                            <View style={styles.evidenciaItemBody}>
                              <Typography variant="bodyStrong" numberOfLines={2} style={styles.ardosia}>
                                {item.marco?.nome || item.descricao_tecnica || `Evidência #${item.id}`}
                              </Typography>
                              <Typography variant="caption" color="muted" numberOfLines={2}>
                                {item.local_obra?.nome ?? `Local #${item.local_obra_id}`}
                              </Typography>
                              <View style={styles.linhaEstadoEvidencia}>
                                <Typography variant="caption" style={{ color: ESTADOS_EVIDENCIA[status].cor }}>
                                  {ESTADOS_EVIDENCIA[status].rotulo}
                                </Typography>
                                {Number.isFinite(data) ? (
                                  <Typography variant="caption" color="muted">
                                    {new Date(data).toLocaleDateString('pt-BR')}
                                  </Typography>
                                ) : null}
                              </View>
                            </View>
                            <Icon name="chevron-right" size={16} color={ConstructoColors.textoSuave} />
                          </Card>
                          {status === 'PENDENTE' ? (
                            <Button label="Homologar" variant="ghost" size="sm" iconName="check"
                              textStyle={styles.ardosia} style={styles.acaoRapida}
                              onPress={() => handleValidarEvidencia(item.id, 'VALIDA')} />
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                ) : (
                  <Typography color="muted">
                    {filtrosAtivos ? 'Nenhuma evidência para os filtros selecionados.' : 'Nenhuma evidência registrada.'}
                  </Typography>
                )}
              </>
            ) : !carregando && !obraSelecionada ? (
              <Typography color="muted">Selecione uma obra para registrar e consultar evidências.</Typography>
            ) : null}
          </View>
        ) : (
          <SincronizadorOffline onSincronizacaoConcluida={() => {
            if (obraSelecionada) void carregarDadosObra(obraSelecionada.id);
          }} />
        )}

        {/* =========================================================
            ABA 2: CRONOGRAMA FÍSICO & MARCOS DE ENGENHARIA
           ========================================================= */}
        {abaAtiva === 'cronograma' ? (
          <View style={styles.abaContainer}>
            <View style={styles.cronogramaCabecalho}>
              <View style={styles.flex1}>
                <Typography variant="display" accessibilityRole="header" style={styles.ardosia}>
                Cronograma
                </Typography>
                <Typography variant="caption" color="muted">Etapas e marcos da obra</Typography>
              </View>
              <Button
                label="Novo item"
                accessibilityLabel="Adicionar etapa ou marco ao cronograma"
                variant="secondary"
                size="sm"
                iconName="plus"
                textStyle={styles.ardosia}
                onPress={() => setSheetCronogramaAberto(true)}
              />
            </View>

            {etapas.length > 0 ? (
              <Card elevated={false} style={styles.resumoCronograma}>
                <View style={styles.resumoGeralTopo}>
                  <View>
                    <Typography variant="caption" color="muted">AVANÇO GERAL</Typography>
                    <Typography variant="titleSmall" style={styles.ardosia}>
                      {etapas.length} {etapas.length === 1 ? 'etapa' : 'etapas'}
                    </Typography>
                  </View>
                  <Typography variant="display" tabular style={styles.totalCronograma}>
                    {avancoGlobal !== null ? `${Math.round(avancoGlobal)}%` : '—'}
                  </Typography>
                </View>
                {avancoGlobal !== null ? (
                  <View style={styles.trilhaGeral} accessibilityRole="progressbar"
                    accessibilityLabel="Avanço geral da obra"
                    accessibilityValue={{ min: 0, max: 100, now: avancoGlobal }}>
                    <View style={[styles.avancoGeral, { width: `${avancoGlobal}%` }]} />
                  </View>
                ) : null}
                <View style={styles.estatisticasMarcos}>
                  {[
                    { label: 'Concluídos', quantidade: marcos.filter((marco) => marco.status === 'CONCLUIDO').length, cor: ConstructoColors.sucesso },
                    { label: 'Em curso', quantidade: marcos.filter((marco) => marco.status === 'EM_ANDAMENTO').length, cor: ConstructoColors.azulTecnico },
                    { label: 'Pendentes', quantidade: marcos.filter((marco) => marco.status === 'NAO_INICIADO').length, cor: ConstructoColors.ouro },
                  ].map((item) => (
                    <View key={item.label} style={styles.estatisticaMarco}>
                      <Typography variant="titleMedium" tabular style={{ color: item.cor }}>
                        {item.quantidade}
                      </Typography>
                      <Typography variant="caption" color="muted">{item.label}</Typography>
                    </View>
                  ))}
                </View>
              </Card>
            ) : null}

            {etapas.map((etapa, etapaIndex) => {
              const marcosDaEtapa = marcos.filter((m) => m.etapa_id === etapa.id);
              const concluidos = marcosDaEtapa.filter(
                (m) => m.status === 'CONCLUIDO'
              ).length;
              const progItem = progresso?.etapas?.find((pe) => pe.etapa_id === etapa.id);
              const percEtapa = Math.round(
                progItem?.percentual ??
                  (marcosDaEtapa.length > 0
                    ? (concluidos / marcosDaEtapa.length) * 100
                    : 0)
              );

              const percentualEtapa = Math.min(100, Math.max(0, percEtapa));
              const etapaAberta = etapasAbertas.has(etapa.id);
              const estadoEtapa = percentualEtapa >= 100
                ? { label: 'Concluída', cor: ConstructoColors.sucesso, badge: 'sucesso' as const }
                : percentualEtapa > 0
                  ? { label: 'Em execução', cor: ConstructoColors.azulTecnico, badge: 'azul' as const }
                  : { label: 'Planejada', cor: ConstructoColors.textoSuave, badge: 'neutro' as const };
              return (
                <Animated.View key={etapa.id} entering={FadeInDown.delay(Math.min(etapaIndex, 6) * 45).duration(200)}
                  style={styles.etapaCard}>
                  <Card padding={0} elevated={false} expanded={etapaAberta}
                    accessibilityLabel={`Etapa ${etapa.ordem}, ${etapa.nome}, ${estadoEtapa.label}, ${percEtapa}%, ${etapaAberta ? 'recolher' : 'ver marcos'}`}
                    style={styles.cabecalhoEtapaPressionavel}
                    onPress={() => setEtapasAbertas((abertas) => {
                      const novas = new Set(abertas);
                      if (novas.has(etapa.id)) novas.delete(etapa.id);
                      else novas.add(etapa.id);
                      return novas;
                    })}>
                    <View style={styles.etapaHeader}>
                      <View style={styles.etapaIdentificacao}>
                        <View style={[styles.numeroEtapa, { backgroundColor: etapaAberta ? '#E8F1FE' : ConstructoColors.superficieSutil }]}>
                          <Typography variant="caption" tabular style={[styles.numeroEtapaTexto, { color: etapaAberta ? ConstructoColors.azulTecnico : ConstructoColors.textoSuave }]}>
                            {String(etapa.ordem).padStart(2, '0')}
                          </Typography>
                        </View>
                        <View style={styles.etapaTituloLinha}>
                          <Typography variant="titleMedium" numberOfLines={2} style={styles.ardosia}>
                            {etapa.nome}
                          </Typography>
                          <Typography variant="caption" style={{ color: estadoEtapa.cor }}>
                            {estadoEtapa.label}
                          </Typography>
                        </View>
                      </View>
                      <View style={styles.etapaProgressoColuna}>
                        <Typography variant="titleMedium" tabular style={[styles.percentualEtapa, { color: estadoEtapa.cor }]}>
                          {percEtapa}%
                        </Typography>
                        <Icon name={etapaAberta ? 'chevron-down' : 'chevron-right'} size={17}
                          color={ConstructoColors.textoSuave} />
                      </View>
                    </View>
                    <View style={styles.resumoEtapaLinha}>
                      <View style={styles.trilhaCronograma} accessibilityRole="progressbar"
                        accessibilityLabel={`Avanço de ${etapa.nome}`}
                        accessibilityValue={{ min: 0, max: 100, now: percentualEtapa }}>
                        <View style={[styles.avancoCronograma, { width: `${percentualEtapa}%`, backgroundColor: estadoEtapa.cor }]} />
                      </View>
                      <Typography variant="caption" color="muted">
                        {marcosDaEtapa.length ? `${concluidos}/${marcosDaEtapa.length}` : '—'}
                      </Typography>
                    </View>
                  </Card>

                  {etapaAberta ? (
                  <View style={[styles.listaMarcosEtapa, { borderLeftColor: estadoEtapa.cor }]}>
                    {etapa.descricao_tecnica ? (
                      <Typography variant="caption" color="muted" style={styles.descricaoEtapa}>
                        {etapa.descricao_tecnica}
                      </Typography>
                    ) : null}
                    {marcosDaEtapa.map((marco) => {
                      const qtdFotosMarco = evidencias.filter(
                        (e) => e.marco_id === marco.id
                      ).length;
                      const protocoloDoMarco = protocolos.find(
                        (p) => p.marco_id === marco.id
                      );

                      const estadoMarco = marco.status === 'CONCLUIDO'
                        ? { rotulo: 'Concluído', cor: ConstructoColors.sucesso, icone: 'check-circle' as const, badge: 'sucesso' as const }
                        : marco.status === 'EM_ANDAMENTO'
                          ? { rotulo: 'Em execução', cor: ConstructoColors.azulTecnico, icone: 'clock' as const, badge: 'azul' as const }
                          : { rotulo: 'Não iniciado', cor: ConstructoColors.ouro, icone: 'layers' as const, badge: 'destaqueSuave' as const };
                      return (
                        <View key={marco.id} style={styles.marcoRowCard}
                          accessibilityLabel={`${marco.nome}, ${estadoMarco.rotulo}, ${qtdFotosMarco} ${qtdFotosMarco === 1 ? 'foto' : 'fotos'}`}>
                          <View style={styles.marcoRowTop}>
                            <View style={styles.flex1}>
                              <Typography variant="bodyStrong" numberOfLines={2} style={styles.ardosia}>
                                {marco.nome}
                              </Typography>
                              <View style={styles.estadoMarcoLinha}>
                                <Icon name={estadoMarco.icone} size={13} color={estadoMarco.cor} />
                                <Typography variant="caption" style={{ color: estadoMarco.cor }}>
                                  {estadoMarco.rotulo}
                                </Typography>
                              </View>
                              {qtdFotosMarco > 0 ? (
                                <Typography variant="caption" color="muted" style={styles.contagemFotosMarco}>
                                  {qtdFotosMarco} {qtdFotosMarco === 1 ? 'foto' : 'fotos'}
                                </Typography>
                              ) : null}
                            </View>
                          </View>

                          <View style={styles.marcoAcoesRow}>
                              <Button
                              label={marco.status === 'NAO_INICIADO' ? 'Iniciar' : marco.status === 'EM_ANDAMENTO' ? 'Concluir' : 'Reabrir'}
                              accessibilityLabel={marco.status === 'NAO_INICIADO' ? `Iniciar ${marco.nome}`
                                : marco.status === 'EM_ANDAMENTO' ? `Concluir ${marco.nome}` : `Reabrir ${marco.nome}`}
                              variant={marco.status === 'EM_ANDAMENTO' ? 'primary' : 'secondary'}
                              size="sm"
                              style={marco.status === 'EM_ANDAMENTO' ? styles.botaoArdosia : null}
                              textStyle={marco.status === 'EM_ANDAMENTO' ? null : styles.ardosia}
                              iconName={
                                marco.status === 'CONCLUIDO' ? 'sync' : 'check-circle'
                              }
                              onPress={() => handleAlternarStatusMarco(marco)}
                            />

                            {protocoloDoMarco ? (
                              <Button
                                label="Protocolo"
                                accessibilityLabel={`Ver protocolo de ${marco.nome}`}
                                variant="secondary"
                                size="sm"
                                style={styles.botaoSecundarioCompacto}
                                iconName="document"
                                textStyle={styles.ardosia}
                                onPress={() => setMarcoProtocoloAtivo(marco)}
                              />
                            ) : null}

                            <Button
                                label="Foto"
                              accessibilityLabel={`Fotografar ${marco.nome}`}
                              variant="ghost"
                              size="sm"
                              style={styles.botaoFotoCompacto}
                              iconName="camera"
                              textStyle={styles.ardosia}
                              onPress={() =>
                                handleDispararFotoContextual({ marcoId: marco.id })
                              }
                            />
                          </View>
                        </View>
                      );
                    })}
                  </View>
                  ) : null}
                </Animated.View>
              );
            })}
          </View>
        ) : null}

        {/* =========================================================
            ABA 3: ESTRUTURA FÍSICA HIERÁRQUICA (BLOCOS / UNIDADES)
           ========================================================= */}
        {abaAtiva === 'estrutura' ? (
          <View style={styles.abaContainer}>
            <View style={styles.secaoHeader}>
              <View style={styles.flex1}>
                <Typography variant="display" accessibilityRole="header" style={styles.ardosia}>
                  Estrutura
                </Typography>
              </View>
              <Button
                label="Novo local"
                variant="primary"
                size="sm"
                iconName="plus"
                onPress={() => {
                  setNovoLocalPaiId(locais[0]?.id ?? null);
                  setSheetLocalAberto(true);
                }}
              />
            </View>

            <Card elevated={false} style={styles.resumoEstruturaCard}>
              <View style={styles.resumoEstruturaItem}>
                <Typography variant="titleMedium" color="primary" tabular>
                  {locais.filter((l) => l.tipo === 'BLOCO' || l.tipo === 'TORRE').length}
                </Typography>
                <Typography variant="caption" color="muted">
                  Blocos / Torres
                </Typography>
              </View>
              <View style={styles.divisorVertical} />
              <View style={styles.resumoEstruturaItem}>
                <Typography variant="titleMedium" color="strong" tabular>
                  {locais.filter((l) => l.tipo === 'PAVIMENTO').length}
                </Typography>
                <Typography variant="caption" color="muted">
                  Pavimentos
                </Typography>
              </View>
              <View style={styles.divisorVertical} />
              <View style={styles.resumoEstruturaItem}>
                <Typography variant="titleMedium" color="accent" tabular>
                  {locais.filter((l) => l.tipo === 'UNIDADE').length}
                </Typography>
                <Typography variant="caption" color="muted">
                  Unidades
                </Typography>
              </View>
            </Card>

            <View style={styles.arvoreWrapper}>
              {estruturaFisica.map((noRaiz) => renderNoHierarquia(noRaiz, 0))}
            </View>
          </View>
        ) : null}

        {/* =========================================================
            ABA 4: CONTRATOS DE EMPREITEIRAS & EQUIPE TÉCNICA
           ========================================================= */}
        {abaAtiva === 'contratos' ? (
          <View style={styles.abaContainer}>
            <View style={styles.secaoHeader}>
              <View style={styles.flex1}>
                <Typography variant="display" accessibilityRole="header" style={styles.ardosia}>
                  Contratos
                </Typography>
              </View>
              <Button
                label="Novo contrato"
                variant="primary"
                size="sm"
                iconName="plus"
                onPress={() => setSheetContratoAberto(true)}
              />
            </View>

            <Button label="Contratos e medições" variant="secondary" iconName="contract"
              accessibilityLabel="Abrir contratos e medições" onPress={() => setSheetContratosAberto(true)} />

            {contratos.map((ctr, ctrIndex) => {
              const percMedido = Math.round(ctr.percentual_medido || 0);
              const valorMedidoCalculado = Math.round(
                (ctr.valor_total * percMedido) / 100
              );

              return (
                <Animated.View key={ctr.id} entering={FadeInDown.delay(Math.min(ctrIndex, 6) * 45).duration(200)}>
                <Card elevated={false} style={styles.contratoCard}>
                  <View style={styles.contratoTopRow}>
                    <Typography variant="mono" style={{ color: '#7C3AED', fontWeight: '800' }}>
                      {ctr.numero_contrato}
                    </Typography>
                    <Badge
                      label={ctr.status}
                      variant={
                        ctr.status === 'ATIVO'
                          ? 'esmeralda'
                          : ctr.status === 'CONCLUIDO'
                            ? 'azul'
                            : 'laranja'
                      }
                      size="sm"
                      dot
                    />
                  </View>

                  <Typography variant="titleSmall" color="strong">
                    {ctr.fornecedor_nome}
                  </Typography>
                  <Typography variant="caption" color="muted">
                    CNPJ: {ctr.fornecedor_cnpj} • Vigência até {ctr.data_fim_prevista}
                  </Typography>

                  <Typography variant="body" color="default">
                    {ctr.objeto}
                  </Typography>

                  <View style={styles.contratoValoresRow}>
                    <View>
                      <Typography variant="label" color="muted">
                        VALOR CONTRATADO
                      </Typography>
                      <Typography variant="bodyStrong" color="strong" tabular>
                        R$ {ctr.valor_total.toLocaleString('pt-BR')}
                      </Typography>
                    </View>
                    <View style={styles.alignRight}>
                      <Typography variant="label" color="muted">
                        MEDIÇÃO ACUMULADA ({percMedido}%)
                      </Typography>
                      <Typography variant="bodyStrong" color="primary" tabular>
                        R$ {valorMedidoCalculado.toLocaleString('pt-BR')}
                      </Typography>
                    </View>
                  </View>

                  <View style={styles.barraTrilha}>
                    <View
                      style={[
                        styles.barraPreenchimento,
                        { width: `${Math.min(100, percMedido)}%` },
                      ]}
                    />
                  </View>

                  <View style={styles.contratoFooter}>
                    <Button
                      label={
                        ctr.status === 'ATIVO'
                          ? 'Marcar como Concluído'
                          : 'Reativar Contrato'
                      }
                      variant="secondary"
                      size="sm"
                      iconName="check"
                      onPress={() => handleAlternarStatusContrato(ctr)}
                    />
                  </View>
                </Card>
                </Animated.View>
              );
            })}

            {/* Equipe & Stakeholders Credenciados */}
            <View style={[styles.secaoHeader, { marginTop: 8 }]}>
              <View>
                <Typography variant="titleMedium" color="strong">
                  Equipe e compradores
                </Typography>
              </View>
              <Badge label={`${equipeUsuarios.length} ativos`} variant="neutro" size="sm" />
            </View>

            <View style={styles.listaEquipe}>
              {equipeUsuarios.map((membro) => (
                <Card key={membro.id} style={styles.membroCard}>
                  <View style={styles.avatarMembro}>
                    <Icon
                      name={
                        membro.papel === 'COMPRADOR'
                          ? 'home'
                          : membro.papel === 'ADMIN'
                            ? 'shield-check'
                            : 'user'
                      }
                      size={18}
                      color={ARDOSIA}
                    />
                  </View>
                  <View style={styles.flex1}>
                    <Typography variant="bodyStrong" color="strong">
                      {membro.nome} {membro.sobrenome}
                    </Typography>
                    <Typography variant="caption" color="muted">
                      {membro.email} • {membro.unidade || 'Equipe Central'}
                    </Typography>
                  </View>
                  <Badge
                    label={membro.papel}
                    variant={
                      membro.papel === 'COMPRADOR' ? 'destaque' : 'primariaSuave'
                    }
                    size="sm"
                  />
                </Card>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      {/* Navegação Inferior Corporativa (4 Abas) */}
      <BottomTabBar<AbaEmpresa>
        iconOnly
        activeTab={abaAtiva}
        activeColor={ARDOSIA}
        onSelectTab={(tab) => setAbaAtiva(tab)}
        tabs={[
          {
            value: 'canteiro',
            label: 'Canteiro',
            iconName: 'camera',
          },
          {
            value: 'cronograma',
            label: 'Cronograma',
            iconName: 'calendar',
          },
          {
            value: 'estrutura',
            label: 'Estrutura',
            iconName: 'layers',
          },
          {
            value: 'contratos',
            label: 'Contratos',
            iconName: 'contract',
          },
        ]}
      />

      <BottomSheet visible={filtrosEvidenciaAbertos} title="Filtrar evidências"
        onClose={() => setFiltrosEvidenciaAbertos(false)}>
        <View style={styles.sheetStack}>
          <Input label="Buscar" placeholder="Local, marco ou responsável" leftIcon="search"
            focusColor={ARDOSIA} selectionColor={ARDOSIA} value={buscaEvidencia} onChangeText={setBuscaEvidencia} />
          <Typography variant="bodyStrong" style={styles.ardosia}>Validação</Typography>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled" contentContainerStyle={styles.filtrosRow}>
            {FILTROS_VALIDACAO.map(({ id, label }) => (
              <Button key={id} label={label} size="sm"
                variant={filtroValidacao === id ? 'primary' : 'secondary'}
                style={filtroValidacao === id ? styles.botaoArdosia : null}
                onPress={() => setFiltroValidacao(id)} />
            ))}
          </ScrollView>
          {etapas.length ? (
            <>
              <Typography variant="bodyStrong" style={styles.ardosia}>Etapa</Typography>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled" contentContainerStyle={styles.filtrosRow}>
                {[null, ...etapas].map((etapa) => {
                  const id = etapa?.id ?? null;
                  return <Button key={id ?? 'todas'} label={etapa?.nome ?? 'Todas as etapas'} size="sm"
                    variant={filtroEtapaId === id ? 'primary' : 'secondary'}
                    style={filtroEtapaId === id ? styles.botaoArdosia : null} onPress={() => setFiltroEtapaId(id)} />;
                })}
              </ScrollView>
            </>
          ) : null}
          <View style={styles.acoesFiltroCanteiro}>
            <Button label="Limpar" variant="ghost" onPress={limparFiltrosEvidencia} />
            <Button label="Ver registros" style={styles.botaoArdosia} onPress={() => setFiltrosEvidenciaAbertos(false)} />
          </View>
        </View>
      </BottomSheet>

      {/* Modal de Submissão Rápida em 3 Cliques */}
      <SubmissaoRapidaModal
        visible={modalEnvioAberto}
        onClose={() => setModalEnvioAberto(false)}
        fotoUri={fotoModalUri}
        empreendimentoId={obraSelecionada?.id || 1}
        etapas={etapas}
        marcos={marcos}
        locais={locais}
        localObraIdPadrao={locais[0]?.id || 1}
        marcoIdInicial={marcoPreSelecionadoId}
        localIdInicial={localPreSelecionadoId}
        autorNome={usuario?.nome}
        onSucesso={handleSucessoEnvio}
      />

      {/* Inspetor de Evidência & Validação (#226, #227, #228) */}
      <InspetorEvidenciaSheet
        visible={evidenciaInspecionada !== null && !lightboxUrl}
        evidencia={evidenciaInspecionada}
        indiceAtual={Math.max(0, indiceEvidenciaInspecionada)}
        totalEvidencias={evidenciasFiltradas.length}
        onClose={() => setEvidenciaInspecionadaId(null)}
        onAnterior={() => {
          if (indiceEvidenciaInspecionada > 0) {
            setEvidenciaInspecionadaId(
              evidenciasFiltradas[indiceEvidenciaInspecionada - 1].id
            );
          }
        }}
        onProxima={() => {
          if (indiceEvidenciaInspecionada < evidenciasFiltradas.length - 1) {
            setEvidenciaInspecionadaId(
              evidenciasFiltradas[indiceEvidenciaInspecionada + 1].id
            );
          }
        }}
        onAmpliarImagem={(url) => setLightboxUrl(url)}
        onSalvarDescricao={handleSalvarDescricaoEvidencia}
        onValidar={handleValidarEvidencia}
        onRemover={handleRemoverEvidencia}
      />

      {/* Lightbox Fullscreen de Inspeção Visual */}
      <ImageLightbox
        visible={Boolean(lightboxUrl)}
        imageUrl={lightboxUrl}
        onClose={() => setLightboxUrl(null)}
      />

      {/* Bottom Sheet: Contratos e Boletins de Medição */}
      <ContratosSheet
        visible={sheetContratosAberto}
        empreendimentoId={obraSelecionada?.id ?? null}
        onClose={() => setSheetContratosAberto(false)}
      />

      {/* Bottom Sheet: Trocar ou Criar Novo Empreendimento */}
      <BottomSheet
        visible={sheetObrasAberto}
        onClose={() => setSheetObrasAberto(false)}
        title={modoCriarObra ? 'Novo Empreendimento' : 'Selecionar obra'}
        subtitle={
          modoCriarObra
            ? 'Cadastre uma nova obra na carteira da construtora'
            : 'Alterne entre as obras sob sua responsabilidade técnica'
        }
      >
        {!modoCriarObra ? (
          <View style={styles.sheetStack}>
            {empreendimentos.map((obra) => {
              const selecionada = obra.id === obraSelecionada?.id;
              return (
                <Card
                  key={obra.id}
                  selected={selecionada}
                  onPress={() => {
                    setObraSelecionada(obra);
                    limparFiltrosEvidencia();
                    setEvidenciaInspecionadaId(null);
                    carregarDadosObra(obra.id);
                    setSheetObrasAberto(false);
                  }}
                  style={styles.obraOptionCard}
                >
                  <View style={styles.flex1}>
                    <Typography variant="bodyStrong" color="strong">
                      {obra.nome}
                    </Typography>
                    <Typography variant="caption" color="muted">
                      {obra.endereco || 'Canteiro central'} • {obra.status}
                    </Typography>
                  </View>
                  <Badge
                    label={selecionada ? 'Ativa' : 'Selecionar'}
                    variant={selecionada ? 'primariaSuave' : 'neutro'}
                    size="sm"
                  />
                </Card>
              );
            })}

            <Button
              label="Cadastrar Novo Empreendimento"
              variant="primary"
              iconName="plus"
              fullWidth
              onPress={() => setModoCriarObra(true)}
            />
          </View>
        ) : (
          <View style={styles.sheetStack}>
            <Input
              label="Nome do Empreendimento"
              placeholder="Ex: Residencial Horizonte Sul"
              value={novaObraNome}
              onChangeText={setNovaObraNome}
              leftIcon="building"
            />
            <Input
              label="Descrição Técnica"
              placeholder="Torre residencial de alto padrão..."
              value={novaObraDescricao}
              onChangeText={setNovaObraDescricao}
            />
            <Input
              label="Endereço do Canteiro"
              placeholder="Av. Engenheiro Roberto Freire, 900"
              value={novaObraEndereco}
              onChangeText={setNovaObraEndereco}
              leftIcon="location"
            />
            <View style={styles.rowInputs}>
              <View style={styles.flex1}>
                <Button
                  label="Voltar"
                  variant="secondary"
                  fullWidth
                  onPress={() => setModoCriarObra(false)}
                />
              </View>
              <View style={styles.flex1}>
                <Button
                  label="Criar Obra"
                  variant="primary"
                  fullWidth
                  loading={salvandoModal}
                  onPress={handleCriarObra}
                />
              </View>
            </View>
          </View>
        )}
      </BottomSheet>

      {/* Bottom Sheet: Criar Etapa ou Marco */}
      <BottomSheet
        visible={sheetCronogramaAberto}
        onClose={() => setSheetCronogramaAberto(false)}
        title="Adicionar ao cronograma"

      >
        <View style={styles.sheetStack}>
          <SegmentedControl
            value={tipoNovoItemCrono}
            onChange={setTipoNovoItemCrono}
            options={[
              { value: 'MARCO', label: 'Novo Marco', iconName: 'check-circle' },
              { value: 'ETAPA', label: 'Nova Etapa', iconName: 'layers' },
            ]}
          />

          {tipoNovoItemCrono === 'MARCO' && etapas.length > 0 ? (
            <View style={styles.subSecaoModal}>
              <Typography variant="label" color="muted">
                VINCULAR À ETAPA
              </Typography>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filtrosRow}
              >
                {etapas.map((et) => {
                  const ativo = etapaPaiNovoMarcoId === et.id;
                  return (
                    <Pressable
                      key={et.id}
                      onPress={() => setEtapaPaiNovoMarcoId(et.id)}
                      style={[styles.chipFiltro, ativo && styles.chipFiltroAtivo]}
                    >
                      <Typography
                        variant="caption"
                        color={ativo ? 'inverted' : 'strong'}
                      >
                        {et.nome}
                      </Typography>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          <Input
            label={
              tipoNovoItemCrono === 'MARCO'
                ? 'Título do Marco Técnico'
                : 'Nome da Macroetapa'
            }
            placeholder={
              tipoNovoItemCrono === 'MARCO'
                ? 'Ex: Concretagem da Laje do 2º Pavimento'
                : 'Ex: Esquadrias e Fachada'
            }
            value={novoItemCronoNome}
            onChangeText={setNovoItemCronoNome}
          />

          <Input
            label="Descrição Técnica / Critério de Aceite"
            placeholder="Ex: Verificação de prumo, estanqueidade e resistência..."
            value={novoItemCronoDesc}
            onChangeText={setNovoItemCronoDesc}
          />

          <Button
            label="Salvar no Cronograma"
            variant="primary"
            iconName="check"
            fullWidth
            loading={salvandoModal}
            onPress={handleCriarItemCronograma}
          />
        </View>
      </BottomSheet>

      {/* Bottom Sheet: Novo local Físico */}
      <BottomSheet
        visible={sheetLocalAberto}
        onClose={() => setSheetLocalAberto(false)}
        title="Novo local"

      >
        <View style={styles.sheetStack}>
          <SegmentedControl
            value={novoLocalTipo}
            onChange={setNovoLocalTipo}
            options={[
              { value: 'BLOCO', label: 'Bloco' },
              { value: 'PAVIMENTO', label: 'Pavimento' },
              { value: 'UNIDADE', label: 'Unidade' },
            ]}
          />

          {novoLocalTipo !== 'BLOCO' && locais.length > 0 ? (
            <View style={styles.subSecaoModal}>
              <Typography variant="label" color="muted">
                LOCAL PAI (BLOCO OU PAVIMENTO)
              </Typography>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filtrosRow}
              >
                {locais
                  .filter(
                    (l) =>
                      l.tipo === 'BLOCO' ||
                      l.tipo === 'TORRE' ||
                      l.tipo === 'PAVIMENTO'
                  )
                  .map((loc) => {
                    const ativo = novoLocalPaiId === loc.id;
                    return (
                      <Pressable
                        key={loc.id}
                        onPress={() => setNovoLocalPaiId(loc.id)}
                        style={[styles.chipFiltro, ativo && styles.chipFiltroAtivo]}
                      >
                        <Typography
                          variant="caption"
                          color={ativo ? 'inverted' : 'strong'}
                        >
                          {loc.nome}
                        </Typography>
                      </Pressable>
                    );
                  })}
              </ScrollView>
            </View>
          ) : null}

          <Input
            label="Identificação do Local"
            placeholder="Ex: Unidade 302 ou 3º Pavimento"
            value={novoLocalNome}
            onChangeText={setNovoLocalNome}
            leftIcon="location"
          />

          <Button
            label="Adicionar Local Físico"
            variant="primary"
            iconName="plus"
            fullWidth
            loading={salvandoModal}
            onPress={handleCriarLocalFisico}
          />
        </View>
      </BottomSheet>

      {/* Bottom Sheet: Novo contrato */}
      <BottomSheet
        visible={sheetContratoAberto}
        onClose={() => setSheetContratoAberto(false)}
        title="Novo contrato"

      >
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={styles.sheetStack}>
            <View style={styles.rowInputs}>
              <View style={styles.flex1}>
                <Input
                  label="Código"
                  value={novoContratoCodigo}
                  onChangeText={setNovoContratoCodigo}
                />
              </View>
              <View style={styles.flex1}>
                <Input
                  label="Valor (R$)"
                  value={novoContratoValor}
                  onChangeText={setNovoContratoValor}
                  keyboardType="numeric"
                />
              </View>
            </View>

            <Input
              label="Razão Social / Fornecedor"
              placeholder="Ex: Atlas Elevadores e Montagens Ltda"
              value={novoContratoFornecedor}
              onChangeText={setNovoContratoFornecedor}
              leftIcon="building"
            />

            <Input
              label="CNPJ"
              value={novoContratoCnpj}
              onChangeText={setNovoContratoCnpj}
            />

            <Input
              label="Escopo Técnico Contratado"
              placeholder="Fornecimento e instalação de 2 elevadores sociais..."
              value={novoContratoEscopo}
              onChangeText={setNovoContratoEscopo}
              multiline
            />

            <Button
              label="Homologar Contrato"
              variant="primary"
              iconName="check"
              fullWidth
              loading={salvandoModal}
              onPress={handleCriarContrato}
            />
          </View>
        </ScrollView>
      </BottomSheet>

      {/* Bottom Sheet: Protocolo de Exigências do Marco */}
      <BottomSheet
        visible={marcoProtocoloAtivo !== null}
        onClose={() => setMarcoProtocoloAtivo(null)}
        title={marcoProtocoloAtivo?.nome || 'Protocolo de Qualidade'}
        subtitle="Checklist normativo de evidências para homologação do marco"
      >
        {marcoProtocoloAtivo ? (
          <View style={styles.sheetStack}>
            {protocolos
              .filter((p) => p.marco_id === marcoProtocoloAtivo.id)
              .map((prot) => (
                <View key={prot.id} style={styles.sheetStack}>
                  <Typography variant="body" color="muted">
                    {prot.descricao}
                  </Typography>
                  {prot.itens.map((item) => (
                    <Card key={item.id} subtle style={styles.itemProtocoloCard}>
                      <Icon
                        name="shield-check"
                        size={18}
                        color={ARDOSIA}
                      />
                      <View style={styles.flex1}>
                        <Typography variant="bodyStrong" color="strong">
                          {item.nome}
                        </Typography>
                        <Typography variant="caption" color="muted">
                          {item.descricao || 'Verificação normativa de campo'} •{' '}
                          {item.obrigatorio ? 'Obrigatório' : 'Opcional'}
                        </Typography>
                      </View>
                    </Card>
                  ))}
                </View>
              ))}

            <Button
              label="Capturar Evidência para este Marco"
              variant="primary"
              iconName="camera"
              fullWidth
              onPress={() => {
                const idMarco = marcoProtocoloAtivo.id;
                setMarcoProtocoloAtivo(null);
                handleDispararFotoContextual({ marcoId: idMarco });
              }}
            />
          </View>
        ) : null}
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ConstructoColors.fundoPainel,
  },
  flex1: {
    flex: 1,
  },
  alignRight: {
    alignItems: 'flex-end',
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: ConstructoColors.superficie,
    borderBottomWidth: 1,
    borderBottomColor: ConstructoColors.borda,
  },
  topHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  topHeaderTitleCol: {
    flex: 1,
    minWidth: 0,
  },
  marcaCanteiro: { width: 20, height: 24 },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  topHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoutIconBtn: {
    width: 36,
    height: 36,
    borderRadius: ConstructoRadius.button,
    borderWidth: 1,
    borderColor: ConstructoColors.borda,
    backgroundColor: ConstructoColors.superficieSutil,
    alignItems: 'center',
    justifyContent: 'center',
  },
  obraSelectorBar: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: ConstructoColors.superficieSutil,
    borderBottomWidth: 1,
    borderBottomColor: ConstructoColors.borda,
  },
  obraSelectorPill: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ardosia: { color: ARDOSIA },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: ConstructoRadius.card,
    backgroundColor: ARDOSIA,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  abaContainer: {
    gap: 16,
  },
  cronogramaCabecalho: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 2, marginBottom: 3 },
  canteiroConteudo: { paddingHorizontal: 18, paddingTop: 20 },
  canteiro: { gap: 14 },
  canteiroObra: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'transparent',
    borderWidth: 0,
    marginBottom: 2,
  },
  nomeCanteiro: { color: ARDOSIA, fontSize: 29, lineHeight: 34, letterSpacing: -1 },
  resumoCanteiro: { gap: 9 },
  medicaoCanteiro: { padding: 14, borderRadius: 12, gap: 9 },
  medicaoCabecalho: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  percentualCanteiro: { color: ARDOSIA, fontSize: 32, lineHeight: 38, letterSpacing: -1.2 },
  avisoCanteiro: { gap: 8, alignItems: 'flex-start' },
  trilhaCanteiro: { height: 9, overflow: 'hidden', backgroundColor: ConstructoColors.borda, borderRadius: 2 },
  barraCanteiro: { height: '100%', backgroundColor: ARDOSIA },
  incrementosCanteiro: { ...StyleSheet.absoluteFill, flexDirection: 'row' },
  incrementoCanteiro: { flex: 1, borderRightWidth: 2, borderRightColor: ConstructoColors.superficie },
  filaCanteiro: {
    minHeight: 49,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 0,
    borderRightWidth: 0,
    borderRadius: 0,
    backgroundColor: 'transparent',
  },
  linhaAuditoria: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  pontoStatus: { width: 6, height: 6, borderRadius: 3 },
  totalAuditoria: { minWidth: 24, textAlign: 'right' },
  linhaResumo: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  resumoSecundario: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 },
  tituloEvidencias: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  botaoArdosia: { backgroundColor: ARDOSIA, borderColor: ARDOSIA },
  acoesFiltroCanteiro: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  secaoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  filtrosRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  chipFiltro: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: ConstructoRadius.full,
    borderWidth: 1,
    borderColor: ConstructoColors.borda,
    backgroundColor: ConstructoColors.superficie,
  },
  chipFiltroAtivo: {
    backgroundColor: ARDOSIA,
    borderColor: ARDOSIA,
  },
  listaEvidencias: { marginTop: -7 },
  registro: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ConstructoColors.borda,
  },
  cardEvidenciaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    borderWidth: 0,
    borderRadius: 0,
    backgroundColor: 'transparent',
    paddingVertical: 10,
  },
  acaoRapida: { alignSelf: 'flex-start', marginLeft: 66, marginTop: -5, marginBottom: 2, paddingHorizontal: 0 },
  thumbEvidencia: {
    width: 55,
    height: 55,
    borderRadius: ConstructoRadius.xs,
    overflow: 'hidden',
    backgroundColor: ConstructoColors.superficieSutil,
    alignItems: 'center',
    justifyContent: 'center',
  },
  evidenciaItemBody: { flex: 1, minWidth: 0, gap: 3 },
  linhaEstadoEvidencia: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  resumoCronograma: { gap: 13, padding: 14, borderRadius: 14, borderColor: ConstructoColors.borda },
  resumoGeralTopo: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  totalCronograma: { color: ConstructoColors.textoArdosia, fontSize: 34, lineHeight: 39, letterSpacing: -0.8 },
  trilhaGeral: { height: 8, borderRadius: ConstructoRadius.full, backgroundColor: ConstructoColors.borda, overflow: 'hidden' },
  avancoGeral: { height: '100%', backgroundColor: ARDOSIA, borderRadius: ConstructoRadius.full },
  estatisticasMarcos: { flexDirection: 'row', alignItems: 'stretch' },
  estatisticaMarco: { flex: 1, alignItems: 'center', gap: 2, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: ConstructoColors.borda },
  etapaCard: { gap: 8, marginBottom: 2 },
  cabecalhoEtapaPressionavel: {
    paddingHorizontal: 13,
    paddingVertical: 12,
    gap: 9,
    borderWidth: 1,
    borderRadius: 13,
    borderColor: ConstructoColors.borda,
    backgroundColor: ConstructoColors.superficie,
  },
  etapaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  etapaIdentificacao: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  numeroEtapa: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  numeroEtapaTexto: { fontWeight: '700' },
  etapaTituloLinha: { flex: 1, minWidth: 0, gap: 2 },
  etapaProgressoColuna: { alignItems: 'flex-end', flexDirection: 'row', gap: 5 },
  percentualEtapa: { fontSize: 19, lineHeight: 24, letterSpacing: -0.2 },
  resumoEtapaLinha: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  trilhaCronograma: {
    flex: 1,
    height: 5,
    borderRadius: ConstructoRadius.full,
    backgroundColor: ConstructoColors.borda,
    overflow: 'hidden',
  },
  avancoCronograma: { height: '100%', backgroundColor: ARDOSIA, borderRadius: ConstructoRadius.full },
  barraTrilha: {
    height: 8,
    borderRadius: ConstructoRadius.full,
    backgroundColor: ConstructoColors.superficieSutil,
    borderWidth: 1,
    borderColor: ConstructoColors.borda,
    overflow: 'hidden',
  },
  barraPreenchimento: {
    height: '100%',
    backgroundColor: ARDOSIA,
  },
  listaMarcosEtapa: { marginHorizontal: 9, paddingLeft: 12, paddingBottom: 3, borderLeftWidth: 3, borderRadius: 2 },
  descricaoEtapa: { paddingVertical: 8 },
  marcoRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 9,
    paddingBottom: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: ConstructoColors.borda,
  },
  marcoRowTop: {
    flex: 1,
    minWidth: 0,
  },
  metaMarco: { gap: 4, marginTop: 3 },
  estadoMarcoLinha: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  contagemFotosMarco: { marginTop: 2 },
  marcoAcoesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  botaoSecundarioCompacto: { paddingHorizontal: 9 },
  botaoFotoCompacto: { paddingHorizontal: 8 },
  resumoEstruturaCard: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 14,
  },
  resumoEstruturaItem: {
    alignItems: 'center',
    gap: 2,
  },
  divisorVertical: {
    width: 1,
    height: 28,
    backgroundColor: ConstructoColors.borda,
  },
  arvoreWrapper: {
    gap: 10,
  },
  noHierarquiaContainer: {
    gap: 8,
  },
  noHierarquiaCard: {
    backgroundColor: ConstructoColors.superficie,
    borderWidth: 1,
    borderColor: ConstructoColors.borda,
    borderRadius: ConstructoRadius.card,
    padding: 12,
  },
  noHierarquiaDestaque: {
    borderColor: ConstructoColors.bordaFoco,
    backgroundColor: ConstructoColors.superficieSutil,
  },
  noHierarquiaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  noHierarquiaTituloRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconeLocalBox: {
    width: 32,
    height: 32,
    borderRadius: ConstructoRadius.button,
    backgroundColor: ConstructoColors.superficieSutil,
    borderWidth: 1,
    borderColor: ConstructoColors.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noHierarquiaAcoes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  botaoCameraMini: {
    width: 44,
    height: 44,
    borderRadius: ConstructoRadius.button,
    borderWidth: 1,
    borderColor: ConstructoColors.bordaFoco,
    backgroundColor: ConstructoColors.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filhosContainer: {
    gap: 8,
  },
  contratoCard: {
    gap: 10,
  },
  contratoTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  contratoValoresRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
  },
  contratoFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  listaEquipe: {
    gap: 8,
  },
  membroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
  },
  avatarMembro: {
    width: 38,
    height: 38,
    borderRadius: ConstructoRadius.full,
    backgroundColor: ConstructoColors.superficieSutil,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetStack: {
    gap: 12,
  },
  obraOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    gap: 10,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 10,
  },
  subSecaoModal: {
    gap: 6,
  },
  itemProtocoloCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 10,
  },
});
