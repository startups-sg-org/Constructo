import React, { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Icon, SkeletonLoader, Typography } from '../../components/ui';
import { ConstructoColors } from '../../constants/theme';
import type { PostagemFeedSocial } from '../../types/feed';
import type { Etapa, Marco, ProgressoEmpreendimento } from '../../types/obras';

interface CronogramaObraProps {
  nomeObra?: string;
  etapas: Etapa[];
  marcos: Marco[];
  progresso: ProgressoEmpreendimento | null;
  posts: PostagemFeedSocial[];
  carregando: boolean;
  inicializado: boolean;
  erro: boolean;
  onRefresh: () => Promise<void>;
  onVerFotos: (etapaId: number) => void;
}

const ARDOSIA = ConstructoColors.textoArdosia;

function percentualValido(valor: number | null | undefined) {
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 && valor <= 100
    ? valor : undefined;
}

export function CronogramaObra({
  nomeObra,
  etapas,
  marcos,
  progresso,
  posts,
  carregando,
  inicializado,
  erro,
  onRefresh,
  onVerFotos,
}: CronogramaObraProps) {
  const [abertas, setAbertas] = useState<ReadonlySet<number>>(() => new Set());

  const linhas = useMemo(() => {
    const resumos = progresso?.etapas?.length ? progresso.etapas : progresso?.macroetapas ?? [];
    const porId = new Map(resumos.map((resumo) => [resumo.etapa_id, resumo]));
    const linhasCatalogo = etapas.map((etapa) => ({
      id: etapa.id,
      nome: etapa.nome,
      descricao: etapa.descricao_cliente,
      ordem: etapa.ordem,
      resumo: porId.get(etapa.id),
    }));
    const idsCatalogo = new Set(etapas.map((etapa) => etapa.id));
    const linhasResumo = resumos.filter((resumo) => !idsCatalogo.has(resumo.etapa_id)).map((resumo) => ({
      id: resumo.etapa_id,
      nome: resumo.nome,
      descricao: null,
      ordem: resumo.ordem ?? Number.MAX_SAFE_INTEGER,
      resumo,
    }));
    return [...linhasCatalogo, ...linhasResumo].sort((a, b) => a.ordem - b.ordem || a.id - b.id);
  }, [etapas, progresso]);

  const total = percentualValido(progresso?.percentual);
  const inicial = carregando && !inicializado && total === undefined && linhas.length === 0;

  function alternarEtapa(id: number) {
    setAbertas((anteriores) => {
      const proximas = new Set(anteriores);
      if (proximas.has(id)) proximas.delete(id);
      else proximas.add(id);
      return proximas;
    });
  }

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.conteudo}
      refreshControl={<RefreshControl refreshing={carregando && !inicial}
        onRefresh={onRefresh} tintColor={ARDOSIA} colors={[ARDOSIA]} />}
    >
      <View style={styles.cabecalho}>
        <Typography variant="display" accessibilityRole="header" style={styles.ardosia}>
          Cronograma
        </Typography>
        {nomeObra ? <Typography variant="body" color="muted">{nomeObra}</Typography> : null}
      </View>

      {inicial ? (
        <View accessible accessibilityLabel="Carregando cronograma" accessibilityState={{ busy: true }}
          style={styles.skeleton}>
          <Card elevated={false} style={styles.resumo}>
            <SkeletonLoader width={128} height={16} />
            <SkeletonLoader width={76} height={33} />
            <SkeletonLoader height={9} />
          </Card>
          {[0, 1, 2, 3].map((linha) => (
            <View key={linha} style={styles.skeletonLinha}>
              <SkeletonLoader width={32} height={32} borderRadius={16} />
              <View style={styles.skeletonNome}>
                <SkeletonLoader width="55%" height={15} />
                <SkeletonLoader width="36%" height={12} />
              </View>
            </View>
          ))}
        </View>
      ) : (
        <>
          <Card elevated={false} style={styles.resumo}>
            <Typography variant="titleSmall" style={styles.ardosia}>Avanço da obra</Typography>
            {total === undefined ? (
              <Typography color="muted">Progresso indisponível</Typography>
            ) : (
              <>
                <Typography variant="display" tabular style={[styles.ardosia, styles.total]}>
                  {total}%
                </Typography>
                <View style={styles.trilhaProgresso} accessibilityRole="progressbar"
                  accessibilityLabel="Avanço da obra" accessibilityValue={{ min: 0, max: 100, now: total }}>
                  <View style={[styles.avanco, { width: `${total}%` }]} />
                </View>
              </>
            )}
          </Card>

          {erro ? (
            <View style={styles.aviso} accessibilityLiveRegion="polite">
              <Typography color="muted">Não foi possível atualizar o cronograma.</Typography>
              <Button label="Tentar novamente" variant="secondary" textStyle={styles.ardosia}
                disabled={carregando} onPress={onRefresh} />
            </View>
          ) : null}

          {linhas.length === 0 && !erro ? (
            <Typography color="muted">As etapas do cronograma ainda não estão disponíveis.</Typography>
          ) : null}

          <View>
            {linhas.map(({ id, nome, descricao, resumo }, index) => {
              const progressoEtapa = percentualValido(resumo?.percentual);
              const estado = resumo?.status;
              const rotulo = estado === 'CONCLUIDO' ? 'Concluída'
                : estado === 'EM_ANDAMENTO' ? 'Em andamento'
                  : estado === 'NAO_INICIADO' ? 'Não iniciada' : 'Estado indisponível';
              const mostrando = abertas.has(id);
              const ultima = index === linhas.length - 1;
              const marcosDaEtapa = mostrando
                ? marcos.filter((marco) => marco.etapa_id === id).sort((a, b) => a.ordem - b.ordem || a.id - b.id)
                : [];
              const ultimaFoto = mostrando ? posts.find((post) => post.etapa.id === id && post.imagemUrl) : undefined;

              return (
                <View key={id} style={styles.linha}>
                  <View style={styles.colunaTrilha} pointerEvents="none">
                    {index > 0 ? <View style={styles.linhaSuperior} /> : null}
                    {!ultima ? <View style={styles.linhaInferior} /> : null}
                  </View>
                  <Card padding={0} elevated={false} style={styles.botaoEtapa} expanded={mostrando}
                    accessibilityLabel={`${nome}, ${rotulo}, ${progressoEtapa === undefined ? 'percentual indisponível' : `${progressoEtapa}%`}`}
                    onPress={() => alternarEtapa(id)}>
                    <View style={[styles.no, estado === 'CONCLUIDO' ? styles.noConcluido : null,
                      estado === 'EM_ANDAMENTO' ? styles.noAtivo : null]}>
                      {estado === 'CONCLUIDO' ? <Icon name="check" size={17} color={ConstructoColors.textoInvertido} /> : null}
                      {estado === 'EM_ANDAMENTO' ? <Icon name="clock" size={16} color={ARDOSIA} /> : null}
                      {!estado ? <Icon name="info" size={14} color={ConstructoColors.textoSuave} /> : null}
                    </View>
                    <View style={styles.etapaNome}>
                      <Typography variant="titleMedium" style={styles.ardosia}>{nome}</Typography>
                      <Typography variant="caption" color="muted">{rotulo}</Typography>
                    </View>
                    {progressoEtapa !== undefined ? (
                      <Typography variant="bodyStrong" tabular style={styles.ardosia}>{progressoEtapa}%</Typography>
                    ) : <Typography variant="caption" color="muted">—</Typography>}
                    <Icon name={mostrando ? 'chevron-down' : 'chevron-right'} size={17} color={ConstructoColors.textoSuave} />
                  </Card>

                  {mostrando ? (
                    <View style={styles.detalhes}>
                      {descricao ? <Typography>{descricao}</Typography> : null}
                      {marcosDaEtapa.length ? marcosDaEtapa.map((marco) => (
                        <View key={marco.id} style={styles.marco}>
                          <Typography variant="bodyStrong" style={styles.ardosia}>{marco.nome}</Typography>
                          <Typography variant="caption" color="muted">
                            {marco.status === 'CONCLUIDO' ? 'Concluído'
                              : marco.status === 'EM_ANDAMENTO' ? 'Em andamento'
                                : marco.status === 'NAO_INICIADO' ? 'Não iniciado' : 'Estado indisponível'}
                          </Typography>
                          {marco.descricao_cliente ? <Typography variant="caption">{marco.descricao_cliente}</Typography> : null}
                        </View>
                      )) : <Typography variant="caption" color="muted">Marcos indisponíveis.</Typography>}
                      {ultimaFoto ? (
                        <>
                          {ultimaFoto.timestampCaptura && ultimaFoto.dataExibicao !== 'Recentemente' ? (
                            <Typography variant="caption" color="muted">Última foto · {ultimaFoto.dataExibicao}</Typography>
                          ) : null}
                          <Button label="Ver fotos da etapa" iconName="photo-library" variant="secondary"
                            textStyle={styles.ardosia} onPress={() => onVerFotos(id)} />
                        </>
                      ) : null}
                    </View>
                  ) : null}
                  {!ultima ? <View style={styles.divisoria} /> : null}
                </View>
              );
            })}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  conteudo: { padding: 16, paddingBottom: 28, gap: 18, flexGrow: 1 },
  cabecalho: { gap: 4 },
  ardosia: { color: ARDOSIA },
  resumo: { gap: 8 },
  total: { fontSize: 41, lineHeight: 46, letterSpacing: -1.4 },
  trilhaProgresso: { height: 10, backgroundColor: ConstructoColors.borda, borderRadius: 5, overflow: 'hidden' },
  avanco: { height: '100%', backgroundColor: ARDOSIA, borderRadius: 5 },
  aviso: { gap: 8, alignItems: 'flex-start' },
  linha: { position: 'relative' },
  colunaTrilha: { position: 'absolute', left: 15, top: 0, bottom: 0, width: 2 },
  linhaSuperior: { position: 'absolute', width: 2, top: 0, height: 34, backgroundColor: ConstructoColors.borda },
  linhaInferior: { position: 'absolute', width: 2, top: 34, bottom: 0, backgroundColor: ConstructoColors.borda },
  botaoEtapa: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  no: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: ConstructoColors.borda,
    backgroundColor: ConstructoColors.fundoPainel,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noAtivo: { borderColor: ARDOSIA },
  noConcluido: { borderColor: ARDOSIA, backgroundColor: ARDOSIA },
  etapaNome: { flex: 1, minWidth: 0, gap: 2, paddingVertical: 8 },
  detalhes: { marginLeft: 44, paddingBottom: 12, gap: 9 },
  marco: { gap: 2, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: ConstructoColors.borda },
  divisoria: { marginLeft: 44, height: StyleSheet.hairlineWidth, backgroundColor: ConstructoColors.borda },
  skeleton: { gap: 9 },
  skeletonLinha: { flexDirection: 'row', alignItems: 'center', height: 59, gap: 12 },
  skeletonNome: { flex: 1, gap: 6 },
});
