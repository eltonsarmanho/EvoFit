# STATE

## Decisions

### AD-001
- **Decision**: O app se identifica somente com tokens emitidos pela API (`/api/auth/mobile/*`): access token JWT de 15 minutos e refresh token opaco rotativo. Os tokens ficam apenas no `expo-secure-store`. O app nunca envia `google_id`.
- **Reason**: A API deriva a identidade do token por middleware; o app não guarda e-mail nem senha como credencial e não duplica regra de negócio do backend.
- **Trade-off**: A renovação é reativa (acontece após um 401) e a sessão depende da rotação de refresh do backend. Perder a resposta de uma renovação obriga a entrar de novo.
- **Scope**: `src/services/api`, `src/features/auth`, toda feature que chame a API.
- **Date**: 2026-12-04
- **Status**: active

### AD-002
- **Decision**: Dados secretos (senha, access token, refresh token) nunca passam por `useMutation` nem `useQuery`. Fluxos com segredo são funções assíncronas com estado local.
- **Reason**: O `MutationCache` guarda `variables` e o cache de queries guarda os dados; ambos ficam em memória e visíveis a ferramentas de depuração.
- **Trade-off**: Esses fluxos não ganham retry, estado de mutação nem devtools do TanStack Query.
- **Scope**: `src/features/auth`, e qualquer feature futura que envie senha (por exemplo, alterar senha em `profile-devices`).
- **Date**: 2026-12-04
- **Status**: active

### AD-003
- **Decision**: Todo erro HTTP sai de `src/services/api` como `AppApiError` (`kind`, `status`, `retryAfter`). Telas, hooks e cache nunca veem `AxiosError`.
- **Reason**: O `AxiosError` carrega o cabeçalho Authorization e o corpo da requisição (senha, refresh token).
- **Trade-off**: Detalhes do corpo de erro do backend não chegam à UI; a UI usa textos fixos por `kind` e `status`.
- **Scope**: `src/services/api`, `src/services/endpoints/*`, toda feature que chame a API.
- **Date**: 2026-12-04
- **Status**: active

### AD-004
- **Decision**: O estado local persistente do app (rascunho de execução, fila de envio e respostas guardadas para leitura offline) vive no SQLite (`expo-sqlite`), com `user_id` em toda linha e toda função de repositório recebendo o usuário. As consultas que leem esse estado usam `networkMode: 'always'` e caem para o SQLite quando a rede falha.
- **Reason**: Uma tecnologia só, apagar os dados de um usuário numa transação e sobreviver ao `resetQueryCache()` do fim de sessão; a persistência do TanStack Query seria um blob sem dono por usuário.
- **Trade-off**: A leitura com fallback é código nosso para cada consulta offline, e o banco não é criptografado (nenhum token ou senha entra nele, AD-002).
- **Scope**: `src/services/local-store`, `src/features/training`, e toda feature futura com leitura ou escrita offline (`diary-history`, `home-dashboard`, `evolution`).
- **Date**: 2026-12-04
- **Status**: active

### AD-005
- **Decision**: Regra que impede perda de dados do aluno vale no servidor; o app só a reflete. Uma ação destrutiva (por exemplo desagendar um treino que apaga cargas em cascata) só é chamada pelo app depois da checagem local e o servidor continua a recusar com 409 quando a regra é violada.
- **Reason**: O app não enxerga outro aparelho, a fila de outro dispositivo nem dados guardados velhos; só o servidor tem o estado completo.
- **Trade-off**: Cada regra assim exige uma mudança no backend e um deploy autorizado antes de o botão aparecer; até lá o app esconde a ação (por exemplo UNSCH-14); no Diário, em vez de esconder em silêncio, o dia diz o motivo (DUNS-03) e o botão aparece com a regra do servidor presente mesmo que a data não conste em `scheduled_dates`.
- **Scope**: Toda ação destrutiva ou irreversível do app (`training-adjustments`, `diary-history` ao apagar execuções).
- **Date**: 2026-12-05
- **Status**: active

### AD-006
- **Decision**: Os gráficos do app são componentes próprios sobre `react-native-svg` (linha, barras horizontais e barras empilhadas em `src/components/charts`), sem biblioteca de gráficos; só tokens de tema, resumo em texto para leitor de tela e no máximo 120 pontos por série.
- **Reason**: `react-native-svg` já está instalado; três formas simples cobrem a aba Evolução, são testáveis no jest, evitam dependência nativa nova no Expo Go e deixam a identidade visual toda nos tokens.
- **Trade-off**: Escala, eixos e acessibilidade são código nosso; sem zoom, toque em ponto ou animação. Uma forma nova (dispersão, área) exige novo componente ou revisão desta decisão.
- **Scope**: `src/components/charts`, `src/features/evolution` e toda feature futura que desenhe gráfico (`ai-reports`, `profile-devices`).
- **Date**: 2026-12-06
- **Status**: active

## Handoff

- **Feature**: `.specs/features/evolution-clarity`
- **Phase / Task**: Execute concluído (T1-T9 de `evolution-clarity`, um commit por task); aguarda o Verifier independente
- **Completed**: `mobile-auth` (PASS); `training-execution` (PASS, TRAIN-01..65); `training-adjustments` (PASS-WITH-GAPS com as lacunas fechadas, UNSCH-01..14, VID-01..11); `diary-history` (Execute concluído, DIARY-01..39); `diary-unschedule` (Execute concluído, DUNS-01..20, sem verificação independente); `navigation-ux` (Execute concluído, NAV-01..24; sem verificação independente); `home-dashboard` (Execute concluído, HOME-01..19; sem verificação independente); `evolution` (Execute concluído, EVO-01..23); `evolution-clarity` (Execute concluído, ECL-01..15 em `Implementing`)
- **In-progress** (file:line): none
- **Next step**: despachar o Verifier independente de `evolution-clarity` (autor != verificador; produz `validation.md`), depois os de `home-dashboard`, `navigation-ux` e `diary-unschedule`. Fora do código, com o responsável: teste manual no iOS e no Android da leitura nova (status, zonas, "Como ler", semana selecionável em 7, 30 e 90 dias, fonte grande, tema escuro, leitor de tela) e de editar e excluir (online, offline, voltar do Android, teclado), e `git push`
- **UX ideas (fora do spec, não implementadas)**: seletor de data nativo no lugar do campo AAAA-MM-DD (HIG, Pickers; Material 3, Date pickers); anunciar resultados com `AccessibilityInfo.announceForAccessibility` (o papel `alert` não é anunciado sozinho no iOS); revisar o contraste de `zone0` e de `onPrimary` sobre `primary` no escuro (WCAG 1.4.3, 1.4.11); trocar "sua carga" no texto de vazio de Treino por linguagem simples
- **Blockers**: verificação em aparelho da Evolução, da Início, da barra de navegação e da remoção no Diário; M5 do `mobile-auth` no aparelho
- **Uncommitted files**: none
- **Branch**: main (local, sem push)
