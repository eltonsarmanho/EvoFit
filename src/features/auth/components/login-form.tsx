import { router, type Href } from 'expo-router';
import { Eye, EyeOff } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AppState, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppLogo } from '@/components/brand/app-logo';
import { StatusMessage } from '@/components/ui/status-message';
import { Button } from '@/components/ui/button';
import { TextField, type TextFieldRef } from '@/components/ui/text-field';
import { messages } from '@/features/auth/messages';
import { useSession } from '@/features/auth/session';
import { useLogin } from '@/features/auth/use-login';
import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** The request screen, with the typed e-mail in the address so the field starts filled (PWRESET-01). */
function forgotPasswordHref(email: string): Href {
  const typed = email.trim();
  return (typed ? `/forgot-password?email=${encodeURIComponent(typed)}` : '/forgot-password') as Href;
}

/** Login screen content (AUTH-01, 03..05, 38, 40..42, 44..46, 56, 57, 59, PWRESET-01). */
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
          <AppLogo variant="nexus" />
          <StatusMessage message={notice} tone="danger" />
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
                style={styles.eye}
                onPress={() => setShowPassword((visible) => !visible)}>
                <Icon size={20} color={colors.textMuted} />
              </Pressable>
            }
          />
          <StatusMessage message={login.message} tone="danger" />
          <Button label="Entrar" onPress={() => void login.submit()} loading={login.busy} disabled={login.submitDisabled} />
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={messages.forgotLink}
            onPress={() => router.push(forgotPasswordHref(login.email))}
            style={styles.help}>
            <Text style={[typography.body, { color: colors.link, fontFamily: fonts.textSemibold }]}>{messages.forgotLink}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  eye: { minWidth: minTouch, minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center' },
  help: { minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
});
