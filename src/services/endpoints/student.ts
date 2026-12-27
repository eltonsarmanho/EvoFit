import { z } from 'zod';

import { apiClient } from '@/services/api/client';
import { parse } from '@/services/endpoints/parse';

/** The student's own notices and health questionnaire (`/student/*`, health-form-notices). */

const noticeSchema = z.object({
  id: z.number(),
  kind: z.string(),
  ref_id: z.number(),
  title: z.string(),
  created_at: z.string(),
  read: z.boolean(),
});
const noticesSchema = z.object({ unread: z.number(), notices: z.array(noticeSchema) });
export type Notice = z.infer<typeof noticeSchema>;
export type Notices = z.infer<typeof noticesSchema>;

const questionSchema = z.object({
  key: z.string(),
  label: z.string(),
  type: z.enum(['single', 'multi', 'text', 'integer']),
  options: z.array(z.object({ value: z.string(), label: z.string(), group: z.string() })),
  required: z.boolean(),
  student_required: z.boolean(),
  help_text: z.string().nullable(),
  show_if: z.tuple([z.string(), z.array(z.string())]).nullable(),
  section: z.string(),
  min: z.number().nullable(),
  max: z.number().nullable(),
});
const answersSchema = z.record(z.string(), z.union([z.string(), z.number(), z.array(z.string())]));
const anamnesisSchema = z.object({
  pending: z.object({ id: z.number(), expires_at: z.string() }).nullable(),
  trainer_name: z.string(),
  answered_at: z.string().nullable(),
  questions: z.array(questionSchema),
  responses: answersSchema,
});
export type Question = z.infer<typeof questionSchema>;
export type Answers = z.infer<typeof answersSchema>;
export type Anamnesis = z.infer<typeof anamnesisSchema>;

export async function getNotices(signal?: AbortSignal): Promise<Notices> {
  const { data } = await apiClient.get('/student/notices', { signal });
  return parse(noticesSchema, data);
}

export async function markNoticeRead(id: number): Promise<void> {
  await apiClient.post(`/student/notices/${id}/read`);
}

export async function getAnamnesis(signal?: AbortSignal): Promise<Anamnesis> {
  const { data } = await apiClient.get('/student/anamnesis', { signal });
  return parse(anamnesisSchema, data);
}

/** The answers are health data: they go from the screen to this call only, never to a cache or a log. */
export async function sendAnamnesis(requestId: number, responses: Answers, consent: boolean): Promise<{ seek_care: boolean }> {
  const { data } = await apiClient.post('/student/anamnesis', { request_id: requestId, responses, consent });
  return parse(z.object({ ok: z.literal(true), seek_care: z.boolean() }), data);
}
