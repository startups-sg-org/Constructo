import React, { useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { BottomSheet, Button, Icon } from '../../components/ui';
import { ConstructoColors } from '../../constants/theme';
import { resolverUrlMidia } from '../feed/feed.adapter';

export interface CameraSelectorProps {
  onFotoCapturada: (uri: string) => void;
  demonstracao?: boolean;
  disabled?: boolean;
}

const AMOSTRAS_VISTORIA_TECNICA = [
  '/uploads/empreendimentos/1/evidencias/parque-das-aguas-06.jpeg',
  '/uploads/empreendimentos/1/evidencias/parque-das-aguas-07.jpeg',
  '/uploads/empreendimentos/1/evidencias/parque-das-aguas-08.jpeg',
  '/uploads/empreendimentos/1/evidencias/parque-das-aguas-09.jpeg',
  '/uploads/empreendimentos/1/evidencias/parque-das-aguas-10.jpeg',
];

export function CameraSelector({ onFotoCapturada, demonstracao = false, disabled = false }: CameraSelectorProps) {
  const [escolherOrigem, setEscolherOrigem] = useState(false);
  const carregarDoAcervoTecnico = () => {
    const aleatoria = AMOSTRAS_VISTORIA_TECNICA[Math.floor(Math.random() * AMOSTRAS_VISTORIA_TECNICA.length)];
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onFotoCapturada(resolverUrlMidia(aleatoria));
  };

  const handleTirarFoto = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      if (Platform.OS === 'web') {
        const res = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [4, 3],
          quality: 0.9,
        });
        if (!res.canceled && res.assets[0]?.uri) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          onFotoCapturada(res.assets[0].uri);
        }
        return;
      }

      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permissão de Câmera',
          'Ative o acesso à câmera nas configurações ou escolha uma foto da galeria.'
        );
        return;
      }

      const resultado = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.9,
      });

      if (!resultado.canceled && resultado.assets[0]?.uri) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onFotoCapturada(resultado.assets[0].uri);
      }
    } catch {
      Alert.alert('Não foi possível abrir a câmera', 'Tente novamente ou escolha uma foto da galeria.');
    }
  };

  const handleEscolherGaleria = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted' && Platform.OS !== 'web') {
        Alert.alert('Permissão de Galeria', 'É necessário permitir o acesso às fotos.');
        return;
      }

      const resultado = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.9,
      });

      if (!resultado.canceled && resultado.assets[0]?.uri) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onFotoCapturada(resultado.assets[0].uri);
      }
    } catch {
      Alert.alert('Não foi possível abrir a galeria', 'Tente novamente.');
    }
  };

  return (
    <View style={styles.captura}>
      <Button
        label={Platform.OS === 'web' ? 'Registrar foto' : 'Tirar foto'}
        iconName="camera"
        size="lg"
        disabled={disabled}
        onPress={handleTirarFoto}
        style={disabled ? styles.principal : [styles.principal, styles.ardosia]}
      />
      <Button label="Galeria" variant="secondary" size="lg"
        icon={<Icon name="photo-library" size={18} color={ConstructoColors.textoArdosia} />}
        textStyle={styles.textoGaleria} disabled={disabled}
        onPress={demonstracao ? () => setEscolherOrigem(true) : handleEscolherGaleria} style={styles.galeria} />
      <BottomSheet visible={escolherOrigem} title="Escolher foto" onClose={() => setEscolherOrigem(false)}>
        <View style={styles.origens}>
          <Button label="Fotos do dispositivo" iconName="photo-library" variant="secondary"
            onPress={async () => {
              setEscolherOrigem(false);
              await handleEscolherGaleria();
            }} />
          <Button label="Usar foto de exemplo" variant="ghost" onPress={() => {
            setEscolherOrigem(false);
            carregarDoAcervoTecnico();
          }} />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  captura: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  principal: { flexGrow: 1, minWidth: 145 },
  ardosia: { backgroundColor: ConstructoColors.textoArdosia, borderColor: ConstructoColors.textoArdosia },
  galeria: { paddingHorizontal: 13 },
  textoGaleria: { color: ConstructoColors.textoArdosia },
  origens: { gap: 8 },
});
