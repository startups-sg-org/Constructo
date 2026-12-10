import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ConstructoColors } from '../constants/theme';
import { useAuth } from '../context/auth-context';
import { Image } from 'expo-image';

export default function IndexSplashGateway() {
  const router = useRouter();
  const { usuario, carregando, autenticado } = useAuth();

  useEffect(() => {
    if (carregando) return;

    if (!autenticado || !usuario) {
      router.replace('/login');
    } else if (usuario.papel === 'GESTOR' || usuario.papel === 'ADMIN') {
      router.replace('/empresa');
    } else {
      router.replace('/cliente');
    }
  }, [carregando, autenticado, usuario, router]);

  return (
    <View style={styles.container}>
      <Image source={require('../../assets/login/constructo-mark.svg')} style={{ width: 48, height: 56 }}
        contentFit="contain" accessibilityLabel="Constructo" />
      <ActivityIndicator size="small" color={ConstructoColors.textoArdosia} accessibilityLabel="Abrindo sua conta" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ConstructoColors.fundoPainel,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    padding: 24,
  },
});
