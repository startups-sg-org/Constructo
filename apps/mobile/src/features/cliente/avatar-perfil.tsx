import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Typography } from '../../components/ui';
import { ConstructoColors } from '../../constants/theme';

const RETRATOS_DEMO: Record<string, number> = {
  'demo.gestor1@example.com': require('../../../assets/login/demo-rafael.webp'),
  'demo.gestor2@example.com': require('../../../assets/feed/demo-camila.webp'),
  'demo.admin@example.com': require('../../../assets/login/demo-marina.webp'),
  'demo.comprador2@example.com': require('../../../assets/login/demo-beatriz.webp'),
};

export function AvatarPerfil({ nome, email, tamanho = 34 }: {
  nome: string;
  email?: string;
  tamanho?: number;
}) {
  const retrato = RETRATOS_DEMO[email?.trim().toLowerCase() ?? ''];
  const iniciais = nome.replace(/^Eng\.\s*/i, '').trim().split(/\s+/)
    .slice(0, 2).map((palavra) => palavra[0]?.toUpperCase()).join('');

  return (
    <View style={[styles.avatar, { width: tamanho, height: tamanho, borderRadius: tamanho / 2 }]}
      accessible={false}>
      {retrato ? (
        <Image source={retrato} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
      ) : (
        <Typography variant="caption" style={styles.iniciais}>{iniciais}</Typography>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ConstructoColors.borda,
    overflow: 'hidden',
  },
  iniciais: { color: ConstructoColors.textoArdosia, fontWeight: '700' },
});
