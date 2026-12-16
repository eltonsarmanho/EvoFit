/** The texts of the watches on the Início and of the screen that chooses one (WATCH-02 to WATCH-09). */
export const WATCH_COPY = {
  screenTitle: 'Relógios',
  ctaTitle: 'Conecte seu relógio',
  ctaLine: 'Garmin ou Polar. Seus treinos aparecem aqui.',
  unknownTitle: 'Relógios',
  unknownLine: 'Toque para ver a conexão.',
  switchLink: 'Trocar de relógio',
  twoConnected: 'Dois relógios conectados. Use só um para o treino não ser contado duas vezes.',
  choose: 'Escolha qual relógio conectar para ver seus treinos no EvoFit.',
  onlyOne: 'Só um relógio fica conectado. Ao conectar outro, o atual é desconectado. As atividades já sincronizadas continuam no histórico.',
  /** After the new watch connected and the other one could not be disconnected (WATCH-09). */
  otherStays: (name: 'Garmin' | 'Polar') => `Conectado. Não foi possível desconectar o ${name}. Desconecte pela tela dele.`,
} as const;
