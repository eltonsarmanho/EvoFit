import { apiClient } from '@/services/api/client';
import { getAnamnesis, getNotices, markNoticeRead, sendAnamnesis } from '@/services/endpoints/student';

import { installFakeAdapter, type FakeAdapter } from '../support/fake-adapter';

let fake: FakeAdapter;
beforeEach(() => {
  fake = installFakeAdapter(apiClient);
});
afterEach(() => fake.uninstall());

it('HFN-19, HFN-20: reads the notices and marks one as read', async () => {
  const body = { unread: 1, notices: [{ id: 4, kind: 'training', ref_id: 9, title: 'Treino', created_at: '2026-12-27T10:00:00Z', read: false }] };
  fake.on('GET', '/student/notices', { data: body });
  fake.on('POST', '/student/notices/4/read', { data: { ok: true } });

  expect(await getNotices()).toEqual(body);
  await markNoticeRead(4);
  expect(fake.calls.map((call) => call.method)).toEqual(['GET', 'POST']);
});

it('HFN-05, HFN-09: reads the questionnaire and sends the answers with the consent', async () => {
  const body = { pending: null, trainer_name: 'Ana', answered_at: null, questions: [], responses: {} };
  fake.on('GET', '/student/anamnesis', { data: body }, { data: { ...body, questions: [{ key: 'x' }] } });
  fake.on('POST', '/student/anamnesis', { data: { ok: true, seek_care: true } });

  expect(await getAnamnesis()).toEqual(body);
  await expect(getAnamnesis()).rejects.toMatchObject({ kind: 'invalid_response' });
  expect(await sendAnamnesis(8, { has_pain: 'nao' }, true)).toEqual({ ok: true, seek_care: true });
  expect(fake.calls[2].json).toEqual({ request_id: 8, responses: { has_pain: 'nao' }, consent: true });
});
