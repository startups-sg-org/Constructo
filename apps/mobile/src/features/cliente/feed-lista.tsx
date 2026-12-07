import React, { useMemo, useRef, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { BottomSheet, Button, FeedCardSkeleton, Icon, Input, Typography } from '../../components/ui';
import { ConstructoColors } from '../../constants/theme';
import type { PostagemFeedSocial } from '../../types/feed';
import type { ProgressoEmpreendimento } from '../../types/obras';
import { formatarDataAmigavel } from '../feed/feed.adapter';
import { ComentariosFeed } from './comentarios-feed';
import { CardResumoObra } from './card-resumo-obra';
import { fotoDemo } from './foto-demo';
import { ImageLightbox } from './image-lightbox';
import { useInteracoesFeed } from './interacoes-feed';
import { PostFeedCard } from './post-feed-card';

interface FeedListaProps {
  posts: PostagemFeedSocial[];
  conta?: string;
  nomeUsuario: string;
  obraId?: number;
  nomeObra: string;
  progressoGlobal?: ProgressoEmpreendimento | null;
  carregando: boolean;
  erro: boolean;
  etapaInicialId?: number | null;
  conteudoDemo?: boolean;
  onVoltarCronograma?: () => void;
  onRefresh: () => Promise<void>;
}

const DESTAQUE = ConstructoColors.textoArdosia;
const ESTADOS_VALIDACAO = {
  PENDENTE: 'Em análise',
  INVALIDA: 'Registro reprovado',
  VALIDA: 'Validado',
};

export function FeedLista({
  posts,
  conta,
  nomeUsuario,
  obraId,
  nomeObra,
  progressoGlobal,
  carregando,
  erro,
  etapaInicialId = null,
  conteudoDemo = false,
  onVoltarCronograma,
  onRefresh,
}: FeedListaProps) {
  const lista = useRef<FlatList<PostagemFeedSocial[]>>(null);
  const [imagem, setImagem] = useState<PostagemFeedSocial | null>(null);
  const [detalhe, setDetalhe] = useState<PostagemFeedSocial | null>(null);
  const [publicacaoComentarios, setPublicacaoComentarios] = useState<{ id: string; post: PostagemFeedSocial } | null>(null);
  const [rascunho, setRascunho] = useState('');
  const { interacoes, erro: erroInteracoes, alternarCurtida, adicionarComentario } =
    useInteracoesFeed(conta, obraId);
  const comentarios = publicacaoComentarios
    ? interacoes?.[publicacaoComentarios.id]?.comentarios ?? [] : [];
  const [leituras, setLeituras] = useState<ReadonlySet<number>>(() => new Set());
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [busca, setBusca] = useState('');
  const [etapa, setEtapa] = useState<number | null>(etapaInicialId);
  const filtroAtivo = Boolean(busca.trim()) || etapa !== null;
  const etapas = useMemo(() => [...new Map(posts.map((post) => [post.etapa.id, post.etapa])).values()], [posts]);

  const publicacoes = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR');
    const grupos = new Map<string, PostagemFeedSocial[]>();
    const ordenados = [...posts].sort((a, b) => b.timestampCaptura - a.timestampCaptura || b.id - a.id);

    for (const post of ordenados) {
      if (etapa !== null && post.etapa.id !== etapa) continue;
      const pesquisavel = [post.legenda, post.marcoNome, post.localNome, post.autorNome, post.etapa.nome];
      if (termo && !pesquisavel.some((texto) => texto.toLocaleLowerCase('pt-BR').includes(termo))) continue;

      // Uma evidência tem um arquivo. Só reunir fotos da mesma captura e contexto.
      const chave = post.grupoCaptura ?? String(post.id);
      const grupo = grupos.get(chave);
      if (grupo) grupo.push(post);
      else grupos.set(chave, [post]);
    }
    return [...grupos.values()];
  }, [posts, etapa, busca]);

  function fecharFiltros() {
    setFiltrosAbertos(false);
    lista.current?.scrollToOffset({ offset: 0, animated: false });
  }

  function limparFiltros() {
    setBusca('');
    setEtapa(null);
  }

  function publicarComentario() {
    const texto = rascunho.trim();
    if (!publicacaoComentarios || !texto || !interacoes) return;
    adicionarComentario(publicacaoComentarios.id, texto);
    setRascunho('');
  }

  return (
    <View style={styles.feed}>
      <FlatList
        ref={lista}
        data={publicacoes}
        keyExtractor={([post]) => post.grupoCaptura ?? String(post.id)}
        contentContainerStyle={styles.conteudo}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={carregando && posts.length > 0}
            onRefresh={onRefresh} tintColor={DESTAQUE} colors={[DESTAQUE]} />
        }
        ListHeaderComponent={
          <View style={styles.cabecalho}>
            {onVoltarCronograma ? (
              <Button label="Voltar ao cronograma" iconName="chevron-left" variant="ghost"
                textStyle={styles.ardosia} style={styles.voltarCronograma} onPress={onVoltarCronograma} />
            ) : null}
            <View style={styles.resumo}>
              <CardResumoObra nomeObra={nomeObra} progressoGlobal={progressoGlobal}
                atualizando={carregando} />
              <Button label={filtroAtivo ? 'Filtros ativos' : 'Filtros'} iconName="filter"
                variant="ghost" textStyle={styles.ardosia} onPress={() => setFiltrosAbertos(true)} />
            </View>
            {conteudoDemo ? (
              <View style={styles.notaDemo}>
                <Icon name="info" size={13} color={ConstructoColors.azulTecnico} />
                <Typography variant="caption" style={styles.textoDemo}>Publicações e fotos de demonstração</Typography>
              </View>
            ) : null}
            {erro && posts.length > 0 ? (
              <View style={styles.aviso} accessibilityLiveRegion="polite">
                <Typography color="muted">Não foi possível atualizar. Publicações disponíveis abaixo.</Typography>
                <Button label="Tentar novamente" variant="ghost" onPress={onRefresh} disabled={carregando} />
              </View>
            ) : null}
            {erroInteracoes ? (
              <Typography variant="caption" color="danger" accessibilityLiveRegion="polite">
                Não foi possível salvar as interações neste dispositivo.
              </Typography>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          carregando && !posts.length ? (
            <FeedCardSkeleton />
          ) : (
            <View style={styles.aviso} accessibilityLiveRegion="polite">
              <Typography variant="titleMedium" style={styles.ardosia}>
                {erro && !posts.length ? 'Não foi possível carregar o feed'
                  : filtroAtivo ? 'Nenhuma atualização encontrada' : 'Nenhuma atualização publicada'}
              </Typography>
              {erro && !posts.length ? (
                <Button label="Tentar novamente" variant="secondary" onPress={onRefresh} />
              ) : filtroAtivo ? (
                <Button label="Limpar filtros" variant="secondary" onPress={limparFiltros} />
              ) : (
                <Typography color="muted">As fotos e novidades da obra vão aparecer aqui.</Typography>
              )}
            </View>
          )
        }
        renderItem={({ item }) => {
          const id = String(item[item.length - 1].evidenciaId);
          const interacao = interacoes?.[id];
          return (
            <PostFeedCard
              registros={item}
              obra={nomeObra}
              curtido={Boolean(interacao?.curtido)}
              totalComentarios={interacao?.comentarios?.length ?? 0}
              interacaoDisponivel={Boolean(interacoes)}
              leituras={leituras}
              onCurtir={() => alternarCurtida(id)}
              onComentarios={() => {
                setRascunho('');
                setPublicacaoComentarios({ id, post: item[0] });
              }}
              onConfirmar={(idEvidencia) => setLeituras((anteriores) => new Set(anteriores).add(idEvidencia))}
              onImagePress={setImagem}
              onDetalhesPress={setDetalhe}
            />
          );
        }}
      />

      <BottomSheet visible={filtrosAbertos} onClose={fecharFiltros} title="Filtrar atualizações">
        <View style={styles.filtros}>
          <Input label="Buscar" placeholder="Marco, local ou responsável" leftIcon="search"
            focusColor={DESTAQUE} cursorColor={DESTAQUE} value={busca} onChangeText={setBusca} />
          {etapas.length ? (
            <>
              <Typography variant="bodyStrong" style={styles.ardosia}>Etapa</Typography>
              <ScrollView horizontal keyboardShouldPersistTaps="handled" contentContainerStyle={styles.pilulas}>
                {[null, ...etapas].map((opcao) => (
                  <Button key={opcao?.id ?? 'todas'} label={opcao?.nome ?? 'Todas'}
                    variant={etapa === (opcao?.id ?? null) ? 'primary' : 'secondary'}
                    style={etapa === (opcao?.id ?? null) ? styles.botaoDestaque : undefined}
                    size="sm" onPress={() => setEtapa(opcao?.id ?? null)} />
                ))}
              </ScrollView>
            </>
          ) : null}
          <View style={styles.acoesFiltro}>
            {filtroAtivo ? <Button label="Limpar" variant="ghost" onPress={limparFiltros} /> : null}
            <Button label="Ver publicações" style={styles.botaoDestaque} onPress={fecharFiltros} />
          </View>
        </View>
      </BottomSheet>

      <ImageLightbox visible={Boolean(imagem)} imageUrl={imagem?.imagemUrl ?? null}
        imagemLocal={imagem ? fotoDemo(imagem) : undefined}
        caption={imagem?.marcoNome} onClose={() => setImagem(null)} />

      <ComentariosFeed post={publicacaoComentarios?.post ?? null} obra={nomeObra}
        nomeUsuario={nomeUsuario} email={conta} comentarios={comentarios} texto={rascunho}
        habilitado={Boolean(interacoes)} erro={erroInteracoes} onTexto={setRascunho}
        onPublicar={publicarComentario} onClose={() => setPublicacaoComentarios(null)} />

      <BottomSheet visible={Boolean(detalhe)} title={detalhe?.marcoNome || 'Detalhes da atualização'}
        subtitle={detalhe ? `Evidência #${detalhe.evidenciaId} · ${detalhe.dataExibicao}` : undefined}
        onClose={() => setDetalhe(null)}>
        {detalhe ? (
          <ScrollView contentContainerStyle={styles.detalhes}>
            {[
              ['Etapa', detalhe.etapa.nome],
              ['Local', detalhe.localNome],
              ['Responsável', detalhe.responsavel],
              ['Item do protocolo', detalhe.itemProtocoloId != null ? `#${detalhe.itemProtocoloId}` : null],
              ['Validação', ESTADOS_VALIDACAO[detalhe.statusValidacao]],
              ['Validado por', detalhe.validadoPor],
              ['Data da validação', detalhe.validadoEm ? formatarDataAmigavel(detalhe.validadoEm) : null],
              ['Motivo da reprovação', detalhe.statusValidacao === 'INVALIDA' ? detalhe.motivoInvalidacao : null],
              ['Descrição do registro', detalhe.legenda],
            ].map(([rotulo, valor]) => valor ? (
              <View key={rotulo} style={styles.dado}>
                <Typography variant="caption" color="muted">{rotulo}</Typography>
                <Typography style={styles.ardosia}>{valor}</Typography>
              </View>
            ) : null)}
          </ScrollView>
        ) : null}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  feed: { flex: 1, backgroundColor: ConstructoColors.superficie },
  conteudo: { flexGrow: 1, paddingBottom: 16 },
  cabecalho: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 4, gap: 8 },
  resumo: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  notaDemo: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -5, marginBottom: 3 },
  textoDemo: { color: ConstructoColors.azulTecnico },
  ardosia: { color: DESTAQUE },
  voltarCronograma: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  botaoDestaque: { backgroundColor: DESTAQUE, borderColor: DESTAQUE },
  aviso: { gap: 8, padding: 16, alignItems: 'flex-start' },
  filtros: { gap: 12 },
  pilulas: { gap: 8, paddingVertical: 2 },
  acoesFiltro: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  detalhes: { gap: 10, paddingBottom: 8 },
  dado: { gap: 2, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ConstructoColors.borda, paddingBottom: 8 },
});
