import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import {
  Badge,
  BottomSheet,
  BottomTabBar,
  Button,
  Card,
  Icon,
  StampChancela,
  Typography,
} from '../components/ui';
import { ConstructoColors, ConstructoRadius } from '../constants/theme';
import { useAuth } from '../context/auth-context';
import {
  Empreendimento,
  Etapa,
  Marco,
  ProgressoEmpreendimento,
} from '../types/obras';
import { PostagemFeedSocial } from '../types/feed';
import { obrasService } from '../services/obras.service';
import { evidenciasService } from '../services/evidencias.service';
import { projetarEvidenciasParaFeed } from '../features/feed/feed.adapter';
import { POSTS_FEED_DEMO } from '../features/feed/demo-feed-seed';
import { snapshotStore, USUARIOS_DEMO_HOMOLOGADOS } from '../services/demo-seed';
import { AvatarPerfil } from '../features/cliente/avatar-perfil';
import { CronogramaObra } from '../features/cliente/cronograma-obra';
import { FeedLista } from '../features/cliente/feed-lista';

type AbaCliente = 'feed' | 'cronograma' | 'unidade' | 'perfil';

const UNIDADES_COMPRADOR = [
  { id: '202', rotulo: 'Bloco A • Unidade 202', pavimento: '2º Pavimento', area: '78,40 m²' },
  { id: '201', rotulo: 'Bloco A • Unidade 201', pavimento: '2º Pavimento', area: '78,40 m²' },
];

export default function ClienteScreen() {
  const router = useRouter();
  const { usuario, logout } = useAuth();

  const [abaAtiva, setAbaAtiva] = useState<AbaCliente>('feed');
  const [etapaFeed, setEtapaFeed] = useState<number | null>(null);
  const [obra, setObra] = useState<Empreendimento | null>(null);
  const [etapas, setEtapas] = useState<Etapa[]>([]);
  const [marcos, setMarcos] = useState<Marco[]>([]);
  const [progresso, setProgresso] = useState<ProgressoEmpreendimento | null>(null);
  const [postsFeed, setPostsFeed] = useState<PostagemFeedSocial[]>([]);
  const [carregando, setCarregando] = useState<boolean>(true);
  const [cronogramaInicializado, setCronogramaInicializado] = useState(false);
  const [erroFeed, setErroFeed] = useState(false);
  const atualizando = useRef(false);

  const [selecaoUnidade, setSelecaoUnidade] = useState<{ conta: string; id: string } | null>(null);
  const [senhaAberta, setSenhaAberta] = useState(false);
  const [modalUnidadeAberto, setModalUnidadeAberto] = useState(false);
  const [notifWhatsapp, setNotifWhatsapp] = useState(true);
  const [notifEmail, setNotifEmail] = useState(true);

  const isGestorPreview =
    usuario?.papel === 'GESTOR' || usuario?.papel === 'ADMIN';

  const nomeUsuario = [usuario?.nome, usuario?.sobrenome].filter(Boolean).join(' ') || 'Minha conta';
  const demonstracao = Boolean(usuario && Object.hasOwn(USUARIOS_DEMO_HOMOLOGADOS, usuario.email.toLowerCase()));
  const unidadeDaConta = usuario?.unidade?.trim() || '';
  const unidades = demonstracao ? UNIDADES_COMPRADOR : unidadeDaConta ? [{
    id: unidadeDaConta, rotulo: unidadeDaConta, pavimento: '', area: '',
  }] : [];
  const idEscolhido = selecaoUnidade?.conta === usuario?.email ? selecaoUnidade?.id : undefined;
  const unidadeSelecionada = unidades.find((unidade) => unidade.id === (idEscolhido ?? unidadeDaConta))
    ?? unidades[0] ?? { id: '', rotulo: 'Nenhuma unidade vinculada', pavimento: '', area: '' };

  const carregarFeedCompleto = useCallback(async () => {
    if (atualizando.current) return;
    atualizando.current = true;
    setCarregando(true);
    setErroFeed(false);
    try {
      const listaObras = await obrasService.listarEmpreendimentos();
      if (listaObras.length === 0) {
        if (demonstracao) {
          const snap = await snapshotStore.obter();
          const obraLocal = snap.empreendimentos[0] ?? null;
          const progressoLocal = snap.progresso.empreendimento_id === obraLocal?.id ? snap.progresso : null;
          const feedLocal = projetarEvidenciasParaFeed(
            snap.evidencias.filter((evidencia) => evidencia.empreendimento_id == null
              || evidencia.empreendimento_id === obraLocal?.id),
            snap.etapas,
            snap.marcos,
            progressoLocal
          );
          setObra(obraLocal);
          setEtapas(snap.etapas);
          setMarcos(snap.marcos);
          setProgresso(progressoLocal);
          setPostsFeed(obraLocal?.id === 1 ? [...feedLocal, ...POSTS_FEED_DEMO] : feedLocal);
        } else {
          setObra(null);
          setEtapas([]);
          setMarcos([]);
          setProgresso(null);
          setPostsFeed([]);
        }
        return;
      }

      const obraAtiva = listaObras[0];
      const [etapasData, evidencias, progressoData] = await Promise.all([
        obrasService.listarEtapas(obraAtiva.id),
        evidenciasService.listarEvidencias(obraAtiva.id, { aceitarListaVazia: true }),
        obrasService.obterProgresso(obraAtiva.id).catch(() => null),
      ]);

      const marcosPromises = etapasData.map((e) =>
        obrasService.listarMarcos(obraAtiva.id, e.id, { manterDadosDaFonte: true }).catch(() => [])
      );
      const marcosResultados = await Promise.all(marcosPromises);
      const todosMarcos = marcosResultados.flat();
      const progressoDaObra = progressoData?.empreendimento_id === obraAtiva.id ? progressoData : null;
      const feedSocial = projetarEvidenciasParaFeed(
        evidencias.filter((evidencia) => evidencia.empreendimento_id == null
          || evidencia.empreendimento_id === obraAtiva.id),
        etapasData,
        todosMarcos,
        progressoDaObra
      );

      setObra(obraAtiva);
      setEtapas(etapasData);
      setMarcos(todosMarcos);
      setProgresso(progressoDaObra);
      setPostsFeed(demonstracao && obraAtiva.id === 1
        ? [...feedSocial, ...POSTS_FEED_DEMO]
        : feedSocial);
    } catch (erro) {
      console.warn('[ClienteScreen] Erro ao carregar feed social da obra:', erro);
      setErroFeed(true);
    } finally {
      atualizando.current = false;
      setCronogramaInicializado(true);
      setCarregando(false);
    }
  }, [demonstracao]);

  useEffect(() => {
    let ativo = true;

    async function inicializarFeed() {
      // 1. Resposta imediata em 0ms a partir do snapshot local para não travar com skeletons
      try {
        if (!demonstracao) {
          if (ativo) await carregarFeedCompleto();
          return;
        }
        const snap = await snapshotStore.obter();
        if (!ativo) return;
        if (snap.empreendimentos.length > 0) {
          setObra(snap.empreendimentos[0]);
        }
        setEtapas(snap.etapas);
        setMarcos(snap.marcos);
        const progressoLocal = snap.progresso.empreendimento_id === snap.empreendimentos[0]?.id
          ? snap.progresso : null;
        setProgresso(progressoLocal);

        const feedInstantaneo = projetarEvidenciasParaFeed(
          snap.evidencias.filter((evidencia) => evidencia.empreendimento_id == null
            || evidencia.empreendimento_id === snap.empreendimentos[0]?.id),
          snap.etapas,
          snap.marcos,
          progressoLocal
        );
        setPostsFeed(snap.empreendimentos[0]?.id === 1
          ? [...feedInstantaneo, ...POSTS_FEED_DEMO]
          : feedInstantaneo);
        setCronogramaInicializado(true);
        setCarregando(false);
      } catch (err) {
        console.warn('[ClienteScreen] Erro no carregamento instantâneo:', err);
      }

      if (ativo) await carregarFeedCompleto();
    }

    inicializarFeed();

    return () => {
      ativo = false;
    };
  }, [carregarFeedCompleto]);

  const voltarAoCronograma = useCallback(() => {
    setEtapaFeed(null);
    setAbaAtiva('cronograma');
  }, []);

  useEffect(() => {
    if (abaAtiva !== 'feed' || etapaFeed === null) return;
    const inscricao = BackHandler.addEventListener('hardwareBackPress', () => {
      voltarAoCronograma();
      return true;
    });
    return () => inscricao.remove();
  }, [abaAtiva, etapaFeed, voltarAoCronograma]);

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topBar}>
        <Image source={require('../../assets/login/constructo-mark.svg')} style={styles.feedMark}
          contentFit="contain" accessibilityLabel="Constructo" />
      </View>

      <View style={{ flex: 1 }}>
        {abaAtiva === 'feed' ? (
          <FeedLista
            posts={postsFeed}
            conteudoDemo={demonstracao}
            etapaInicialId={etapaFeed}
            onVoltarCronograma={etapaFeed === null ? undefined : voltarAoCronograma}
            conta={usuario?.email}
            nomeUsuario={nomeUsuario}
            obraId={obra?.id}
            nomeObra={obra?.nome || 'Minha obra'}
            progressoGlobal={progresso}
            carregando={carregando}
            erro={erroFeed}
            onRefresh={carregarFeedCompleto}
          />
        ) : null}

        <View
          style={[StyleSheet.absoluteFill, abaAtiva !== 'cronograma' ? styles.abaOculta : null]}
          aria-hidden={abaAtiva !== 'cronograma'}
          pointerEvents={abaAtiva === 'cronograma' ? 'auto' : 'none'}
          importantForAccessibility={abaAtiva === 'cronograma' ? 'auto' : 'no-hide-descendants'}
        >
          <CronogramaObra
            key={obra?.id ?? 'sem-obra'}
            nomeObra={obra?.nome}
            etapas={etapas}
            marcos={marcos}
            progresso={progresso}
            posts={postsFeed}
            carregando={carregando}
            inicializado={cronogramaInicializado}
            erro={erroFeed}
            onRefresh={carregarFeedCompleto}
            onVerFotos={(etapaId) => {
              setEtapaFeed(etapaId);
              setAbaAtiva('feed');
            }}
          />
        </View>

        {abaAtiva === 'unidade' ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.tabScrollContent}
          >
            {/* Card Principal da Unidade */}
            <Card style={styles.unidadeHeroCard}>
              <View style={styles.unidadeHeaderRow}>
                <View style={styles.unidadeIconBox}>
                  <Icon name="home" size={22} color={ConstructoColors.textoArdosia} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Badge label="CONTRATO ATIVO & ADIMPLENTE" variant="neutro" size="sm" dot textStyle={styles.ardosia} />
                  <Typography variant="titleLarge" style={styles.ardosia}>
                    {unidadeSelecionada.rotulo}
                  </Typography>
                  <Typography variant="caption" color="muted">
                    {[obra?.nome || usuario?.empreendimento, unidadeSelecionada.pavimento].filter(Boolean).join(' · ')}
                  </Typography>
                </View>
              </View>

              {unidades.length > 1 ? (
                <Button label="Trocar unidade" rightIconName="chevron-down" variant="secondary"
                  textStyle={styles.ardosia} onPress={() => setModalUnidadeAberto(true)} />
              ) : null}

              <View style={styles.specsGrid}>
                <View style={styles.specBox}>
                  <Typography variant="label" color="muted">
                    ÁREA PRIVATIVA
                  </Typography>
                  <Typography variant="titleSmall" style={styles.ardosia} tabular>
                    {unidadeSelecionada.area || 'Não informada'}
                  </Typography>
                </View>
                <View style={styles.specBox}>
                  <Typography variant="label" color="muted">
                    TIPOLOGIA
                  </Typography>
                  <Typography variant="titleSmall" style={styles.ardosia}>
                    3 Quartos (1 Suíte)
                  </Typography>
                </View>
                <View style={styles.specBox}>
                  <Typography variant="label" color="muted">
                    GARAGEM
                  </Typography>
                  <Typography variant="titleSmall" style={styles.ardosia}>
                    2 Vagas Cobertas
                  </Typography>
                </View>
                <View style={styles.specBox}>
                  <Typography variant="label" color="muted">
                    CHAVES PREVISTAS
                  </Typography>
                  <Typography variant="titleSmall" style={styles.ardosia}>
                    Nov/2027
                  </Typography>
                </View>
              </View>
            </Card>

            {/* Responsabilidade Técnica & Chancela do Empreendimento */}
            <View style={{ gap: 8 }}>
              <Typography variant="label" color="muted">
                RESPONSABILIDADE TÉCNICA & CERTIDÃO DA OBRA
              </Typography>
              <StampChancela
                status="HOMOLOGADO"
                tom={{ frente: ConstructoColors.textoArdosia, fundo: ConstructoColors.superficieSutil }}
                codigoArt="ART-2026/0948120"
                responsavelTecnico="Eng. Rafael Nogueira"
                registroCrea="CREA-TO 506.912/D"
                dataHora="03/NOV/2026 • REG. IMÓVEIS R-3/114.892"
                coordenadasGps="-23.5874, -46.6812 (WGS84)"
              />
            </View>

            {/* Preferências de Notificação de Avanço */}
            <Card style={styles.notifCard}>
              <Typography variant="label" color="muted">
                ALERTAS DE NOVAS FOTOS E AVANÇOS (+%)
              </Typography>
              <View style={styles.switchLine}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Typography variant="bodyStrong" style={styles.ardosia}>
                    Notificações via WhatsApp
                  </Typography>
                  <Typography variant="caption" color="muted">
                    Receber aviso imediato quando uma etapa da Unidade {unidadeSelecionada.id} avançar
                  </Typography>
                </View>
                <Switch
                  value={notifWhatsapp}
                  onValueChange={(v) => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setNotifWhatsapp(v);
                  }}
                  trackColor={{
                    false: ConstructoColors.borda,
                    true: ConstructoColors.textoArdosia,
                  }}
                />
              </View>

              <View style={styles.divider} />

              <View style={styles.switchLine}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Typography variant="bodyStrong" style={styles.ardosia}>
                    Relatório Quinzenal por E-mail
                  </Typography>
                  <Typography variant="caption" color="muted">
                    Enviado para {usuario?.email || 'comprador@constructo.com.br'}
                  </Typography>
                </View>
                <Switch
                  value={notifEmail}
                  onValueChange={(v) => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setNotifEmail(v);
                  }}
                  trackColor={{
                    false: ConstructoColors.borda,
                    true: ConstructoColors.textoArdosia,
                  }}
                />
              </View>
            </Card>
          </ScrollView>
        ) : null}
        {abaAtiva === 'perfil' ? (
          <ScrollView contentContainerStyle={styles.tabScrollContent}>
            <View style={styles.perfilCabecalho}>
              <AvatarPerfil nome={nomeUsuario} email={usuario?.email} tamanho={64} />
              <View style={styles.perfilInfo}>
                <Typography variant="titleLarge" accessibilityRole="header" style={styles.ardosia}>
                  {nomeUsuario}
                </Typography>
                {usuario?.email ? <Typography color="muted">{usuario.email}</Typography> : null}
              </View>
            </View>
            {usuario ? (
              <>
                <Card elevated={false} style={styles.perfilDados}>
                  <Typography variant="titleMedium" style={styles.ardosia}>Informações da conta</Typography>
                  {[
                    ['Telefone', usuario.telefone],
                    ['Empreendimento', usuario.empreendimento],
                    ['Unidade', usuario.unidade],
                  ].map(([rotulo, valor]) => valor ? (
                    <View key={rotulo} style={styles.perfilDado}>
                      <Typography variant="caption" color="muted">{rotulo}</Typography>
                      <Typography style={styles.ardosia}>{valor}</Typography>
                    </View>
                  ) : null)}
                  <Button label="Senha" iconName="shield-check" rightIconName="chevron-right"
                    variant="secondary" textStyle={styles.ardosia} onPress={() => setSenhaAberta(true)} />
                </Card>
                {isGestorPreview ? (
                  <Button label="Voltar para Engenharia" iconName="switch-role" variant="secondary"
                    onPress={() => router.replace('/empresa')} />
                ) : null}
                <Button label="Sair da conta" variant="danger" iconName="logout" onPress={handleLogout} />
              </>
            ) : (
              <Button label="Entrar na conta" variant="secondary" onPress={() => router.replace('/login')} />
            )}
          </ScrollView>
        ) : null}
      </View>


      <BottomTabBar<AbaCliente>
        iconOnly
        tabs={[
          {
            value: 'feed',
            label: 'Feed da Obra',
            iconName: 'feed',
          },
          {
            value: 'cronograma',
            label: 'Cronograma',
            iconName: 'chart',
          },
          {
            value: 'unidade',
            label: 'Meu Imóvel',
            iconName: 'home',
          },
          {
            value: 'perfil',
            label: 'Perfil',
            icon: <AvatarPerfil nome={nomeUsuario} email={usuario?.email} tamanho={26} />,
          },
        ]}
        activeTab={abaAtiva}
        onSelectTab={(aba) => {
          if (aba !== 'feed') setEtapaFeed(null);
          setAbaAtiva(aba);
        }}
      />

      <BottomSheet visible={senhaAberta} onClose={() => setSenhaAberta(false)} title="Senha">
        <Typography color="muted">
          Para solicitar uma nova senha, fale com o responsável pela sua conta na construtora.
        </Typography>
      </BottomSheet>

      {/* Bottom Sheet Seletor de Unidade */}
      <BottomSheet
        visible={modalUnidadeAberto}
        onClose={() => setModalUnidadeAberto(false)}
        title="Selecionar Unidade"
        subtitle="Alternar entre seus imóveis vinculados no empreendimento"
      >
        <View style={{ gap: 10 }}>
          {unidades.map((unid) => {
            const ativo = unid.id === unidadeSelecionada.id;
            return (
              <Card
                key={unid.id}
                onPress={() => {
                  if (usuario) setSelecaoUnidade({ conta: usuario.email, id: unid.id });
                  setModalUnidadeAberto(false);
                }}
                style={[styles.unidadeOptionCard, ativo ? styles.unidadeAtiva : null]}
              >
                <Icon
                  name="home"
                  size={18}
                  color={ativo ? ConstructoColors.textoArdosia : ConstructoColors.textoSuave}
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <Typography variant="bodyStrong" color="strong">
                    {unid.rotulo}
                  </Typography>
                  <Typography variant="caption" color="muted">
                    {unid.pavimento} • Área privativa {unid.area}
                  </Typography>
                </View>
                {ativo ? (
                  <Icon name="check" size={18} color={ConstructoColors.textoArdosia} />
                ) : null}
              </Card>
            );
          })}
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ConstructoColors.fundoPainel,
  },
  topBar: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ConstructoColors.borda,
    backgroundColor: ConstructoColors.superficie,
  },
  feedMark: { width: 20, height: 24 },
  ardosia: { color: ConstructoColors.textoArdosia },
  perfilCabecalho: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8 },
  perfilInfo: { flex: 1, minWidth: 0, gap: 4 },
  perfilDados: { gap: 12 },
  perfilDado: { gap: 3 },
  unidadeAtiva: { borderColor: ConstructoColors.textoArdosia },
  tabScrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  abaOculta: { opacity: 0 },
  unidadeHeroCard: {
    gap: 16,
  },
  unidadeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  unidadeIconBox: {
    width: 48,
    height: 48,
    borderRadius: ConstructoRadius.card,
    backgroundColor: ConstructoColors.superficieSutil,
    borderWidth: 1,
    borderColor: ConstructoColors.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  specsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  specBox: {
    width: '47%',
    flexGrow: 1,
    backgroundColor: ConstructoColors.superficieSutil,
    borderWidth: 1,
    borderColor: ConstructoColors.borda,
    borderRadius: ConstructoRadius.field,
    padding: 12,
    gap: 4,
  },
  notifCard: {
    gap: 12,
  },
  switchLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  divider: {
    height: 1,
    backgroundColor: ConstructoColors.borda,
  },
  unidadeOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});
