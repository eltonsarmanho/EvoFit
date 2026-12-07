/** Fails an installable build whose API address is missing or not `https` (HARD-02). Development is free. */
function checkApiUrl({ EAS_BUILD, EAS_BUILD_PROFILE, EXPO_PUBLIC_API_URL }) {
  if (EAS_BUILD !== 'true' || EAS_BUILD_PROFILE === 'development') return;
  if (!EXPO_PUBLIC_API_URL) {
    throw new Error('Build interrompido: falta a variável EXPO_PUBLIC_API_URL no ambiente do EAS.');
  }
  if (!/^https:\/\/[^/]/i.test(EXPO_PUBLIC_API_URL)) {
    throw new Error('Build interrompido: EXPO_PUBLIC_API_URL precisa começar com https:// para o app instalável.');
  }
}

module.exports = { checkApiUrl };
