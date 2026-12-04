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

## Handoff

- **Feature**: `.specs/features/mobile-auth`
- **Phase / Task**: Execute concluída (T1-T33, todas com commit); falta a validação
- **Completed**: scaffold Expo SDK 58; feature `mobile-auth` implementada (T1-T33)
- **In-progress** (file:line): none
- **Next step**: Verifier independente (validation.md), depois a verificação manual M1-M7 (seção "Manual Verification" de `tasks.md`) pelo responsável, no aparelho com Expo Go contra o backend local
- **Blockers**: deploy do `backend-mobile-auth` em produção depende de autorização (o app testa contra o backend local)
- **Uncommitted files**: none
- **Branch**: main (local, sem push)
