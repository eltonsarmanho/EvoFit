import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, KeyboardAvoidingView, RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { StaleLabel } from '@/features/diary/components/stale-label';
import { GarminCard } from '@/features/garmin/components/garmin-card';
import { useAnnounce } from '@/features/garmin/hooks';
import { garminKeys } from '@/features/garmin/sync';
import { EditProfileForm } from '@/features/profile/components/edit-profile-form';
import { PasswordForm } from '@/features/profile/components/password-form';
import { PersonalData } from '@/features/profile/components/personal-data';
import { PolarCard } from '@/features/profile/components/polar-card';
import { PASSWORD_COPY, PROFILE_COPY } from '@/features/profile/domain';
import { polarKeys } from '@/features/profile/polar';
import { useProfile } from '@/features/profile/queries';
import { OfflineBanner } from '@/features/training/components/offline-banner';
import { useSignOut } from '@/features/training/use-sign-out';
import { useTheme } from '@/theme/use-theme';

/** The Perfil tab: the student's data, the password, the watches and the way out of the account. */
export function ProfileScreen() {
  const { colors, spacing, typography } = useTheme();
  const client = useQueryClient();
  const profile = useProfile();
  const { requestSignOut } = useSignOut();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [form, setForm] = useState<'data' | 'password' | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  useAnnounce(notice);

  const openForm = (which: 'data' | 'password') => {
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
      await Promise.all([
        profile.refetch(),
        client.refetchQueries({ queryKey: garminKeys.state }),
        client.refetchQueries({ queryKey: polarKeys.state }),
      ]);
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
          <Text accessibilityRole="header" style={[typography.title, { color: colors.text }]}>
            Perfil
          </Text>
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
          ) : (
            <>
              {notice ? (
                <Text
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                  style={[typography.body, { color: colors.success }]}>
                  {notice}
                </Text>
              ) : null}
              <PersonalData read={profile} onEdit={() => openForm('data')} />
              {data?.data.has_password ? <Button label="Trocar senha" onPress={() => openForm('password')} /> : null}
              <Text accessibilityRole="header" style={[typography.body, styles.section, { color: colors.text }]}>
                Meus relógios
              </Text>
              <GarminCard />
              <PolarCard />
              <Button label="Sair" variant="destructive" onPress={() => void requestSignOut()} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  section: { fontWeight: '600' },
});
