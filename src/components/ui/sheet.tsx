import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFocusOnOpen } from '@/components/ui/use-focus-on-open';
import { useReduceMotion } from '@/components/ui/use-reduce-motion';
import { minTouch, scrim } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type SheetProps = {
  title: string;
  onClose: () => void;
  /** A call is running: neither the button, the scrim nor the Android back closes the sheet. */
  busy?: boolean;
  children: ReactNode;
};

/** A panel over the screen, from the bottom: a short choice without leaving where the student is. */
export function Sheet({ title, onClose, busy = false, children }: SheetProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const reduceMotion = useReduceMotion();
  const heading = useFocusOnOpen();
  const close = () => {
    if (!busy) onClose();
  };

  return (
    <Modal testID="sheet" transparent visible animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={close}>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        {/* The scrim closes by touch only: the screen reader has the "Fechar" button. */}
        <Pressable testID="sheet-scrim" accessible={false} onPress={close} style={[styles.fill, styles.scrim]} />
        <SafeAreaView
          edges={['bottom']}
          accessibilityViewIsModal
          style={[styles.panel, { backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg }]}>
          <View style={[styles.header, { paddingLeft: spacing.lg, paddingRight: spacing.sm, gap: spacing.sm }]}>
            <Text ref={heading} accessibilityRole="header" style={[typography.heading, styles.title, { color: colors.text }]}>
              {title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Fechar"
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={close}
              style={[styles.close, { opacity: busy ? 0.4 : 1 }]}>
              <X size={22} color={colors.text} />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.md }}>
            {children}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrim: { backgroundColor: scrim },
  panel: { maxHeight: '85%' },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch },
  title: { flex: 1 },
  close: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
});
