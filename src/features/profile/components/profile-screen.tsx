import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, KeyboardAvoidingView, RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { StaleLabel } from '@/features/diary/components/stale-label';
import { useAnnounce } from '@/features/garmin/hooks';
import { EditProfileForm } from '@/features/profile/components/edit-profile-form';
import { PersonalData } from '@/features/profile/components/personal-data';
import { PROFILE_COPY } from '@/features/profile/domain';
import { useProfile } from '@/features/profile/queries';
import { OfflineBanner } from '@/features/training/components/offline-banner';
import { useSignOut } from '@/features/training/use-sign-out';
import { useTheme } from '@/theme/use-theme';

/** The Perfil tab: the student's data and the way out of the account. */
export function ProfileScreen() {
  const { colors, spacing, typography } = useTheme();
  const client = useQueryClient();
  const profile = useProfile();
  const { requestSignOut } = useSignOut();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  useAnnounce(saved ? PROFILE_COPY.saved : null);

  const closeForm = useCallback((done: boolean) => {
    setEditing(false);
    setSaved(done);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, []);

  // Android's system back closes the form instead of leaving the tab (Android navigation guidelines).
  useFocusEffect(
    useCallback(() => {
      if (!editing) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!busy) closeForm(false);
        return true;
      });
      return () => subscription.remove();
    }, [editing, busy, closeForm]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await client.refetchQueries({ type: 'active' });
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
          <OfflineBanner />
          {stale !== null ? <StaleLabel key={stale} fetchedAt={stale} onRetry={() => void profile.refetch()} /> : null}
          {editing && data ? (
            <EditProfileForm
              profile={data.data}
              onSaved={() => closeForm(true)}
              onCancel={() => closeForm(false)}
              onBusyChange={setBusy}
            />
          ) : (
            <>
              {saved ? (
                <Text
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                  style={[typography.body, { color: colors.success }]}>
                  {PROFILE_COPY.saved}
                </Text>
              ) : null}
              <PersonalData
                read={profile}
                onEdit={() => {
                  setSaved(false);
                  setEditing(true);
                }}
              />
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
});
