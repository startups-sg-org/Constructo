import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Badge, BottomSheet, Card, Typography } from '../../components/ui';
import { ConstructoColors } from '../../constants/theme';
import {
  formatarMoedaDecimal,
  listarBoletinsMedicao,
  listarContratosEmpreendimento,
  type BoletimMedicaoMobile,
  type ContratoResumoMobile,
} from '../../services/contratos.service';

export interface ContratosSheetProps {
  visible: boolean;
  empreendimentoId: number | null;
  onClose: () => void;
}

export function ContratosSheet({
  visible,
  empreendimentoId,
  onClose,
}: ContratosSheetProps) {
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [contratos, setContratos] = useState<ContratoResumoMobile[]>([]);
  const [boletinsPorContrato, setBoletinsPorContrato] = useState<
    Record<string, BoletimMedicaoMobile[]>
  >({});

  useEffect(() => {
    if (!visible || !empreendimentoId) return;
    let ativo = true;
    setCarregando(true);
    setErro(null);

    listarContratosEmpreendimento(empreendimentoId)
      .then(async (lista) => {
        if (!ativo) return;
        setContratos(lista);
        const pares = await Promise.all(
          lista.map(async (c) => {
            try {
              const bms = await listarBoletinsMedicao(c.id);
              return [c.id, bms] as const;
            } catch {
              return [c.id, [] as BoletimMedicaoMobile[]] as const;
            }
          })
        );
        if (!ativo) return;
        setBoletinsPorContrato(Object.fromEntries(pares));
      })
      .catch(() => {
        if (!ativo) return;
        setErro('Não foi possível carregar os contratos da obra.');
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, [visible, empreendimentoId]);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Contratos e Medições"
      subtitle="Acompanhamento físico-financeiro e boletins em campo"
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.container}
      >
        {carregando ? (
          <View style={styles.estadoCentro}>
            <ActivityIndicator color={ConstructoColors.primaria} />
            <Typography variant="caption" color="muted">
              Carregando contratos...
            </Typography>
          </View>
        ) : erro ? (
          <Typography variant="body" style={styles.textoErro}>
            {erro}
          </Typography>
        ) : contratos.length === 0 ? (
          <Typography variant="body" color="muted">
            Nenhum contrato ativo vinculado a este empreendimento.
          </Typography>
        ) : (
          contratos.map((contrato) => {
            const boletins = boletinsPorContrato[contrato.id] ?? [];
            return (
              <Card key={contrato.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.flex1}>
                    <Typography variant="bodyStrong" color="strong">
                      {contrato.objeto}
                    </Typography>
                    <Typography variant="caption" color="muted">
                      {contrato.contratado.nome_fantasia} • BDI{' '}
                      {contrato.bdi_padrao ?? '0.00'}%
                    </Typography>
                  </View>
                  <Badge label={contrato.status.toUpperCase()} variant="neutro" size="sm" />
                </View>

                <Typography variant="bodyStrong" style={styles.valorTotal}>
                  Valor contratado: {formatarMoedaDecimal(contrato.valor_total)}
                </Typography>

                <View style={styles.bmsLista}>
                  {boletins.length === 0 ? (
                    <Typography variant="caption" color="muted">
                      Sem boletins de medição emitidos.
                    </Typography>
                  ) : (
                    boletins.map((bm) => (
                      <View key={bm.id} style={styles.bmLinha}>
                        <View style={styles.flex1}>
                          <Typography variant="caption" color="strong">
                            BM #{bm.numero_sequencial} ({bm.competencia}) • {bm.status}
                          </Typography>
                          <Typography variant="caption" color="muted">
                            Bruto: {formatarMoedaDecimal(bm.valor_bruto)} • Líquido:{' '}
                            {formatarMoedaDecimal(bm.valor_liquido)}
                            {bm.numero_nota_fiscal ? ` • NF ${bm.numero_nota_fiscal}` : ''}
                          </Typography>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
    paddingBottom: 16,
  },
  estadoCentro: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 24,
  },
  textoErro: {
    color: '#B91C1C',
  },
  card: {
    gap: 8,
    padding: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  flex1: {
    flex: 1,
  },
  valorTotal: {
    color: ConstructoColors.primaria,
  },
  bmsLista: {
    borderTopWidth: 1,
    borderTopColor: ConstructoColors.borda,
    paddingTop: 8,
    gap: 6,
  },
  bmLinha: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
