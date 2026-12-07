import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  Button,
  Card,
  Icon,
  Input,
  SegmentedControl,
  Typography,
} from '../components/ui';
import { ConstructoColors, ConstructoRadius } from '../constants/theme';
import { useAuth } from '../context/auth-context';
import type { PapelUsuario } from '../types/auth';

const perfisDemo = [
  {
    nome: 'Rafael Nogueira',
    perfil: 'Engenharia',
    email: 'demo.gestor1@example.com',
    foto: require('../../assets/login/demo-rafael.webp'),
  },
  {
    nome: 'Beatriz Lima',
    perfil: 'Comprador',
    email: 'demo.comprador2@example.com',
    foto: require('../../assets/login/demo-beatriz.webp'),
  },
  {
    nome: 'Marina Albuquerque',
    perfil: 'Administração',
    email: 'demo.admin@example.com',
    foto: require('../../assets/login/demo-marina.webp'),
  },
];

const loginAccent = ConstructoColors.textoArdosia;
const loginInputColors = {
  focusColor: loginAccent,
  cursorColor: loginAccent,
  selectionColor: loginAccent,
  style: { color: loginAccent },
};

type ModoAutenticacao = 'login' | 'cadastro';

export default function LoginScreen() {
  const router = useRouter();
  const { login, cadastrar } = useAuth();

  const [modo, setModo] = useState<ModoAutenticacao>('login');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');

  // Campos adicionais de cadastro
  const [nome, setNome] = useState('');
  const [sobrenome, setSobrenome] = useState('');
  const [cpf, setCpf] = useState('');
  const [telefone, setTelefone] = useState('');
  const [papelCadastro, setPapelCadastro] = useState<PapelUsuario>('GESTOR');

  const [carregando, setCarregando] = useState(false);
  const [mensagemErro, setMensagemErro] = useState<string | null>(null);
  const [mostrarDiretorio, setMostrarDiretorio] = useState(false);

  const redirecionarPorPapel = (papel: PapelUsuario) => {
    if (papel === 'GESTOR' || papel === 'ADMIN') {
      router.replace('/empresa');
    } else {
      router.replace('/cliente');
    }
  };

  const handleSubmeter = async () => {
    setMensagemErro(null);

    if (modo === 'login') {
      if (!email.trim() || !senha) {
        setMensagemErro('Informe seu e-mail e sua senha.');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      }

      setCarregando(true);
      try {
        const usuario = await login(email.trim(), senha);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        redirecionarPorPapel(usuario.papel);
      } catch (erro) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setMensagemErro(
          erro instanceof Error
            ? erro.message
            : 'Credenciais inválidas. Verifique seu e-mail e senha.'
        );
      } finally {
        setCarregando(false);
      }
      return;
    }

    // Fluxo de Cadastro Corporativo
    if (!nome.trim() || !email.trim() || senha.length < 6) {
      setMensagemErro('Informe seu nome, e-mail e uma senha com pelo menos 6 caracteres.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setCarregando(true);
    try {
      const novoUsuario = await cadastrar({
        nome: nome.trim(),
        sobrenome: sobrenome.trim() || 'Constructo',
        cpf: cpf.trim() || '12345678901',
        telefone: telefone.trim() || '(63) 99200-0000',
        email: email.trim(),
        senha,
        papel: papelCadastro,
        empreendimento: 'Residencial Parque das Águas',
        unidade: papelCadastro === 'COMPRADOR' ? '202' : 'Canteiro Central',
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      redirecionarPorPapel(novoUsuario.papel);
    } catch (erro) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setMensagemErro(
        erro instanceof Error ? erro.message : 'Erro ao inicializar acesso corporativo.'
      );
    } finally {
      setCarregando(false);
    }
  };

  const alternarModo = () => {
    setModo(modo === 'login' ? 'cadastro' : 'login');
    setMensagemErro(null);
    setMostrarDiretorio(false);
  };

  const entrarComCredencialDiretorio = async (
    emailAlvo: string,
    senhaPadrao: string = 'Demo@123'
  ) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setModo('login');
    setEmail(emailAlvo);
    setSenha(senhaPadrao);
    setMensagemErro(null);
    setCarregando(true);

    try {
      const usuario = await login(emailAlvo, senhaPadrao);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      redirecionarPorPapel(usuario.papel);
    } catch (erro) {
      setMensagemErro(
        erro instanceof Error ? erro.message : 'Falha ao autenticar com a credencial selecionada.'
      );
    } finally {
      setCarregando(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}
    >
      <StatusBar barStyle="light-content" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.hero}>
          <Image
            source={require('../../assets/login/building.webp')}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition="top center"
            accessible={false}
          />
          <View style={styles.photoOverlay} />
          <SafeAreaView edges={['top', 'left', 'right']} style={styles.heroContent}>
            <View style={styles.brand}>
              <View style={styles.markBackground}>
                <Image
                  source={require('../../assets/login/constructo-mark.svg')}
                  style={styles.mark}
                  contentFit="contain"
                  accessible={false}
                />
              </View>
              <Typography variant="titleMedium" color="inverted">Constructo</Typography>
            </View>
            <Typography accessibilityRole="header" variant="display" color="inverted" style={styles.headline}>
              {'Acompanhe\nsua obra'}
            </Typography>
          </SafeAreaView>
        </View>

        <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.panel}>
          <View style={styles.form}>
            <Typography accessibilityRole="header" variant="titleLarge" style={styles.accentText}>
              {modo === 'login' ? 'Entrar na sua conta' : 'Criar sua conta'}
            </Typography>

            {mensagemErro ? (
              <View style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
                <Icon name="alert-circle" size={16} color={ConstructoColors.erro} />
                <Typography variant="caption" color="danger" style={styles.errorText}>
                  {mensagemErro}
                </Typography>
              </View>
            ) : null}

            {modo === 'cadastro' ? (
              <>
                <View style={styles.rowInputs}>
                  <Input
                    {...loginInputColors}
                    label="Nome"
                    placeholder="Ex: Rafael"
                    value={nome}
                    onChangeText={setNome}
                    containerStyle={{ flex: 1 }}
                  />
                  <Input
                    {...loginInputColors}
                    label="Sobrenome"
                    placeholder="Ex: Nogueira"
                    value={sobrenome}
                    onChangeText={setSobrenome}
                    containerStyle={{ flex: 1 }}
                  />
                </View>

                <View style={styles.rowInputs}>
                  <Input
                    {...loginInputColors}
                    label="CPF"
                    placeholder="000.000.000-00"
                    keyboardType="numeric"
                    value={cpf}
                    onChangeText={setCpf}
                    containerStyle={{ flex: 1 }}
                  />
                  <Input
                    {...loginInputColors}
                    label="Telefone"
                    placeholder="(63) 99999-0000"
                    keyboardType="phone-pad"
                    value={telefone}
                    onChangeText={setTelefone}
                    containerStyle={{ flex: 1 }}
                  />
                </View>

                <View style={{ gap: 6 }}>
                  <Typography variant="label" color="muted">
                    Perfil de acesso
                  </Typography>
                  <SegmentedControl
                    options={[
                      { value: 'GESTOR', label: 'Engenharia (Campo)' },
                      { value: 'COMPRADOR', label: 'Comprador (Imóvel)' },
                    ]}
                    activeColor={loginAccent}
                    value={papelCadastro}
                    onChange={setPapelCadastro}
                  />
                </View>
              </>
            ) : null}

            <Input
              {...loginInputColors}
              label="E-mail"
              placeholder="voce@exemplo.com"
              leftIcon="user"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
            />

            <Input
              {...loginInputColors}
              label="Senha"
              placeholder="Digite sua senha"
              leftIcon="shield-check"
              secureTextEntry
              autoComplete={modo === 'login' ? 'current-password' : 'new-password'}
              returnKeyType="go"
              onSubmitEditing={() => {
                if (!carregando) void handleSubmeter();
              }}
              value={senha}
              onChangeText={setSenha}
            />

            <Button
              label={modo === 'login' ? 'Entrar' : 'Criar conta'}
              rightIconName="arrow-up-right"
              size="lg"
              fullWidth
              style={carregando ? undefined : styles.submit}
              loading={carregando}
              disabled={carregando}
              onPress={handleSubmeter}
            />

            <View style={styles.accountLinks}>
              <Button
                label={modo === 'login' ? 'Criar conta' : 'Já tenho conta'}
                variant="ghost"
                textStyle={styles.accentText}
                onPress={alternarModo}
                disabled={carregando}
              />
              {modo === 'login' ? (
                <Button
                  label="Acesso de demonstração"
                  variant="ghost"
                  textStyle={styles.demoLabel}
                  icon={
                    <Icon
                      name={mostrarDiretorio ? 'chevron-up' : 'chevron-down'}
                      size={14}
                      color={ConstructoColors.textoSuave}
                    />
                  }
                  onPress={() => setMostrarDiretorio(!mostrarDiretorio)}
                  disabled={carregando}
                />
              ) : null}
            </View>

            {modo === 'login' && mostrarDiretorio ? (
              <View style={styles.demoList}>
                {perfisDemo.map(({ nome, perfil, email, foto }) => (
                  <Card
                    key={email}
                    padding={12}
                    style={styles.demoCard}
                    onPress={carregando ? undefined : () => entrarComCredencialDiretorio(email)}
                  >
                    <View style={styles.demoIdentity}>
                      <Typography variant="bodyStrong" style={styles.accentText}>{nome}</Typography>
                      <Typography variant="caption" color="muted">{perfil}</Typography>
                    </View>
                    <Image source={foto} style={styles.demoAvatar} contentFit="cover" accessible={false} />
                  </Card>
                ))}
              </View>
            ) : null}
          </View>
        </SafeAreaView>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: ConstructoColors.superficie,
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: loginAccent,
  },
  hero: {
    flexGrow: 1,
    minHeight: 300,
    overflow: 'hidden',
  },
  photoOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 23, 42, 0.16)',
  },
  heroContent: {
    paddingHorizontal: 24,
    gap: 24,
    paddingBottom: 42,
  },
  brand: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 20,
  },
  markBackground: {
    width: 36,
    height: 36,
    borderRadius: ConstructoRadius.field,
    backgroundColor: ConstructoColors.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: {
    width: 18,
    height: 21,
  },
  headline: {
    fontSize: 36,
    lineHeight: 38,
    letterSpacing: -1.3,
    maxWidth: 275,
  },
  panel: {
    marginTop: -20,
    backgroundColor: ConstructoColors.superficie,
    borderTopLeftRadius: ConstructoRadius.cardLarge,
    borderTopRightRadius: ConstructoRadius.cardLarge,
  },
  form: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 12,
    gap: 14,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 10,
  },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ConstructoColors.erroSuave,
    padding: 12,
    borderRadius: ConstructoRadius.field,
  },
  errorText: {
    flex: 1,
  },
  submit: {
    backgroundColor: loginAccent,
    borderColor: loginAccent,
  },
  accentText: {
    color: loginAccent,
  },
  accountLinks: {
    alignItems: 'center',
    gap: 2,
  },
  demoLabel: {
    color: ConstructoColors.textoSuave,
    fontWeight: '500',
  },
  demoList: {
    gap: 8,
  },
  demoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  demoIdentity: {
    flex: 1,
    gap: 2,
  },
  demoAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
});
