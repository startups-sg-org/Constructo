import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { BottomSheet, Button, Icon, Input, Typography } from '../../components/ui';
import { ConstructoColors } from '../../constants/theme';
import type { PostagemFeedSocial } from '../../types/feed';
import { AvatarPerfil } from './avatar-perfil';

interface ComentariosFeedProps {
  post: PostagemFeedSocial | null;
  obra: string;
  nomeUsuario: string;
  email?: string;
  comentarios: string[];
  texto: string;
  habilitado: boolean;
  erro: boolean;
  onTexto: (texto: string) => void;
  onPublicar: () => void;
  onClose: () => void;
}

const TEXTO_SUAVE = '#BBC4D1';

export function ComentariosFeed({
  post,
  obra,
  nomeUsuario,
  email,
  comentarios,
  texto,
  habilitado,
  erro,
  onTexto,
  onPublicar,
  onClose,
}: ComentariosFeedProps) {
  const autor = post?.responsavel || obra;
  const podeEnviar = Boolean(texto.trim());

  return (
    <BottomSheet visible={Boolean(post)} onClose={onClose} style={styles.painel} handleColor={TEXTO_SUAVE}>
      <View style={styles.cabecalho}>
        <Typography variant="titleMedium" color="inverted" accessibilityRole="header" style={styles.titulo}>
          Comentários
        </Typography>
        <Button label="" accessibilityLabel="Fechar comentários" variant="ghost" style={styles.fechar}
          icon={<Icon name="close" size={17} color={ConstructoColors.textoInvertido} />} onPress={onClose} />
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.lista}>
        {post ? (
          <View style={[styles.linha, styles.publicacao]}>
            <AvatarPerfil nome={autor} email={post.responsavelEmail} />
            <View style={styles.textos}>
              <Typography color="inverted">
                <Typography variant="bodyStrong" color="inverted">{autor}</Typography>
                {'  '}{post.legendaCliente || post.legenda}
              </Typography>
              <Typography variant="caption" style={styles.secundario}>{post.dataExibicao}</Typography>
            </View>
          </View>
        ) : null}

        {comentarios.length > 0 ? comentarios.map((comentario, index) => (
          <View key={index} style={styles.linha}>
            <AvatarPerfil nome={nomeUsuario} email={email} />
            <View style={styles.textos}>
              <Typography color="inverted">
                <Typography variant="bodyStrong" color="inverted">{nomeUsuario}</Typography>
                {'  '}{comentario}
              </Typography>
            </View>
          </View>
        )) : (
          <Typography variant="caption" style={styles.secundario}>Ainda não há comentários.</Typography>
        )}
        {erro ? <Typography color="inverted">Não foi possível salvar as interações.</Typography> : null}
      </ScrollView>

      {habilitado ? (
        <>
          <View style={styles.compositor}>
            <AvatarPerfil nome={nomeUsuario} email={email} tamanho={30} />
            <Input accessibilityLabel="Seu comentário" placeholder="Adicione um comentário…"
              placeholderTextColor={TEXTO_SUAVE} maxLength={500} returnKeyType="send"
              onSubmitEditing={onPublicar} containerStyle={styles.campo}
              fieldStyle={styles.campoEscuro} style={styles.branco} focusColor={TEXTO_SUAVE}
              cursorColor={ConstructoColors.textoInvertido} value={texto} onChangeText={onTexto} />
            <Button label="Enviar" variant="ghost" style={styles.enviar}
              textStyle={podeEnviar ? styles.branco : styles.secundario}
              disabled={!podeEnviar} onPress={onPublicar} />
          </View>
          <Typography variant="caption" style={styles.nota}>
            Seus comentários ficam neste dispositivo.
          </Typography>
        </>
      ) : !email ? (
        <Typography variant="caption" style={styles.nota}>Entre na sua conta para comentar.</Typography>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  painel: {
    backgroundColor: '#252A32',
    borderColor: '#334155',
    paddingHorizontal: 0,
    paddingBottom: 16,
  },
  cabecalho: {
    minHeight: 44,
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#334155',
  },
  titulo: { textAlign: 'center', marginHorizontal: 50 },
  fechar: { position: 'absolute', right: 8, width: 42, paddingHorizontal: 0 },
  lista: { paddingHorizontal: 16, paddingVertical: 14, gap: 16 },
  linha: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  publicacao: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#334155', paddingBottom: 14 },
  textos: { flex: 1, minWidth: 0, gap: 4 },
  secundario: { color: TEXTO_SUAVE },
  branco: { color: ConstructoColors.textoInvertido },
  compositor: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 10,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#334155',
  },
  campo: { flex: 1, minWidth: 0 },
  campoEscuro: { backgroundColor: '#30363F', borderColor: '#607087', borderRadius: 24, paddingHorizontal: 10 },
  enviar: { paddingHorizontal: 4 },
  nota: { color: TEXTO_SUAVE, marginHorizontal: 16, marginTop: 6 },
});
