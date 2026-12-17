import { daysBack, dayWatch } from '@/features/share/domain/watch';
import { apiClient } from '@/services/api/client';
import { getActivities, type Activity } from '@/services/endpoints/activities';
import type { CalendarDay } from '@/services/endpoints/diary';

const hiit: Activity = { date: '2026-12-16', duration: 3120, calories: 385.6, hr_avg: 118, hr_max: 162 };
const day = { date: '2026-12-16', avg_hr: 118, max_hr: 162, intensity_zone: 'Zona 3', calories: 385.6 } as CalendarDay;

describe('SHARE-21, SHARE-22: what the watch adds', () => {
  it('gives the kcal and the zone of the Diário, and the minutes of the activity it read', () => {
    expect(dayWatch([hiit], '2026-12-16', day)).toEqual({ minutes: 52, calories: 386, zone: 3 });
  });

  it('has no zone without heart rate, and finds the minutes by the calories', () => {
    const noHeartRate = { ...day, avg_hr: null, max_hr: null, intensity_zone: 'Sem FC' };

    expect(dayWatch([{ ...hiit, hr_avg: 0, hr_max: 0 }], '2026-12-16', noHeartRate)).toEqual({ minutes: 52, calories: 386, zone: null });
  });

  it('keeps the kcal and the zone when the activities cannot be read', () => {
    expect(dayWatch([], '2026-12-16', day)).toEqual({ minutes: null, calories: 386, zone: 3 });
  });
});

describe('SHARE-24, SHARE-25: the same data of the Diário', () => {
  it('has nothing when the Diário has no watch data on the date', () => {
    const empty = { ...day, avg_hr: null, max_hr: null, intensity_zone: null, calories: null };

    expect(dayWatch([], '2026-12-16', empty)).toBeNull();
    expect(dayWatch([hiit], '2026-12-16', empty)).toBeNull();
    expect(dayWatch([hiit], '2026-12-16', null)).toBeNull();
  });

  it('never takes the minutes of another activity or of another date', () => {
    const run = { ...hiit, duration: 7200, calories: 700, hr_avg: 150, hr_max: 180 };

    expect(dayWatch([run, hiit], '2026-12-16', day)?.minutes).toBe(52);
    expect(dayWatch([{ ...hiit, date: '2026-12-15' }], '2026-12-16', day)?.minutes).toBeNull();
    expect(dayWatch([{ ...hiit, hr_max: 170 }], '2026-12-16', day)?.minutes).toBeNull();
    expect(dayWatch([{ ...hiit, hr_avg: 120 }], '2026-12-16', day)?.minutes).toBeNull();
    // Same heart rate, longer and with other calories: it is not the one the Diário read.
    expect(dayWatch([{ ...hiit, duration: 7200, calories: 700 }, hiit], '2026-12-16', day)?.minutes).toBe(52);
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
      data: { physiological_activities: [{ ...hiit, sport: 'hiit', device_type: 'garmin' }], workout_activities: [] },
    });

    await expect(getActivities(7)).resolves.toEqual({ physiological_activities: [hiit] });
    expect(get).toHaveBeenCalledWith('/health-data/raw-data', { params: { days: 7 } });

    get.mockResolvedValueOnce({ data: { physiological_activities: 'no' } });
    await expect(getActivities(7)).rejects.toMatchObject({ kind: 'invalid_response' });
  });
});
