import fs from 'fs';
import path from 'path';

import { render, screen } from '@testing-library/react-native';

import { HeartRateBlock } from '@/features/diary/components/heart-rate-block';

const day = (extra: object) => ({ date: '2026-12-02', ...extra });

describe('DIARY-21: heart-rate data', () => {
  it('shows average and maximum, the zone and rounded calories', async () => {
    await render(
      <HeartRateBlock day={day({ has_heart_rate_data: true, avg_hr: 132, max_hr: 171, intensity_zone: 'Zona 3', calories: 419.6 })} />,
    );

    expect(screen.getByText('FC média 132 bpm · máxima 171 bpm')).toBeTruthy();
    expect(screen.getByText('Zona 3')).toBeTruthy();
    expect(screen.getByText('420 kcal')).toBeTruthy();
  });

  it('rounds average and maximum to the nearest integer', async () => {
    await render(<HeartRateBlock day={day({ has_heart_rate_data: true, avg_hr: 142.6, max_hr: 170.4, intensity_zone: 'Zona 3' })} />);

    expect(screen.getByText('FC média 143 bpm · máxima 170 bpm')).toBeTruthy();
  });

  it('omits only the missing value, with no "null" or "NaN"', async () => {
    await render(<HeartRateBlock day={day({ has_heart_rate_data: true, avg_hr: null, max_hr: 171, intensity_zone: 'Zona 2' })} />);

    expect(screen.getByText('FC máxima 171 bpm')).toBeTruthy();
    expect(screen.queryByText('média', { exact: false })).toBeNull();
    expect(screen.queryByText('null', { exact: false })).toBeNull();
    expect(screen.queryByText('NaN', { exact: false })).toBeNull();
  });

  it('shows only the average when the maximum is missing, and no kcal without calories', async () => {
    await render(<HeartRateBlock day={day({ has_heart_rate_data: true, avg_hr: 120, max_hr: null, intensity_zone: 'Zona 1' })} />);

    expect(screen.getByText('FC média 120 bpm')).toBeTruthy();
    expect(screen.queryByText('máxima', { exact: false })).toBeNull();
    expect(screen.queryByText('kcal', { exact: false })).toBeNull();
  });

  it('shows no zone line for an unknown zone value', async () => {
    await render(<HeartRateBlock day={day({ has_heart_rate_data: true, avg_hr: 120, max_hr: 150, intensity_zone: 'Zona 9' })} />);

    expect(screen.queryByText('Zona 9')).toBeNull();
  });
});

describe('DIARY-22: activity without heart rate', () => {
  it('shows the message and the calories when they exist', async () => {
    await render(<HeartRateBlock day={day({ has_heart_rate_data: false, intensity_zone: 'Sem FC', calories: 300 })} />);

    expect(screen.getByText('Atividade registrada sem frequência cardíaca')).toBeTruthy();
    expect(screen.getByText('300 kcal')).toBeTruthy();
    expect(screen.queryByText('FC média', { exact: false })).toBeNull();
  });

  it('shows the message alone when there are no calories', async () => {
    await render(<HeartRateBlock day={day({ intensity_zone: 'Sem FC' })} />);

    expect(screen.getByText('Atividade registrada sem frequência cardíaca')).toBeTruthy();
    expect(screen.queryByText('kcal', { exact: false })).toBeNull();
  });
});

describe('no activity', () => {
  it.each([[null], [day({})], [day({ scheduled_training: 'Treino A', has_heart_rate_data: false })]])('%p renders nothing', async (value) => {
    await render(<HeartRateBlock day={value} />);

    expect(screen.toJSON()).toBeNull();
  });

  it('colors come only from the theme', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/diary/components/heart-rate-block.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).toContain('useTheme');
  });
});
