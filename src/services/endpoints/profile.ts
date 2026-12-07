import { z } from 'zod';

import { apiClient } from '@/services/api/client';
import { parse } from '@/services/endpoints/parse';

const fields = {
  name: z.string().nullable(),
  email: z.string(),
  birthdate: z.string().nullable(),
  gender: z.string().nullable(),
  height: z.number().nullable(),
  weight: z.number().nullable(),
};

/** `data` of `GET /users/profile`; anything else the server sends is dropped before the stored copy. */
export const profileSchema = z.object({
  ...fields,
  has_password: z.boolean().optional(),
  /** Name of the responsible trainer; absent on a server that does not tell. */
  trainer_name: z.string().nullish(),
});
export type Profile = z.infer<typeof profileSchema>;

const readSchema = z.object({ data: profileSchema });
const savedSchema = z.object({ data: z.object(fields) });

/** Only the changed fields travel; `null` erases an optional one. */
export type ProfilePatch = {
  name?: string;
  birthdate?: string | null;
  gender?: string | null;
  height?: number | null;
  weight?: number | null;
};

export async function getProfile(): Promise<Profile> {
  const { data } = await apiClient.get('/users/profile');
  return parse(readSchema, data).data;
}

export async function updateProfile(patch: ProfilePatch): Promise<z.infer<typeof savedSchema>['data']> {
  const { data } = await apiClient.put('/users/profile', patch);
  return parse(savedSchema, data).data;
}

/** The passwords only travel in this body: never stored, cached or logged (PROF-12). */
export async function setPassword(current: string, next: string): Promise<void> {
  await apiClient.put('/auth/set-password', {
    current_password: current,
    new_password: next,
    confirm_password: next,
  });
}
