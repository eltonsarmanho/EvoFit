import { Image } from 'expo-image';
import { Eye, EyeOff } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AppState, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { TextField, type TextFieldRef } from '@/components/ui/text-field';
import { messages } from '@/features/auth/messages';
import { useSession } from '@/features/auth/session';
import { useLogin } from '@/features/auth/use-login';
import { useTheme } from '@/theme/use-theme';

/** Login screen content (AUTH-01, 03..05, 38, 40..42, 44..46, 56, 57, 59). */
export function LoginForm() {
  const { colors, spacing, typography } = useTheme();
  const login = useLogin();
  const endReason = useSession((state) => state.endReason);
  const [showPassword, setShowPassword] = useState(false);
  const passwordRef = useRef<TextFieldRef>(null);

  // the password goes back to hidden whenever the app leaves the foreground (AUTH-57)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') setShowPassword(false);
    });
    return () => subscription.remove();
  }, []);

  const notice =
    endReason === 'expired' ? messages.sessionExpired : endReason === 'trainer' ? messages.trainer : null;
  const Icon = showPassword ? EyeOff : Eye;

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { padding: spacing.xl, gap: spacing.lg }]}>
          <Image
            source={require('@/../assets/images/logo.png')}
            style={styles.logo}
            contentFit="contain"
            accessibilityLabel="Logo EvoFit"
          />
          {notice ? (
            <Text accessibilityRole="alert" style={[typography.body, { color: colors.danger }]}>
              {notice}
            </Text>
          ) : null}
          <TextField
            label="E-mail"
            value={login.email}
            onChangeText={login.setEmail}
            error={login.emailError}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            submitBehavior="submit"
            editable={!login.busy}
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          <TextField
            ref={passwordRef}
            label="Senha"
            value={login.password}
            onChangeText={login.setPassword}
            error={login.passwordError}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="send"
            editable={!login.busy}
            onSubmitEditing={() => void login.submit()}
            right={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                hitSlop={spacing.sm}
                onPress={() => setShowPassword((visible) => !visible)}>
                <Icon size={20} color={colors.textMuted} />
              </Pressable>
            }
          />
          {login.message ? (
            <Text accessibilityRole="alert" style={[typography.body, { color: colors.danger }]}>
              {login.message}
            </Text>
          ) : null}
          <Button label="Entrar" onPress={() => void login.submit()} loading={login.busy} disabled={login.submitDisabled} />
          <View>
            <Text style={[typography.caption, styles.help, { color: colors.textMuted }]}>{messages.forgotPassword}</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center' },
  logo: { width: 96, height: 126, alignSelf: 'center' },
  help: { textAlign: 'center' },
});
