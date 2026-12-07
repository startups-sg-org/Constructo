import React, { useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Image } from 'expo-image';
import { Button, Card, Icon, Typography } from '../../components/ui';
import { ConstructoColors } from '../../constants/theme';
import type { PostagemFeedSocial } from '../../types/feed';
import { AvatarPerfil } from './avatar-perfil';
import { fotoDemo } from './foto-demo';

interface PostFeedCardProps {
  registros: PostagemFeedSocial[];
  obra: string;
  curtido: boolean;
  totalComentarios: number;
  interacaoDisponivel: boolean;
  leituras: ReadonlySet<number>;
  onCurtir: () => void;
  onComentarios: () => void;
  onImagePress: (post: PostagemFeedSocial) => void;
  onDetalhesPress: (post: PostagemFeedSocial) => void;
  onConfirmar: (id: number) => void;
}

export function PostFeedCard({
  registros,
  obra,
  curtido,
  totalComentarios,
  interacaoDisponivel,
  leituras,
  onCurtir,
  onComentarios,
  onImagePress,
  onDetalhesPress,
  onConfirmar,
}: PostFeedCardProps) {
  const [largura, setLargura] = useState(0);
  const [pagina, setPagina] = useState(0);
  const carrossel = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const indice = Math.min(pagina, registros.length - 1);
  const post = registros[indice];
  const lido = leituras.has(post.id);
  const autor = post.responsavel || obra;
  const legenda = (post.legendaCliente || post.legenda).trim().replace(/\s+/g, ' ');
  const estado = post.statusValidacao === 'PENDENTE' ? 'Em análise'
    : post.statusValidacao === 'INVALIDA' ? 'Registro reprovado' : null;
  const multiplo = registros.length > 1;

  function atualizarPagina(evento: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, layoutMeasurement } = evento.nativeEvent;
    if (!layoutMeasurement.width) return;
    const proxima = Math.round(contentOffset.x / layoutMeasurement.width);
    setPagina(Math.max(0, Math.min(registros.length - 1, proxima)));
  }

  function irPara(indiceAlvo: number) {
    carrossel.current?.scrollTo({ x: indiceAlvo * largura, animated: false });
    setPagina(indiceAlvo);
  }

  return (
    <View style={styles.publicacao}>
      <View style={styles.autoria}>
        <AvatarPerfil nome={autor} email={post.responsavelEmail} />
        <View style={styles.autoriaTexto}>
          <Typography variant="bodyStrong" numberOfLines={1} style={styles.ardosia}>
            {autor}
          </Typography>
        </View>
      </View>

      <View onLayout={(evento) => {
        const novaLargura = evento.nativeEvent.layout.width;
        if (novaLargura === largura) return;
        setLargura(novaLargura);
        if (indice > 0) requestAnimationFrame(() => {
          carrossel.current?.scrollTo({ x: indice * novaLargura, animated: false });
        });
      }} style={styles.midia}>
        {multiplo && largura > 0 ? (
          <ScrollView
            ref={carrossel}
            horizontal
            pagingEnabled
            directionalLockEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={atualizarPagina}
            scrollEventThrottle={32}
          >
            {registros.map((registro) => (
              <View key={registro.id} style={{ width: largura }}>
                <FotoEvidencia key={registro.imagemUrl} post={registro} onPress={onImagePress} />
              </View>
            ))}
          </ScrollView>
        ) : (
          <FotoEvidencia key={post.imagemUrl} post={post} onPress={onImagePress} />
        )}
      </View>

      {multiplo ? (
        <View style={styles.paginas}>
          <Button label="Anterior" variant="ghost" disabled={indice === 0}
            onPress={() => irPara(indice - 1)} textStyle={styles.ardosia} />
          <Typography variant="caption" color="muted" accessibilityLiveRegion="polite">
            Foto {indice + 1} de {registros.length}
          </Typography>
          <Button label="Próxima" variant="ghost" disabled={indice === registros.length - 1}
            onPress={() => irPara(indice + 1)} textStyle={styles.ardosia} />
        </View>
      ) : null}

      <View style={styles.acoesSociais}>
        <Button label="" variant="ghost" style={styles.iconeAcao}
          accessibilityLabel={curtido ? 'Retirar curtida' : 'Curtir publicação'}
          accessibilitySelected={curtido} disabled={!interacaoDisponivel}
          icon={curtido ? (
            <Image source={require('../../../assets/feed/heart-filled.svg')} style={styles.coracao}
              contentFit="contain" accessible={false} />
          ) : <Icon name="heart" size={23} color={ConstructoColors.textoArdosia} />}
          onPress={onCurtir} />
        <Button label="" variant="ghost" style={styles.iconeAcao} accessibilityLabel="Abrir comentários"
          icon={<Icon name="comment" size={23} color={ConstructoColors.textoArdosia} />}
          onPress={onComentarios} />
        <Button label="Ver detalhes" variant="ghost" textStyle={styles.ardosia}
          style={styles.detalhesAcao} onPress={() => onDetalhesPress(post)} />
      </View>

      <View style={styles.legenda}>
        <Typography numberOfLines={2}>
          <Typography variant="bodyStrong" style={styles.ardosia}>{post.marcoNome}</Typography>
          {legenda && legenda !== post.marcoNome ? `  ${legenda}` : null}
        </Typography>
        {totalComentarios > 0 ? (
          <Button label={totalComentarios === 1 ? 'Ver 1 comentário' : `Ver ${totalComentarios} comentários`}
            variant="ghost" textStyle={styles.secundaria} style={styles.acao}
            onPress={onComentarios} />
        ) : null}
        <Typography variant="caption" color="muted">{post.dataExibicao}</Typography>
        {estado ? (
          <Typography variant="caption" color={post.statusValidacao === 'INVALIDA' ? 'danger' : 'muted'}>
            {estado}
          </Typography>
        ) : null}
      </View>

      <View style={styles.acoes}>
        <Button label={lido ? 'Leitura confirmada' : 'Confirmar leitura'}
          variant="ghost" textStyle={styles.secundaria} style={styles.acao}
          disabled={lido} onPress={() => onConfirmar(post.id)} />
      </View>
    </View>
  );
}

function FotoEvidencia({ post, onPress }: {
  post: PostagemFeedSocial;
  onPress: (post: PostagemFeedSocial) => void;
}) {
  const [falhou, setFalhou] = useState(false);
  const fonte = fotoDemo(post) ?? { uri: post.imagemUrl };
  if (!post.imagemUrl || falhou) {
    return (
      <View style={[styles.foto, styles.indisponivel]}>
        <Icon name="camera" size={24} color={ConstructoColors.textoSuave} />
        <Typography variant="caption" color="muted">Foto indisponível</Typography>
      </View>
    );
  }

  return (
    <Card padding={0} elevated={false} style={styles.foto} onPress={() => onPress(post)}>
      <Image source={fonte} style={StyleSheet.absoluteFill}
        contentFit="cover" accessibilityLabel={`Ampliar foto de ${post.marcoNome}`}
        onError={() => setFalhou(true)} />
    </Card>
  );
}

const styles = StyleSheet.create({
  publicacao: {
    backgroundColor: ConstructoColors.superficie,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ConstructoColors.borda,
    paddingBottom: 6,
  },
  autoria: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 9 },
  autoriaTexto: { flex: 1, minWidth: 0 },
  coracao: { width: 23, height: 23 },
  ardosia: { color: ConstructoColors.textoArdosia },
  midia: { overflow: 'hidden' },
  foto: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 0,
    borderWidth: 0,
    overflow: 'hidden',
    backgroundColor: ConstructoColors.superficieSutil,
  },
  indisponivel: { alignItems: 'center', justifyContent: 'center', gap: 8 },
  paginas: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10 },
  acoesSociais: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  iconeAcao: { width: 44, paddingHorizontal: 0 },
  detalhesAcao: { marginLeft: 'auto', paddingHorizontal: 8 },
  legenda: { paddingHorizontal: 14, gap: 4 },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingTop: 2 },
  acao: { paddingHorizontal: 0, marginRight: 14 },
  secundaria: { color: ConstructoColors.textoSuave },
});
