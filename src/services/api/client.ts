import axios from 'axios';

import { env } from '@/config/env';

export const REQUEST_TIMEOUT_MS = 15_000;

// eslint-disable-next-line import/no-named-as-default-member -- documented axios API
export const apiClient = axios.create({
  baseURL: env.apiUrl,
  timeout: REQUEST_TIMEOUT_MS,
  headers: { Accept: 'application/json' },
});
