import { router, useFocusEffect, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { FileText, Lock, LogOut, Shield, Trash2, Watch } from 'lucide-react-native';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, KeyboardAvoidingView, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenTitle } from '@/components/ui/screen-title';
import { StatusMessage } from '@/components/ui/status-message';
import { env } from '@/config/env';
import { QuestionnaireSection } from '@/features/anamnesis/components/questionnaire-section';
import { StaleLabel } from '@/features/diary/components/stale-label';
import { DeleteAccountForm } from '@/features/profile/components/delete-account-form';
import { EditProfileForm } from '@/features/profile/components/edit-profile-form';
import { ListRow } from '@/features/profile/components/list-row';
import { PasswordForm } from '@/features/profile/components/password-form';
import { PersonalData } from '@/features/profile/components/personal-data';
import { PASSWORD_COPY, privacyUrl, PROFILE_COPY } from '@/features/profile/domain';
import { usePolarState } from '@/features/profile/polar';
import { useProfile } from '@/features/profile/queries';
import { SettingsSection } from '@/features/settings/settings-section';
import { OfflineBanner } from '@/features/training/components/offline-banner';
import { useSignOut } from '@/features/training/use-sign-out';
import { useGarminState } from '@/features/garmin/sync';
import { watchStateText, watchesView } from '@/features/watches/domain';
import { useTheme } from '@/theme/use-theme';

/** The Perfil tab as a list: who the student is, the watch, the settings and the account, with no main button (UXS-34). */
export function ProfileScreen() {
  const { colors, spacing, radius } = useTheme();
  const garmin = useGarminState();
  const polar = usePolarState();
  const profile = useProfile();
  const { requestSignOut } = useSignOut();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [form, setForm] = useState<'data' | 'password' | 'delete' | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const openForm = (which: 'data' | 'password' | 'delete') => {
    setNotice(null);
    setForm(which);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  /** `done` is what the server confirmed, or `null` when the form was only closed. */
  const closeForm = useCallback((done: string | null) => {
    setForm(null);
    setNotice(done);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, []);

  // Android's system back closes the form instead of leaving the tab (Android navigation guidelines).
  useFocusEffect(
    useCallback(() => {
      if (form === null) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!busy) closeForm(null);
        return true;
      });
      return () => subscription.remove();
    }, [form, busy, closeForm]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await profile.refetch();
    } finally {
      setRefreshing(false);
    }
  };

  const data = profile.data;
  const stale = data?.source === 'cache' ? data.fetchedAt : null;

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <ScrollView
          ref={scroll}
          testID="profile-scroll"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={colors.primary} />
          }>
          <ScreenTitle title="Perfil" onRefresh={() => void onRefresh()} />
          <OfflineBanner message={PROFILE_COPY.offline} />
          {stale !== null ? <StaleLabel key={stale} fetchedAt={stale} onRetry={() => void profile.refetch()} /> : null}
          {form === 'data' && data ? (
            <EditProfileForm
              profile={data.data}
              onSaved={() => closeForm(PROFILE_COPY.saved)}
              onCancel={() => closeForm(null)}
              onBusyChange={setBusy}
            />
          ) : form === 'password' ? (
            <PasswordForm
              onChanged={() => closeForm(PASSWORD_COPY.changed)}
              onCancel={() => closeForm(null)}
              onBusyChange={setBusy}
            />
          ) : form === 'delete' ? (
            <DeleteAccountForm onCancel={() => closeForm(null)} onBusyChange={setBusy} />
          ) : (
            <>
              <StatusMessage message={notice} tone="success" />
              <PersonalData read={profile} onEdit={() => openForm('data')} />
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, paddingHorizontal: spacing.lg },
                ]}>
                <ListRow
                  first
                  icon={FileText}
                  label="Relatório de evolução"
                  value="Gerar PDF dos seus treinos"
                  onPress={() => router.push('/relatorio' as Href)}
                />
              </View>
              <SettingsSection>
                <ListRow
                  first
                  icon={Watch}
                  label="Relógio"
                  value={watchStateText(watchesView(garmin.data, polar.data), garmin.data)}
                  onPress={() => router.push('/relogios' as Href)}
                />
              </SettingsSection>
              <QuestionnaireSection />
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, paddingHorizontal: spacing.lg },
                ]}>
                {data?.data.has_password ? <ListRow first icon={Lock} label="Trocar senha" onPress={() => openForm('password')} /> : null}
                <ListRow
                  first={!data?.data.has_password}
                  icon={Shield}
                  role="link"
                  label="Política de privacidade"
                  onPress={() => void WebBrowser.openBrowserAsync(privacyUrl(env.apiUrl))}
                />
                <ListRow icon={LogOut} label="Sair" onPress={() => void requestSignOut()} />
                <ListRow icon={Trash2} danger label="Excluir minha conta" onPress={() => openForm('delete')} />
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  card: { borderWidth: 1 },
});
