import { isNewer } from '@/features/app-update/domain';

it.each([
  ['1.0.9', '1.0.8', true],
  ['1.0.10', '1.0.9', true],
  ['1.1.0', '1.0.9', true],
  ['2.0.0', '1.9.9', true],
  ['1.0.8', '1.0.8', false],
  ['1.0.7', '1.0.8', false],
  ['1.0.9', '1.0.10', false],
])('UPD-02, UPD-06: %s against %s is newer: %s', (published, installed, newer) => {
  expect(isNewer(published, installed)).toBe(newer);
});

it.each(['', '1.0', 'nova', '1.0.9-beta'])('UPD-07: "%s" is not a version', (published) => {
  expect(isNewer(published, '1.0.8')).toBe(false);
  expect(isNewer('1.0.9', published)).toBe(false);
});
