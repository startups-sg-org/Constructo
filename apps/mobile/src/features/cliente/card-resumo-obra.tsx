import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { BottomSheet, Card, Icon, Typography } from '../../components/ui';
import { ConstructoColors } from '../../constants/theme';
import type { ProgressoEmpreendimento } from '../../types/obras';

interface CardResumoObraProps {
  nomeObra: string;
  progressoGlobal?: ProgressoEmpreendimento | null;
  atualizando: boolean;
}

export function CardResumoObra({ nomeObra, progressoGlobal, atualizando }: CardResumoObraProps) {
  const [aberto, setAberto] = useState(false);
  const etapas = progressoGlobal?.etapas?.length
    ? progressoGlobal.etapas
    : progressoGlobal?.macroetapas ?? [];
  const progresso = progressoGlobal
    ? `${progressoGlobal.percentual}% concluído`
    : atualizando ? 'Consultando o progresso…' : 'Progresso indisponível';

  return (
    <>
      <Card padding={12} elevated={false} onPress={() => setAberto(true)} style={styles.resumo}>
        <View style={styles.nome}>
          <Typography variant="titleMedium" numberOfLines={2} style={styles.ardosia}>
            {nomeObra}
          </Typography>
          <Typography variant="caption" color="muted" tabular>{progresso}</Typography>
        </View>
        <Icon name="chevron-down" size={16} color={ConstructoColors.textoArdosia} />
      </Card>

      <BottomSheet
        visible={aberto}
        onClose={() => setAberto(false)}
        title="Andamento da obra"
        subtitle={nomeObra}
      >
        <ScrollView contentContainerStyle={styles.etapas}>
          <Typography variant="bodyStrong" style={styles.ardosia}>{progresso}</Typography>
          {etapas.length ? etapas.map((etapa) => (
            <View key={etapa.etapa_id} style={styles.etapa}>
              <Typography variant="body" style={styles.etapaNome}>{etapa.nome}</Typography>
              <Typography variant="bodyStrong" tabular style={styles.ardosia}>
                {etapa.percentual}%
              </Typography>
            </View>
          )) : (
            <Typography color="muted">Ainda não há progresso disponível por etapa.</Typography>
          )}
        </ScrollView>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  resumo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: ConstructoColors.superficieSutil,
  },
  nome: { flex: 1, minWidth: 0 },
  ardosia: { color: ConstructoColors.textoArdosia },
  etapas: { gap: 10, paddingBottom: 8 },
  etapa: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ConstructoColors.borda,
  },
  etapaNome: { flex: 1 },
});
