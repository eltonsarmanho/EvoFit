import type { File } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StackHeader } from '@/components/navigation/stack-header';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { StatusMessage } from '@/components/ui/status-message';
import { TextAction } from '@/components/ui/text-action';
import { sessionManager } from '@/features/auth/session';
import { KINDS, PERIODS, periodLabel, type ReportDays, type ReportKind } from '@/features/report/domain';
import { openReport, removeReports, shareReport, writeReport } from '@/features/report/file';
import { useIsOnline } from '@/features/training/connectivity';
import { getReport } from '@/services/endpoints/report';
import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export const REPORT_COPY = {
  title: 'Relatório',
  intro: 'Um resumo dos seus registros em PDF, para guardar ou mostrar a quem você quiser.',
  period: 'Período',
  size: 'Tamanho',
  generate: 'Gerar relatório',
  offline: 'Sem conexão. Para gerar o relatório, conecte-se à internet.',
  loading: 'Preparando seu relatório…',
  cancel: 'Cancelar',
  ready: 'Relatório pronto',
  openOrSave: 'Abrir ou salvar',
  open: 'Abrir',
  saveOrSend: 'Salvar ou enviar',
  change: 'Mudar período ou tamanho',
  failed: 'Não foi possível gerar o relatório.',
  retry: 'Tentar de novo',
  notOpened: 'Não foi possível abrir o PDF.',
  notOpenedAndroid: 'Não foi possível abrir o PDF. Tente salvar ou enviar o arquivo.',
} as const;

type Step = { at: 'choose' } | { at: 'loading' } | { at: 'failed' } | { at: 'ready'; file: File; kind: ReportKind };

/** The student's evolution report: choose, generate and hand the PDF to the system (student-report). */
export function ReportScreen() {
  const { colors, spacing, radius, typography } = useTheme();
  const online = useIsOnline();
  const [days, setDays] = useState<ReportDays>(30);
  const [kind, setKind] = useState<ReportKind>('compacto');
  const [step, setStep] = useState<Step>({ at: 'choose' });
  const [problem, setProblem] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  // The system refuses a second sheet or viewer while one is opening, and the first tap did work.
  const handing = useRef(false);

  // Leaving aborts the request and takes the file away (REL-05, REL-14).
  useEffect(() => {
    removeReports();
    return () => {
      request.current?.abort();
      removeReports();
    };
  }, []);

  const generate = async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const session = sessionManager.getCurrent()?.generation;
    const stale = () => controller.signal.aborted || sessionManager.getCurrent()?.generation !== session;
    setProblem(null);
    setStep({ at: 'loading' });
    try {
      const report = await getReport(days, kind, controller.signal);
      if (stale()) return;
      const file = await writeReport(report);
      if (stale()) return removeReports();
      setStep({ at: 'ready', file, kind });
    } catch {
      if (!stale()) setStep({ at: 'failed' });
    }
  };

  const change = () => {
    request.current?.abort();
    removeReports();
    setProblem(null);
    setStep({ at: 'choose' });
  };

  const hand = async (action: () => Promise<void>) => {
    if (handing.current) return;
    handing.current = true;
    setProblem(null);
    try {
      await action();
    } catch {
      setProblem(Platform.OS === 'android' ? REPORT_COPY.notOpenedAndroid : REPORT_COPY.notOpened);
    } finally {
      handing.current = false;
    }
  };

  const heading = [typography.body, { color: colors.text, fontFamily: fonts.textSemibold }];
  const muted = [typography.body, styles.center, { color: colors.textMuted }];
  let body;
  let footer = null;

  if (step.at === 'choose') {
    body = (
      <>
        {online ? null : <StatusMessage message={REPORT_COPY.offline} tone="warning" />}
        <Text style={[typography.body, { color: colors.textMuted }]}>{REPORT_COPY.intro}</Text>
        <Text accessibilityRole="header" style={heading}>
          {REPORT_COPY.period}
        </Text>
        <SegmentedControl options={PERIODS.map((id) => ({ id, label: `${id} dias` }))} value={days} onChange={setDays} />
        <Text accessibilityRole="header" style={heading}>
          {REPORT_COPY.size}
        </Text>
        <View accessibilityRole="radiogroup" style={{ gap: spacing.sm }}>
          {KINDS.map(({ id, label, detail }) => {
            const selected = id === kind;
            return (
              <Pressable
                key={id}
                accessibilityRole="radio"
                accessibilityLabel={`${label}, ${detail}`}
                accessibilityState={{ checked: selected }}
                onPress={() => setKind(id)}
                style={[
                  styles.option,
                  {
                    borderColor: selected ? colors.link : colors.border,
                    borderRadius: radius.md,
                    padding: spacing.md,
                    gap: spacing.md,
                  },
                ]}>
                <View style={[styles.dot, { borderColor: selected ? colors.link : colors.borderStrong }]}>
                  {selected ? <View style={[styles.fillDot, { backgroundColor: colors.link }]} /> : null}
                </View>
                <View style={styles.fill}>
                  <Text style={heading}>{label}</Text>
                  <Text style={[typography.caption, { color: colors.textMuted }]}>{detail}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </>
    );
    footer = <Button label={REPORT_COPY.generate} disabled={!online} onPress={() => void generate()} />;
  } else if (step.at === 'loading') {
    body = (
      <>
        <ActivityIndicator size="large" color={colors.primary} />
        <StatusMessage message={REPORT_COPY.loading} style={styles.center} />
        <TextAction role="button" label={REPORT_COPY.cancel} onPress={change} />
      </>
    );
  } else if (step.at === 'failed') {
    body = (
      <>
        <StatusMessage message={REPORT_COPY.failed} tone="danger" style={styles.center} />
        {online ? null : <StatusMessage message={REPORT_COPY.offline} tone="warning" style={styles.center} />}
      </>
    );
    footer = (
      <>
        <Button label={REPORT_COPY.retry} disabled={!online} onPress={() => void generate()} />
        <TextAction role="button" label={REPORT_COPY.change} onPress={change} />
      </>
    );
  } else {
    const { file } = step;
    body = (
      <>
        <StatusMessage message={REPORT_COPY.ready} style={[styles.center, { fontFamily: fonts.textSemibold }]} />
        <View>
          <Text style={muted}>{periodLabel(file.name)}</Text>
          <Text style={muted}>{KINDS.find(({ id }) => id === step.kind)?.label}</Text>
          <Text style={muted}>{file.name}</Text>
        </View>
        <StatusMessage message={problem} tone="danger" style={styles.center} />
      </>
    );
    footer = (
      <>
        {Platform.OS === 'android' ? (
          <>
            <Button label={REPORT_COPY.open} onPress={() => void hand(() => openReport(file))} />
            <Button label={REPORT_COPY.saveOrSend} variant="secondary" onPress={() => void hand(() => shareReport(file))} />
          </>
        ) : (
          <Button label={REPORT_COPY.openOrSave} onPress={() => void hand(() => shareReport(file))} />
        )}
        <TextAction role="button" label={REPORT_COPY.change} onPress={change} />
      </>
    );
  }

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <StackHeader title={REPORT_COPY.title} parent="/perfil" backTitle="Voltar" />
      <ScrollView
        contentContainerStyle={[{ padding: spacing.lg, gap: spacing.lg }, step.at !== 'choose' && styles.middle]}>
        {body}
      </ScrollView>
      {footer ? <View style={{ padding: spacing.lg, gap: spacing.sm }}>{footer}</View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  middle: { flexGrow: 1, justifyContent: 'center' },
  center: { textAlign: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', borderWidth: 2, minHeight: minTouch },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  fillDot: { width: 10, height: 10, borderRadius: 5 },
});
