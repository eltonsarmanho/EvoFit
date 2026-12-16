import { daysBack, dayWatch } from '@/features/share/domain/watch';
import { apiClient } from '@/services/api/client';
import { getActivities, type Activity } from '@/services/endpoints/activities';
import type { CalendarDay } from '@/services/endpoints/diary';

const strength: Activity = { date: '2026-12-16', sport: 'strength_training', duration: 3120, calories: 385.6, hr_avg: 118, hr_max: 162 };
const day = { date: '2026-12-16', avg_hr: 118, max_hr: 162, intensity_zone: 'Zona 3' } as CalendarDay;

describe('SHARE-21, SHARE-22: the activity of the watch', () => {
  it('gives minutes, kcal and the zone of the calendar', () => {
    expect(dayWatch([strength], '2026-12-16', day)).toEqual({ minutes: 52, calories: 386, zone: 3 });
  });

  it('reads the Polar sport too', () => {
    expect(dayWatch([{ ...strength, sport: 'STRENGTH_TRAINING' }], '2026-12-16', day)?.minutes).toBe(52);
  });

  it('has no zone without heart rate, or when the calendar read another activity', () => {
    expect(dayWatch([{ ...strength, hr_avg: 0, hr_max: 0 }], '2026-12-16', { ...day, avg_hr: 0, max_hr: 0 })?.zone).toBeNull();
    expect(dayWatch([strength], '2026-12-16', { ...day, avg_hr: 150 })?.zone).toBeNull();
    expect(dayWatch([strength], '2026-12-16', { ...day, intensity_zone: 'Sem FC' })?.zone).toBeNull();
    expect(dayWatch([strength], '2026-12-16', null)?.zone).toBeNull();
  });
});

describe('SHARE-24, SHARE-25: which activity', () => {
  it('has nothing without a strength activity on the date', () => {
    expect(dayWatch([{ ...strength, sport: 'running' }], '2026-12-16', day)).toBeNull();
    expect(dayWatch([{ ...strength, date: '2026-12-15' }], '2026-12-16', day)).toBeNull();
    expect(dayWatch([], '2026-12-16', day)).toBeNull();
    expect(dayWatch([{ ...strength, duration: 0, calories: 0, hr_avg: 0 }], '2026-12-16', day)).toBeNull();
  });

  it('takes the longest of the strength activities', () => {
    const short = { ...strength, duration: 600, calories: 80, hr_avg: 100, hr_max: 130 };

    expect(dayWatch([short, strength], '2026-12-16', day)).toEqual({ minutes: 52, calories: 386, zone: 3 });
  });
});

describe('the read of the activities', () => {
  it('asks the days back to the date, and none for the future or over a year', () => {
    expect(daysBack('2026-12-16', '2026-12-16')).toBe(1);
    expect(daysBack('2026-12-10', '2026-12-16')).toBe(7);
    expect(daysBack('2026-12-17', '2026-12-16')).toBeNull();
    expect(daysBack('2025-12-16', '2026-12-16')).toBeNull();
  });

  it('keeps only the fields of the art, and refuses an unknown shape', async () => {
    const get = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: { physiological_activities: [{ ...strength, device_type: 'garmin' }], workout_activities: [] },
    });

    await expect(getActivities(7)).resolves.toEqual({ physiological_activities: [strength] });
    expect(get).toHaveBeenCalledWith('/health-data/raw-data', { params: { days: 7 } });

    get.mockResolvedValueOnce({ data: { physiological_activities: 'no' } });
    await expect(getActivities(7)).rejects.toMatchObject({ kind: 'invalid_response' });
  });
});
