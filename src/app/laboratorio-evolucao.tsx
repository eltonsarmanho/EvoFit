import { Redirect } from 'expo-router';

import { LabScreen } from '@/features/evolution/lab/lab-screen';

/** TEMPORARY design lab of the Evolução charts (evolution-insights, EVI-01): development only. */
export default function LabRoute() {
  return __DEV__ ? <LabScreen /> : <Redirect href="/evolucao" />;
}
