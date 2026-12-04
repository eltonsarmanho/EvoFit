# Autenticação do App (mobile-auth) — Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, adequacy review, Verifier, discrimination sensor).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/mobile-auth/design.md`
**Spec**: `.specs/features/mobile-auth/spec.md`
**Status**: Approved

---

## Test Coverage Matrix

> Generated from codebase, project guidelines and spec - confirm before Execute. Guidelines found: `CLAUDE.md` ("Run typecheck, lint and tests before declaring a task done"; tests in `tests/`; `@/` maps to `src/`), `AGENTS.md` (check Expo SDK 58 docs before using an API from memory), `jest.config.js` (preset `jest-expo`, `testMatch: tests/**/*.test.ts?(x)`, no coverage threshold), `package.json` scripts. Existing samples (`tests/env.test.ts`, `tests/health.test.ts`) are unit tests and serve as the floor.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Schemas (Zod contract/stored item) | unit | Every accept/reject rule that a spec AC states (AUTH-11, 16, 26) | `tests/session/*.test.ts` | `npx jest tests/session` |
| Session domain (`services/session`) | unit | All branches; 1:1 to spec ACs; every listed edge case; injected fake storage with programmable failures; fake clock where time matters | `tests/session/*.test.ts` | `npx jest tests/session` |
| HTTP layer (`services/api`, `services/endpoints`) | unit/integration | All branches; real Axios instance with a fake `adapter`; request shape, status mapping, ordering and concurrency (single flight) | `tests/api/*.test.ts` | `npx jest tests/api` |
| Feature use cases and hooks (`features/auth/*.ts`) | unit | All branches; 1:1 to spec ACs; hooks via `renderHook`; fake timers for countdown | `tests/auth/*.test.ts(x)` | `npx jest tests/auth` |
| UI components (`components/ui`, `features/auth/components`) | component | Rendered output, accessibility props, interaction per AC; no hard-coded colors | `tests/ui/*.test.tsx`, `tests/auth/*.test.tsx` | `npx jest tests/ui tests/auth` |
| Routes (`src/app/**`) | integration | `renderRouter` from `expo-router/testing-library` with the real route files: guard behavior, redirects, deep link, history. Tests of single route files and group layouts (T26-T29) use `renderRouter({appDir: <absolute path of src/app>, overrides: {_layout: Slot}})` (neutral root layout, no guard, no bootstrap); only T30 and T32 mount the real `src/app/_layout.tsx` | `tests/routes/*.test.tsx` | `npx jest tests/routes` |
| Cross-cutting (log hygiene, journey) | integration | Whole flows with captured console output and fake adapter; Success Criteria of the spec | `tests/integration/*.test.ts(x)` | `npx jest tests/integration` |
| Docs / config | none | - (build gate only) | - | build gate only |

Test support files (`tests/support/*.ts`) are created by the first task that needs them and are exercised by that task's tests. Global jest setup added by this feature: AsyncStorage mock (T5), `lucide-react-native` module mapper (T23); Node types for tests that read files (T4). Time-derived values use jest fake timers (lesson from the backend: pin the clock). Every new test must be shown to fail against a deliberate mutation of the code it covers (done by the Verifier's discrimination sensor, and by the author for security-relevant tests).

## Gate Check Commands

> Generated from `package.json` and `jest.config.js` - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | After tasks with unit/component tests | `npx jest <task test files> && npm run typecheck && npx eslint <files created or changed by the task>` |
| Full | After tasks with integration tests, route tasks and phase ends | `npm run typecheck && npm run lint && npm test` |
| Build | After the last task of the feature | `npm run typecheck && npm run lint && npm test && npx expo-doctor` |

Global rule: `npm test` (whole suite) must stay green at the end of every task; a task never deletes or weakens an existing test. Before T1, one housekeeping commit (not a task) approves the design and the plan: `docs(mobile-auth): approve design and plan the tasks` (sets the `Status` of `design.md`, `spec.md` and `tasks.md` to Approved, commits `tasks.md`, updates the `STATE.md` Handoff with next step T1).

---

## Execution Plan

Phases run in order; tasks inside a phase run in order. Each diagram starts with the last task of the previous phase to show the cross-phase link.

### Phase 1: Contratos e erros

```
T1 → T2 → T3
```

### Phase 2: Armazenamento da sessão

```
T3 → T4 → T5
```

### Phase 3: Gerenciador de sessão

```
T5 → T6 → T7 → T8
```

### Phase 4: Interceptors de autenticação

```
T8 → T9 → T10 → T11 → T12
```

### Phase 5: Composição e casos de uso

```
T12 → T13 → T14 → T15 → T16 → T17 → T18 → T19
```

### Phase 6: Componentes e hooks de UI

```
T19 → T20 → T21 → T22 → T23 → T24 → T25
```

### Phase 7: Rotas

```
T25 → T26 → T27 → T28 → T29 → T30
```

### Phase 8: Fechamento

```
T30 → T31 → T32 → T33
```

---

## Task Breakdown

### T1: Schemas do contrato e do item guardado

**What**: Criar os schemas Zod de usuário, resposta de login, resposta de refresh e item de sessão guardado, com os tipos inferidos.
**Where**: `src/services/session/schemas.ts`
**Depends on**: None
**Reuses**: Padrão de `src/services/endpoints/health.ts` (schema + tipo inferido); Zod 4 já instalado
**Requirement**: AUTH-11, AUTH-16, AUTH-26
**Test file**: `tests/session/schemas.test.ts`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `loginResponseSchema` aceita o corpo completo do contrato (inclui `name: null`) e rejeita, um caso por teste: `access_token` ou `refresh_token` vazio/ausente, `token_type` diferente de `"bearer"`, `user.id` não inteiro, `user.email` não texto, `user.name` que não seja texto nem nulo (`123`, `{}`) ou ausente, `admin` ou `super_admin` não booleano, `user` ausente
- [x] `refreshResponseSchema` exige `access_token` e `refresh_token` não vazios e aceita `user` ausente ou malformado sem falhar (o campo vira `undefined`)
- [x] `storedSessionSchema` aceita access token com três segmentos não vazios separados por ponto e rejeita: dois segmentos, segmento vazio, refresh token vazio, usuário inválido, `user.name` numérico ou ausente, chaves ausentes
- [x] Gate check passes: `npx jest tests/session/schemas.test.ts && npm run typecheck`
- [x] Test count: ≥ 17 tests pass (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): add Zod schemas for the mobile auth contract`
**Status**: Done

---

### T2: Erro do app e normalização de erros HTTP

**What**: Criar `AppApiError`, `toAppApiError` e `isTokenInvalid401`.
**Where**: `src/services/api/errors.ts`
**Depends on**: T1
**Reuses**: `axios` (usar imports nomeados `import { isAxiosError, isCancel } from 'axios'`, que evitam o aviso `import/no-named-as-default-member` que `src/services/api/client.ts` precisa suprimir), Zod (`ZodError`)
**Requirement**: AUTH-51, AUTH-53, AUTH-08, AUTH-12
**Test file**: `tests/api/errors.test.ts`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `AppApiError` tem `kind` (`session_expired`, `network`, `http`, `invalid_response`), `status` e `retryAfter` opcionais, `message` fixo por `kind`, sem `cause`; `Object.keys(erro)` contém somente `kind` e as chaves `status`/`retryAfter` quando definidas
- [x] `toAppApiError` converte: `AxiosError` sem resposta (rede, timeout, `ECONNABORTED`) e cancelamento → `network`; com resposta → `http` com `status`; `ZodError` → `invalid_response`; um `AppApiError` volta o mesmo objeto
- [x] Para 429, `retryAfter` é o valor inteiro positivo do cabeçalho `Retry-After`; ausente, `0`, negativo, decimal ou texto → 60
- [x] Um `AxiosError` construído com `config.headers.Authorization` e `config.data` contendo senha e refresh token produz erro cuja serialização (`JSON.stringify` e `String`) e propriedades próprias não contêm nenhum desses valores (AUTH-51, AUTH-24)
- [x] `isTokenInvalid401` é verdadeiro somente para status 401 com `data.detail === "Token inválido ou expirado"` exato; falso para 401 com outro `detail` (ex.: "Senha atual incorreta"), `detail` com diferença de caixa ou espaço, `data` ausente ou não objeto, e status diferente de 401 (AUTH-53)
- [x] Gate check passes: `npx jest tests/api/errors.test.ts && npm run typecheck`
- [x] Test count: ≥ 14 tests pass (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): add AppApiError and HTTP error normalization`
**Status**: Done

---

### T3: Endpoints de autenticação

**What**: Criar `login`, `refreshTokens`, `logout` e `getMe` sobre o `apiClient`, validando as respostas com os schemas; criar o adaptador falso de Axios dos testes.
**Where**: `src/services/endpoints/auth.ts`
**Depends on**: T2
**Reuses**: `apiClient` (`src/services/api/client.ts`), `src/services/endpoints/health.ts` (padrão), schemas de T1, `AppApiError` de T2
**Requirement**: AUTH-02, AUTH-11, AUTH-20, AUTH-26, AUTH-37
**Test file**: `tests/api/auth-endpoints.test.ts`; novo `tests/support/fake-adapter.ts` (adaptador de Axios programável que registra as requisições)

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `login(email, password)` faz `POST /auth/mobile/login` com corpo exatamente `{email, password}` (valores recebidos, sem alteração), devolve o corpo validado e não envia `google_id` (a ausência de `Authorization` com sessão ativa é verificada em T9, quando o interceptor existe)
- [x] `refreshTokens(token)` faz `POST /auth/mobile/refresh` com `{refresh_token}`; `logout(token)` faz `POST /auth/mobile/logout` com `{refresh_token}` e `timeout` de 5000 ms; `getMe(signal)` faz `GET /auth/mobile/me` repassando o `signal`; `login`, `refreshTokens` e `getMe` chegam ao adaptador com `timeout === REQUEST_TIMEOUT_MS` (15000, importado de `src/services/api/client.ts`, sem sobrescrita na chamada) e `logout` com `timeout === 5000` (AUTH-10)
- [x] `refreshTokens` devolve `{access_token, refresh_token, user?}`: `user` quando válido e `undefined` quando malformado ou ausente (AUTH-26)
- [x] Corpo 200 fora do contrato (token vazio, `token_type` errado, `user` malformado no login) rejeita com `AppApiError` `invalid_response`, sem expor o corpo recebido
- [x] `getMe` valida `{id, name|null, email, admin, super_admin}` e rejeita com `invalid_response` um 200 com `name` numérico ou ausente
- [x] O adaptador falso registra método, URL completa, cabeçalhos, corpo e `timeout` de cada chamada e permite programar resposta por rota, atraso e erro de rede; tem limite rígido de chamadas por instância (padrão 20): ao exceder, ou quando a rota não tem resposta programada ou a fila se esgotou, lança um erro de teste com mensagem fixa ("fake adapter: limite de chamadas excedido") em vez de repetir a última resposta; um teste prova que um laço de requisições além do limite rejeita e não trava (protege a execução contra mutações que removem o limite de repetição)
- [x] Gate check passes: `npx jest tests/api/auth-endpoints.test.ts && npm run typecheck`
- [x] Test count: ≥ 13 tests pass (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): add typed mobile auth endpoints`
**Status**: Done

---

### T4: Armazenamento seguro da sessão

**What**: Criar o módulo que lê, grava e apaga o item único da sessão no `expo-secure-store`, e o SecureStore falso dos testes.
**Where**: `src/services/session/secure-session-store.ts`
**Depends on**: T3
**Reuses**: `expo-secure-store` (`setItemAsync`, `getItemAsync`, `deleteItemAsync`, `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`); `storedSessionSchema` de T1
**Requirement**: AUTH-23, AUTH-17, AUTH-54
**Test file**: `tests/session/secure-session-store.test.ts`; novo `tests/support/fake-secure-store.ts` (mock em memória com falhas programáveis por operação, que registra as opções recebidas e **guarda os dados fora do escopo do módulo**, em `globalThis`, com `resetFakeSecureStore()` exportado, para que os dados sobrevivam a `jest.resetModules()` e simulem a persistência do aparelho entre aberturas do app)
**Also**: `tsconfig.json` (modify: `types: ["jest", "node"]`, necessário para os testes que usam `fs`/`path`) e, se `@types/node` não estiver instalado, `npx expo install -- --save-dev @types/node` (modify `package.json`)

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Existe um único item de chave `evofit.session.v1` com JSON `{accessToken, refreshToken, user}`; toda chamada ao SecureStore (leitura, gravação, remoção e a sobrescrita vazia) recebe `{keychainAccessible: AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY}` (asserção sobre as opções registradas pelo falso)
- [x] `loadStoredSession` devolve a sessão para item válido e `null` para: item ausente, `''`, JSON inválido, item sem chaves, token com formato inválido, usuário inválido e erro de leitura do SecureStore (nunca lança)
- [x] `saveStoredSession` faz uma única gravação com o item completo e propaga o erro quando a gravação falha
- [x] `eraseStoredSession` com contagem exata de chamadas: remoção ok → 1 `deleteItemAsync`, 0 `setItemAsync`, `true`; 1ª remoção falha e 2ª ok → 2 `deleteItemAsync`, 0 `setItemAsync`, `true`; as duas falham → 2 `deleteItemAsync` e 1 `setItemAsync(KEY, '', OPTIONS)`, `true`, e `loadStoredSession` depois disso devolve `null`; as duas remoções e a sobrescrita falham → 2 + 1 chamadas, `false`, sem lançar
- [x] Nenhuma gravação usa `AsyncStorage` (o falso do AsyncStorage não é chamado)
- [x] Os dados do SecureStore falso sobrevivem a `jest.resetModules()`; um teste lê `app.json` (`fs` + `JSON.parse`) e afirma que `expo.plugins` contém `expo-secure-store` e que a entrada não define `configureAndroidBackup: false` (a exclusão efetiva do backup do Android é verificação manual)
- [x] `npm run typecheck` aceita um teste que importa `fs` e `path`
- [x] Gate check passes: `npx jest tests/session/secure-session-store.test.ts && npm run typecheck`
- [x] Test count: ≥ 15 tests pass (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): store the session as one SecureStore item`
**Status**: Done

---

### T5: Limpeza de sessão residual na primeira abertura

**What**: Criar a rotina que apaga a sessão do SecureStore quando a marca de primeira abertura não existe.
**Where**: `src/services/session/first-run.ts`
**Depends on**: T4
**Reuses**: `eraseStoredSession` de T4
**Requirement**: AUTH-43
**Test file**: `tests/session/first-run.test.ts`
**Also**: novo `tests/setup-async-storage.js` com `jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'))` e `jest.config.js` (modify: incluir esse arquivo em `setupFiles`, depois de `tests/setup-env.js`); todo teste que importa, direta ou indiretamente, o `AsyncStorage` (T18, T30, T31, T32) usa esse mock global e chama `AsyncStorage.clear()` em `beforeEach`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Marca ausente (leitura ok) e sessão guardada: a sessão é apagada e a marca `evofit.first-run.v1` só é gravada depois de a remoção ter sucesso (asserção de ordem)
- [x] Marca presente: nada é apagado nem gravado
- [x] Erro na leitura da marca: a sessão não é apagada e nada é gravado
- [x] Remoção falha (`eraseStoredSession` devolve `false`): a marca não é gravada
- [x] Erro na gravação da marca: nada é propagado e a sessão já apagada continua apagada; a abertura seguinte tenta de novo (segundo run com marca ausente apaga de novo)
- [x] A função nunca lança, em nenhum cenário
- [x] O mock global do AsyncStorage está registrado em `setupFiles` e um teste que importa o módulo sem nenhum `jest.mock` próprio passa; `npm test` continua verde
- [x] Gate check passes: `npx jest tests/session/first-run.test.ts && npm run typecheck`
- [x] Test count: ≥ 6 tests pass (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): clear a residual session on first launch after install`
**Status**: Done

---

### T6: Gerenciador de sessão — estado, restauração e entrada

**What**: Criar `createSessionManager` com o estado Zustand vanilla (`restoring`/`anonymous`/`authenticated`), `generation`, `restore`, `signIn`, `getCurrent`.
**Where**: `src/services/session/session-manager.ts`
**Depends on**: T5
**Reuses**: `zustand/vanilla`; tipos de T1; interface `SessionStorage` (as três funções de T4)
**Requirement**: AUTH-15, AUTH-16, AUTH-17, AUTH-49, AUTH-06, AUTH-23
**Test file**: `tests/session/session-manager.test.ts`; novo `tests/support/memory-session-storage.ts` (`SessionStorage` em memória com falhas programáveis, atraso programável por operação e registro da ordem das operações `save`/`erase`)

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Estado inicial: `status: 'restoring'`, `session: null`, `generation: 0`, `endReason: null`
- [x] `restore` com item válido → `authenticated`, sessão em memória igual à guardada, nenhuma chamada de rede (o manager não conhece HTTP)
- [x] `restore` sem item, com item vazio, mal formado, incompleto ou com leitura que falha → `anonymous`, item apagado (ignorando erro de remoção) e `restore` nunca lança nem fica em `restoring`
- [x] `signIn(user, tokens)` só funciona em `anonymous`; grava no armazenamento **antes** de trocar o estado (asserção de ordem), passa a `authenticated`, sobe `generation` em 1 e zera `endReason`; em outro estado rejeita sem alterar nada
- [x] Se a gravação falha, `signIn` tenta apagar o item, lança `SessionStorageError` e o estado permanece `anonymous` com a mesma `generation` (AUTH-49)
- [x] O estado e o item guardado nunca contêm uma senha (o `signIn` não recebe senha; asserção sobre o JSON guardado)
- [x] `getCurrent` devolve `{generation, session}` quando `authenticated` e `null` nos demais estados
- [x] Toda operação de armazenamento do manager (`save`, `erase`, sobrescrita vazia) passa por **uma única fila de promessas**; cada escrita enfileirada relê o estado ao executar e só grava se a geração e o status ainda correspondem aos capturados na chamada (senão é descartada), e sempre grava a sessão **vigente** em memória, nunca um valor capturado; `signIn` espera a fila esvaziar (inclusive um apagamento pendente) antes do seu `save`
- [x] Gate check passes: `npx jest tests/session/session-manager.test.ts && npm run typecheck`
- [x] Test count: ≥ 12 tests pass (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): add the session manager state machine with restore`
**Status**: Done

---

### T7: Gerenciador de sessão — encerramento

**What**: Adicionar `end(reason, generation?)`, `clearEndReason` e os efeitos injetados (`revoke`, `resetCache`) ao gerenciador.
**Where**: `src/services/session/session-manager.ts` (modify)
**Depends on**: T6
**Reuses**: `eraseStoredSession` (via `SessionStorage`); `memory-session-storage` de T6 (apenas o teste de AUTH-54 usa o `secure-session-store` real sobre `fake-secure-store`)
**Requirement**: AUTH-36, AUTH-37, AUTH-38, AUTH-45, AUTH-46, AUTH-47, AUTH-50, AUTH-54, AUTH-60, AUTH-61, AUTH-21
**Test file**: `tests/session/session-manager.test.ts` (modify)

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `end(reason)` em `authenticated` troca **de forma síncrona** (antes de qualquer `await`) o estado para `anonymous`, `session: null`, sobe `generation` e define `endReason`; chama `effects.resetCache()` na mesma chamada síncrona; só depois apaga o item guardado (asserção: ao retornar de `end`, `getCurrent()` já é `null` e o apagamento ainda não terminou)
- [x] `end('user')` e `end('trainer')` chamam `effects.revoke(refreshToken da sessão encerrada)` uma vez; `end('expired')` não chama `revoke`
- [x] `end` fora de `authenticated` (anônimo, restaurando, segunda chamada seguida) não faz nada: não sobe `generation`, não chama efeitos, não altera `endReason` (AUTH-60)
- [x] `end(reason, generation)` com `generation` diferente da atual (sessão já encerrada ou substituída por outra) não faz nada: não sobe `generation`, não chama `resetCache`, `revoke` nem apagamento e não altera `endReason` nem a sessão B; sem o argumento, encerra a sessão atual. Toda chamada vinda de interceptor ou de `startSession` passa a geração que carimbou ou capturou (AUTH-50, AUTH-60)
- [x] `SessionStorage.erase` que resolve `false` ou rejeita: `end` não lança, a sessão em memória já foi descartada (`getCurrent()` nulo, estado `anonymous`, `endReason` definido) e o manager não tenta de novo (a repetição e a sobrescrita com `''` pertencem a `eraseStoredSession`, T4); um teste compõe o `secure-session-store` real sobre `fake-secure-store` com `deleteItemAsync` sempre falhando, chama `end('expired')` e prova que um manager novo, ao `restore`, fica `anonymous` (AUTH-54)
- [x] Ordenação do armazenamento: `end` seguido imediatamente de `signIn` (com a remoção atrasada ou falhando) termina com o item guardado sendo o da conta nova, e um manager novo faz `restore` como `authenticated` com ela; duas chamadas de `end` e um `signIn` em sequência rápida deixam o armazenamento coerente com o estado final em memória
- [x] `endReason` existe só no estado em memória: um manager novo criado sobre o mesmo armazenamento começa com `endReason: null` (AUTH-47); `clearEndReason()` o zera e `signIn` também
- [x] Falha em `effects.revoke` ou `effects.resetCache` (lançamento) não impede a troca de estado nem o apagamento do item
- [x] Gate check passes: `npx jest tests/session/session-manager.test.ts && npm run typecheck`
- [x] Test count: ≥ 13 new tests, total do arquivo ≥ 25 (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): end sessions synchronously and clear credentials`
**Status**: Done

---

### T8: Gerenciador de sessão — renovação e atualização do usuário

**What**: Adicionar `applyRefreshed` (devolve `'applied' | 'stale' | 'trainer'`) e `updateUser`, ambos protegidos pela geração.
**Where**: `src/services/session/session-manager.ts` (modify)
**Depends on**: T7
**Reuses**: fakes de T6
**Requirement**: AUTH-31, AUTH-32, AUTH-50, AUTH-20, AUTH-26, AUTH-63
**Test file**: `tests/session/session-manager.test.ts` (modify)

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `applyRefreshed(generation, tokens, user?)` com geração atual atualiza a memória (novo par, e o usuário quando vem válido) e grava o item; devolve `'applied'`; `generation` não muda
- [x] Com geração diferente da atual (sessão encerrada ou substituída) devolve `'stale'` e não altera memória nem armazenamento
- [x] Gravação falha: a memória mantém o novo par, o manager tenta apagar o item guardado (para a próxima abertura mostrar o login) e devolve `'applied'` (AUTH-31)
- [x] `updateUser(generation, user)` com geração atual atualiza nome e e-mail em memória e grava o item com os tokens vigentes (inclusive os já rotacionados); falha de gravação é ignorada; com geração antiga não faz nada (AUTH-20, AUTH-50)
- [x] Depois de `end` seguido de novo `signIn`, um `updateUser` com a geração da conta anterior não altera a conta nova (AUTH-50 / caso de borda)
- [x] `applyRefreshed` com geração atual e `user.admin` ou `user.super_admin` verdadeiro (um teste para `admin`, um para `super_admin`, um para ambos): não grava o usuário em memória nem no item; mantém o novo par só em memória até `end`, chama `end('trainer', generation)` de modo que `effects.revoke` recebe o **novo** refresh token (nunca o antigo), o item guardado é apagado e devolve `'trainer'` (AUTH-63)
- [x] Ordenação: com um `save` que resolve tarde, `applyRefreshed` seguido de `end('user')` no meio da gravação deixa, quando a fila esvazia, o item ausente ou vazio e um manager novo faz `restore` como `anonymous`; o mesmo teste com `updateUser`
- [x] Gate check passes: `npx jest tests/session/session-manager.test.ts && npm run typecheck`
- [x] Test count: ≥ 12 new tests, total do arquivo ≥ 37 (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): apply refreshed tokens only to the live session`
**Status**: Done

---

### T9: Interceptor de requisição (Bearer, origem e geração)

**What**: Criar `installAuthInterceptors` com a parte de requisição: anexar o Bearer só para a API, excluir as rotas de login/refresh/logout, carimbar a geração, nunca acrescentar `google_id`, e instalar de forma idempotente.
**Where**: `src/services/api/auth-interceptors.ts`
**Depends on**: T8
**Reuses**: `createSessionManager` de T6–T8 (como `SessionAccess`); `axios.getUri`; `tests/support/fake-adapter.ts` de T3
**Requirement**: AUTH-25, AUTH-52, AUTH-02, AUTH-50
**Test file**: `tests/api/auth-interceptors-request.test.ts`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Requisição relativa (`/diary/x`) com sessão autenticada sai com `Authorization: Bearer <access token da memória>` e `config.sessionGeneration` igual à geração atual; sem sessão, sai sem `Authorization` e sem geração
- [x] `/auth/mobile/login`, `/auth/mobile/refresh` e `/auth/mobile/logout` saem sem `Authorization` mesmo com sessão ativa (inclusive com query string); `/auth/mobile/me` leva o Bearer
- [x] URL absoluta de outra origem (inclusive `http://api.test/api.evil.com/x` e `http://api.test:9999/x`) sai sem `Authorization`, e um `Authorization` pré-definido pelo chamador nessa requisição é removido (AUTH-52)
- [x] URL absoluta da própria API (igual a `baseUrl` ou iniciada por `baseUrl + '/'`) leva o Bearer
- [x] Nenhuma requisição ganha `google_id` em `params` nem na URL (asserção sobre todas as requisições registradas)
- [x] Instalar duas vezes no mesmo cliente não duplica o cabeçalho nem os interceptors (idempotente: a segunda instalação ejeta a primeira)
- [x] Gate check passes: `npx jest tests/api/auth-interceptors-request.test.ts && npm run typecheck`
- [x] Test count: ≥ 9 tests pass (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): attach the bearer token only to API requests`
**Status**: Done

---

### T10: Interceptor de resposta — normalização e 401 que não é de token

**What**: Adicionar o tratamento de erro de resposta: converter todo erro em `AppApiError` e entregar ao chamador, sem renovar, qualquer 401 que não seja o de token inválido.
**Where**: `src/services/api/auth-interceptors.ts` (modify)
**Depends on**: T9
**Reuses**: `toAppApiError`, `isTokenInvalid401` de T2
**Requirement**: AUTH-12, AUTH-51, AUTH-53
**Test file**: `tests/api/auth-interceptors-response.test.ts`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Erro de rede, timeout, 500, 503, 422 e 429 (com `Retry-After`) chegam ao chamador como `AppApiError` com `kind` e `status` corretos; nenhum chega como `AxiosError` (asserção por `instanceof`)
- [x] 401 com `detail` "Senha atual incorreta" (e com `detail` ausente) chega como `AppApiError` `http` com `status` 401; **não** faz chamada de renovação, **não** repete a requisição e **não** encerra a sessão (contagem de chamadas no adaptador e estado do manager)
- [x] Nenhuma propriedade do erro entregue contém o corpo da requisição, o cabeçalho `Authorization` nem o `detail` do servidor (AUTH-51, AUTH-12)
- [x] Um 401 "Token inválido ou expirado" nas rotas `login`, `refresh` e `logout` (sem geração carimbada) chega como `AppApiError` `http` 401, sem chamada de renovação e sem `end`
- [x] O 401 de token inválido de requisição com Bearer ainda não tem renovação nesta task: o teste dele fica em T11
- [x] Gate check passes: `npx jest tests/api && npm run typecheck`
- [x] Test count: ≥ 9 tests pass; testes de T3 e T9 continuam passando (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): normalize HTTP errors and pass business 401s through`
**Status**: Done

---

### T11: Interceptor — renovação reativa de voo único e repetição

**What**: Tratar o 401 de token inválido: renovar uma vez (compartilhada entre requisições simultâneas) e repetir cada requisição uma única vez.
**Where**: `src/services/api/auth-interceptors.ts` (modify)
**Depends on**: T10
**Reuses**: `refreshTokens` de T3 (injetado como `refresh`), `sessionManager.applyRefreshed`/`end`
**Requirement**: AUTH-26, AUTH-27, AUTH-28, AUTH-31, AUTH-50, AUTH-63
**Test file**: `tests/api/auth-interceptors-refresh.test.ts`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Um 401 de token inválido numa requisição com Bearer dispara exatamente uma chamada a `/auth/mobile/refresh` com o refresh token da memória, grava o novo par e repete a requisição original **uma vez**, com o novo access token, devolvendo o resultado da repetição
- [x] Duas e cinco requisições simultâneas que recebem o 401 durante a mesma renovação produzem **uma** chamada de renovação (asserção sobre o adaptador) e cada uma é repetida exatamente uma vez com o novo token
- [x] A repetição que recebe de novo o 401 de token inválido chama `end('expired', <geração da requisição>)`, rejeita com `session_expired` e **não** faz segunda renovação; o total é **exatamente 3 chamadas** ao adaptador (original, renovação, repetição)
- [x] Se a sessão A foi encerrada e a B iniciada antes de a repetição receber o 401, a repetição rejeita com `session_expired` e **não** encerra B (tokens e usuário de B intactos, `revoke` não chamado, `endReason` de B inalterado)
- [x] 401 de token inválido com sessão sem refresh token (sessão construída sem ele) chama `end('expired')`, rejeita com `session_expired` e não chama a renovação
- [x] O corpo e o método da requisição repetida são idênticos aos da original (POST com corpo JSON)
- [x] Depois de uma renovação concluída, um novo 401 numa requisição posterior dispara uma nova renovação (o voo único não fica preso)
- [x] O `user` do corpo da renovação, quando válido, chega a `applyRefreshed` como terceiro argumento; com `user` malformado ou ausente chega `undefined` e a requisição original é repetida normalmente (AUTH-26)
- [x] Com o gerenciador real e o SecureStore falso com falha de gravação, a requisição original ainda é repetida uma vez com o novo access token e resolve (AUTH-31 no nível do interceptor)
- [x] Renovação 200 cujo `user` tem `admin` ou `super_admin` verdadeiro: `applyRefreshed` devolve `'trainer'`, a sessão termina com o motivo `trainer`, a requisição original **não** é repetida e rejeita com `session_expired` (AUTH-63)
- [x] Gate check passes: `npx jest tests/api && npm run typecheck`
- [x] Test count: ≥ 11 new tests; os de T9 e T10 continuam passando (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): refresh the session once on token 401 and retry requests`
**Status**: Done

---

### T12: Interceptor — resultados da renovação e respostas de sessão velha

**What**: Tratar os desfechos da renovação (401, falha de rede/5xx/corpo inválido, sessão encerrada durante o voo) e descartar respostas de geração antiga.
**Where**: `src/services/api/auth-interceptors.ts` (modify)
**Depends on**: T11
**Reuses**: `end`, `applyRefreshed` (`'stale'`) de T7/T8; `revoke` injetado
**Requirement**: AUTH-29, AUTH-30, AUTH-32, AUTH-58, AUTH-50
**Test file**: `tests/api/auth-interceptors-refresh-outcomes.test.ts`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Renovação 401 com a geração ainda atual (inclui sessão com mais de 90 dias): `end('expired', geração)` uma vez, todas as requisições que esperavam rejeitam com `session_expired`, nenhuma é repetida
- [x] Renovação com erro de rede, timeout, 500, 503, 429, 404 e 200 sem `access_token` ou sem `refresh_token`: sessão e tokens intactos (estado e item guardado inalterados), as esperas rejeitam com `network` (nunca `session_expired`), e o próximo 401 de token inválido tenta renovar de novo
- [x] Sessão encerrada (`end('user')`) enquanto a renovação está em andamento e a renovação responde **200**: o resultado não é gravado (`applyRefreshed` devolve `'stale'`), nenhuma requisição é repetida, as esperas rejeitam com `session_expired`; como a resposta traz `refresh_token`, `revoke` é chamado com ele exatamente uma vez (AUTH-58); com a resposta **sem** `refresh_token` (200 inválido), `revoke` não é chamado
- [x] Mesmo caso com falha em `revoke` (rejeição): não vira erro não tratado
- [x] Requisição enviada na sessão A que recebe o 401 de token inválido depois de a sessão B ter iniciado: rejeita com `session_expired`, **sem** renovar, **sem** repetir e **sem** encerrar a sessão B (AUTH-50)
- [x] Matriz de sessão velha: sessão A encerrada e B iniciada (e também A encerrada sem B) durante o voo, com a renovação de A respondendo 200, 401, erro de rede e 5xx: B (ou o estado anônimo) fica intacto em todos os casos, `end` **não** chama `resetCache`, `revoke` nem apagamento por causa de A (exceto o `revoke` de AUTH-58 no 200), e as esperas rejeitam com `session_expired`
- [x] Uma requisição de B que recebe o 401 de token inválido enquanto o voo de A está pendente faz a **sua própria** chamada de renovação com o refresh token de B (2 chamadas a `/auth/mobile/refresh` no adaptador), não se junta à promessa de A, e a conclusão de A não sobrescreve nem limpa o voo de B
- [x] Renovação 401 com geração ainda atual continua chamando `end('expired', geração)` uma vez
- [x] Gate check passes: `npx jest tests/api && npm run typecheck`
- [x] Test count: ≥ 14 new tests; os anteriores continuam passando (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): handle refresh outcomes and discard stale-session responses`
**Status**: Done

---

### T13: QueryClient único e reset de cache

**What**: Criar o `QueryClient` de módulo e `resetQueryCache`.
**Where**: `src/services/query/query-client.ts`
**Depends on**: T12
**Reuses**: `@tanstack/react-query` (hoje criado em `src/app/_layout.tsx` via `useState`)
**Requirement**: AUTH-36
**Test file**: `tests/session/query-client.test.ts`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `queryClient` é uma instância única exportada
- [x] `resetQueryCache()` cancela as queries em andamento (o `signal` de uma query em voo é abortado) e limpa o cache de queries e o de mutações (`getQueryCache().getAll()` e `getMutationCache().getAll()` vazios)
- [x] Gate check passes: `npx jest tests/session/query-client.test.ts && npm run typecheck`
- [x] Test count: ≥ 3 tests pass (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): expose a module-level QueryClient with a cache reset`
**Status**: Done

---

### T14: Raiz de composição da sessão

**What**: Instanciar o `sessionManager` real (SecureStore, efeitos reais), instalar os interceptors em `apiClient` e expor `useSession`.
**Where**: `src/features/auth/session.ts`
**Depends on**: T13
**Reuses**: `createSessionManager`, `installAuthInterceptors`, `refreshTokens`/`logout` de T3, `resetQueryCache` de T13, `useStore` de `zustand`
**Requirement**: AUTH-36, AUTH-37, AUTH-14, AUTH-58, AUTH-25
**Test file**: `tests/auth/session.test.ts`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Depois de importar o módulo e entrar com uma sessão, uma chamada de `apiClient` (adaptador falso) sai com `Authorization: Bearer` (integração real, sem mock do interceptor)
- [x] `revokeRefreshToken(token)` envia `POST /auth/mobile/logout` com timeout de 5 s sem `Authorization`, não é esperado por quem chama e nunca produz rejeição não tratada quando o servidor falha ou está sem rede
- [x] `sessionManager.end('user')` chama o `logout` do servidor com o refresh token e limpa o cache do `queryClient` (uma query previamente carregada some); `end('expired')` limpa o cache e não chama o `logout`
- [x] `useSession(selector)` reflete as mudanças de estado (teste com `renderHook`)
- [x] Gate check passes: `npx jest tests/auth/session.test.ts && npm run typecheck`
- [x] Test count: ≥ 6 tests pass (no silent deletions)

**Tests**: integration
**Gate**: full
**Commit**: `feat(auth): compose the session manager, interceptors and cache reset`
**Status**: Done

---

### T15: Schema do formulário de login

**What**: Criar o schema do formulário (e-mail aparado e válido, senha não vazia).
**Where**: `src/features/auth/login-schema.ts`
**Depends on**: T14
**Reuses**: Zod
**Requirement**: AUTH-03, AUTH-04
**Test file**: `tests/auth/login-schema.test.ts`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `"  a@b.com  "` é aceito e sai como `"a@b.com"`; a senha sai exatamente como digitada, inclusive com espaços nas pontas
- [x] E-mail vazio, só espaços, sem `@`, sem domínio são rejeitados com o campo `email`; senha vazia é rejeitada com o campo `password`; senha só com espaços é aceita (só vazio é inválido)
- [x] Gate check passes: `npx jest tests/auth/login-schema.test.ts && npm run typecheck`
- [x] Test count: ≥ 6 tests pass (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): add the login form schema`
**Status**: Done

---

### T16: Textos fixos do login

**What**: Centralizar todos os textos do fluxo, a formatação `m:ss` e declarar o tipo `LoginFailureReason`.
**Where**: `src/features/auth/messages.ts`
**Depends on**: T15
**Reuses**: nada (módulo novo; T16 é dono do tipo `LoginFailureReason`)
**Requirement**: AUTH-07, AUTH-08, AUTH-09, AUTH-10, AUTH-11, AUTH-12, AUTH-13, AUTH-38, AUTH-44, AUTH-45, AUTH-48
**Test file**: `tests/auth/messages.test.ts`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Cada texto é exatamente o da spec: credenciais "E-mail ou senha incorretos."; e-mail "Informe um e-mail válido."; senha "Informe a senha."; indisponível "Login indisponível no momento. Tente novamente mais tarde."; rede "Sem conexão com o servidor. Verifique sua internet e tente novamente."; genérico "Não foi possível entrar. Tente novamente."; treinador "Esta conta é de treinador. Use a versão web do EvoFit."; sessão expirada "Sua sessão expirou. Entre novamente."; ajuda "Esqueceu a senha? Peça ao seu treinador para gerar uma nova."
- [x] `formatRateLimit(seconds)` devolve "Muitas tentativas. Tente novamente em m:ss." (`61` → `1:01`, `60` → `1:00`, `59` → `0:59`, `5` → `0:05`, `0` → `0:00`, `880` → `14:40`, `3600` → `60:00`)
- [x] `messages.ts` exporta `type LoginFailureReason = 'invalid_credentials' | 'invalid_email' | 'rate_limited' | 'unavailable' | 'network' | 'trainer' | 'generic'` e `messageForOutcome` recebe `{reason: LoginFailureReason}` (sem importar de `login-flow.ts`)
- [x] `messageForOutcome` mapeia cada `LoginFailureReason` ao texto correto e nenhuma função recebe nem devolve `detail` do servidor ou mensagem de exceção (AUTH-12: as funções aceitam só códigos)
- [x] Gate check passes: `npx jest tests/auth/messages.test.ts && npm run typecheck`
- [x] Test count: ≥ 10 tests pass (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): centralize fixed Portuguese login messages`
**Status**: Done

---

### T17: Caso de uso do login

**What**: Criar `performLogin`: chama o endpoint, recusa treinador, grava a sessão e mapeia cada resultado para um `LoginOutcome`.
**Where**: `src/features/auth/login-flow.ts`
**Depends on**: T16
**Reuses**: `login` de T3, `sessionManager` e `revokeRefreshToken` de T14, `AppApiError` de T2, `LoginFailureReason` de T16
**Requirement**: AUTH-02, AUTH-06, AUTH-07, AUTH-09, AUTH-10, AUTH-11, AUTH-13, AUTH-14, AUTH-48, AUTH-49, AUTH-12
**Test file**: `tests/auth/login-flow.test.ts`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] 200 de aluno: `login` chamado com e-mail aparado e senha intacta, `signIn` executado, resultado `{ok: true}`; o estado do manager é `authenticated` e a senha não aparece em estado, item guardado, cache de queries nem argumentos de `signIn`
- [x] 401 → `invalid_credentials`; 422 → `invalid_email`; 429 → `rate_limited` com `retryAfter` (60 quando o cabeçalho falta ou é inválido); 503 → `unavailable`; rede/timeout → `network`; 500, 404, 403 e corpo 200 fora do contrato → `generic`; em todos o manager continua `anonymous` e nada foi gravado (SecureStore falso vazio)
- [x] 200 com `admin` verdadeiro, com `super_admin` verdadeiro e com ambos → `trainer`: nada gravado, `revoke` chamado uma vez com o refresh token recebido, e o resultado é devolvido sem esperar o `revoke` terminar (um `revoke` pendente não atrasa o retorno); falha do `revoke` é ignorada
- [x] 200 de aluno com gravação da sessão falhando → `generic`, item apagado, `revoke` chamado com o refresh token recebido, manager `anonymous` (AUTH-49)
- [x] Nenhuma saída contém o `detail` do servidor (AUTH-12)
- [x] `LoginOutcome` é `{ok: true} | {ok: false; reason: LoginFailureReason; retryAfter?: number}` com `LoginFailureReason` importado de `messages.ts` (não redeclarado)
- [x] `performLogin` **nunca rejeita**: `login` ou `signIn` rejeitando com `new Error('segredo')` ou outro erro que não seja `AppApiError`/`SessionStorageError` resolvem `{ok: false, reason: 'generic'}` sem expor a mensagem da exceção (a saída não contém 'segredo'); se o 200 já tinha sido recebido e a sessão não foi estabelecida, `revoke` é chamado com o refresh token recebido
- [x] Gate check passes: `npx jest tests/auth/login-flow.test.ts && npm run typecheck`
- [x] Test count: ≥ 17 tests pass (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): add the login use case with trainer rejection`
**Status**: Done

---

### T18: Inicialização da sessão (`startSession`)

**What**: Criar `startSession` memoizada: limpeza da primeira abertura, restauração e atualização do perfil em segundo plano.
**Where**: `src/features/auth/bootstrap.ts`
**Depends on**: T17
**Reuses**: `eraseResidualSessionOnFirstRun` de T5, `sessionManager.restore/updateUser/end` de T14, `getMe` de T3
**Requirement**: AUTH-20, AUTH-21, AUTH-22, AUTH-43, AUTH-16, AUTH-17, AUTH-50
**Test file**: `tests/auth/bootstrap.test.ts`
**Also**: novo `tests/support/reset-app.ts` com `resetAppForTest()` (usado por T30 e T32): zera o `sessionManager` (volta a `restoring`, geração 0), a memoização de `startSession`, o `queryClient` e o estado do `useSession`, mantendo o mesmo SecureStore e AsyncStorage falsos; **nunca** usar `jest.isolateModules` para reiniciar o app com UI (cria uma segunda cópia do React e quebra os hooks); quando for preciso reiniciar módulos, usar `jest.resetModules()` e fazer `require` de `@testing-library/react-native`, `expo-router/testing-library` e do código do app depois do reset, em um único registro de módulos

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] A limpeza da primeira abertura roda **antes** de `restore` (asserção de ordem) e a falha dela não impede a restauração
- [x] Sessão restaurada: `/auth/mobile/me` é chamado em segundo plano exatamente uma vez por abertura, mesmo se `startSession` for chamada duas vezes (memoização); `restore` não faz nenhuma chamada de rede e o estado já é `authenticated` antes de o `/me` responder
- [x] `/me` 200 válido → nome e e-mail atualizados em memória e no item guardado; `/me` 200 com `admin` ou `super_admin` → `end('trainer')` (item apagado, `logout` do servidor chamado); `/me` com 5xx, 503, rede, timeout, 404 ou corpo inválido → sessão intacta e nenhuma exceção
- [x] `/me` 401 de token inválido segue o fluxo de renovação do interceptor (renovação ok → repetição → atualiza o usuário; renovação 401 → login com aviso de expirada)
- [x] `/me` 200 de aluno que chega depois de `end` e `signIn` de outra conta não altera nome nem e-mail da conta nova; `/me` 200 com `admin: true` (ou `super_admin`) da conta anterior não encerra a conta nova: ela continua `authenticated`, o item guardado é o dela, `revoke` não é chamado e `endReason` fica `null`; `startSession` passa a geração capturada a `updateUser` e a `end('trainer', geração)` (AUTH-50)
- [x] `resetAppForTest()` existe e, depois dele, `startSession` roda de novo e chama o `/me` outra vez
- [x] Sem sessão guardada, `/me` não é chamado
- [x] Gate check passes: `npx jest tests/auth/bootstrap.test.ts && npm run typecheck`
- [x] Test count: ≥ 11 tests pass (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): restore the session on launch and refresh the profile once`
**Status**: Done

---

### T19: Contagem regressiva do limite de tentativas

**What**: Criar `useCountdown(endsAt)` que devolve os segundos restantes a partir do instante final.
**Where**: `src/features/auth/use-countdown.ts`
**Depends on**: T18
**Reuses**: `AppState` do React Native; fake timers do Jest (sob jest-expo `AppState.addEventListener` é um mock: o hook só reage a eventos `change` capturados de `.mock.calls`, nunca lê o estado inicial; `renderHook`, `act` e `unmount` do RNTL 14 são assíncronos e exigem `await`)
**Requirement**: AUTH-08, AUTH-62, AUTH-59
**Test file**: `tests/auth/use-countdown.test.tsx`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Com `endsAt = agora + 90 s`, devolve 90 e decresce a cada segundo até 0, calculando sempre `ceil((endsAt - Date.now()) / 1000)` (relógio falso fixado)
- [x] Se os ticks atrasam (avançar o relógio 30 s de uma vez com um único tick), o valor reflete o relógio, não a contagem de ticks
- [x] Ao voltar o `AppState` para `active`, recalcula na hora (relógio avançado 45 s com o app em segundo plano mostra o valor correto)
- [x] Ao chegar a 0, devolve 0 e chama `clearInterval` com o id devolvido por `setInterval` (verificado com `jest.spyOn(global, 'setInterval')` e `jest.spyOn(global, 'clearInterval')`; **não** usar `jest.getTimerCount()`, porque o RNTL 14 e o React criam timers próprios); `endsAt` nulo devolve 0 sem chamar `setInterval`
- [x] Desmontar o hook chama `clearInterval` com o id do `setInterval` e `remove()` na subscription devolvida por `AppState.addEventListener` (spy em ambos)
- [x] Gate check passes: `npx jest tests/auth/use-countdown.test.tsx && npm run typecheck`
- [x] Test count: ≥ 6 tests pass (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): add a clock-based countdown hook for the login lockout`
**Status**: Done

---

### T20: Hook do formulário de login

**What**: Criar `useLogin`: estado do formulário, validação, envio com trava dupla, erros por campo, contagem de bloqueio e avisos.
**Where**: `src/features/auth/use-login.ts`
**Depends on**: T19
**Reuses**: `performLogin` de T17, `loginFormSchema` de T15, `messages` de T16, `useCountdown` de T19, `sessionManager.clearEndReason`
**Requirement**: AUTH-03, AUTH-04, AUTH-05, AUTH-06, AUTH-07, AUTH-08, AUTH-09, AUTH-10, AUTH-11, AUTH-13, AUTH-46, AUTH-48, AUTH-59, AUTH-62
**Test file**: `tests/auth/use-login.test.tsx`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Envio com e-mail inválido ou vazio define o erro "Informe um e-mail válido." e **não** chama `performLogin`; senha vazia define "Informe a senha."; os dois erros aparecem juntos quando ambos falham; editar um campo remove só o erro dele
- [x] Envio válido chama `performLogin(email aparado, senha)` uma vez; durante a chamada `busy` é verdadeiro e um segundo `submit()` no mesmo instante (inclusive no mesmo tick, antes de nova renderização) **não** inicia outra requisição (trava por ref, AUTH-05)
- [x] Sucesso: campo de senha esvaziado e `busy` falso; a senha digitada nunca é guardada fora do estado local do hook (asserção: `queryClient` sem mutações e `sessionManager.store.getState()` sem a senha)
- [x] `invalid_credentials`: mensagem de AUTH-07, e-mail mantido, senha limpa; `unavailable`, `network` e `generic`: mensagem fixa correspondente, e-mail **e** senha mantidos; `invalid_email` (422): erro no campo e-mail, senha mantida; `trainer`: mensagem de treinador, e-mail mantido, senha esvaziada
- [x] `rate_limited` com relógio fixado: `retryAfter` 90 mostra exatamente "Muitas tentativas. Tente novamente em 1:30.", após 1 s mostra "1:29"; sem cabeçalho (`retryAfter` 60) mostra "1:00"; `submit` desabilitado e ignorado para qualquer e-mail digitado enquanto a contagem está ativa; ao chegar a 0:00 a mensagem some e o envio é liberado (AUTH-59, AUTH-62)
- [x] Um envio válido remove o aviso de sessão encerrada (`clearEndReason`) (AUTH-46)
- [x] `submit()` libera a trava por ref e `busy` num `finally`: se `performLogin` rejeitar (mock rejeitado), `busy` volta a falso, a trava é liberada, a mensagem genérica fixa aparece, e-mail e senha são mantidos e um novo `submit()` chama `performLogin` de novo; a trava também é liberada depois de cada resultado que não é sucesso
- [x] Gate check passes: `npx jest tests/auth/use-login.test.tsx && npm run typecheck`
- [x] Test count: ≥ 15 tests pass (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): add the login form hook with submit and lockout guards`
**Status**: Done

---

### T21: Componente Button

**What**: Criar o botão de UI com estados de carregamento e desabilitado.
**Where**: `src/components/ui/button.tsx`
**Depends on**: T20
**Reuses**: `useTheme` (`src/theme/use-theme.ts`) e tokens
**Requirement**: AUTH-05 (suporte ao estado de carregamento)
**Test file**: `tests/ui/button.test.tsx`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Renderiza o rótulo, dispara `onPress` ao toque e tem `accessibilityRole="button"`
- [x] `loading` mostra indicador, desabilita o toque (`onPress` não é chamado) e expõe `accessibilityState.busy` e `disabled`; `disabled` desabilita sem indicador
- [x] Cores e raios vêm dos tokens (nenhuma cor literal no arquivo: teste varre o texto do arquivo por `#[0-9a-fA-F]{3,8}` e `rgb(`)
- [x] Gate check passes: `npx jest tests/ui/button.test.tsx && npm run typecheck`
- [x] Test count: ≥ 5 tests pass (no silent deletions)

**Tests**: component
**Gate**: quick
**Commit**: `feat(ui): add the Button component`
**Status**: Done

---

### T22: Componente TextField

**What**: Criar o campo de texto de UI com rótulo, mensagem de erro e repasse de propriedades do `TextInput`.
**Where**: `src/components/ui/text-field.tsx`
**Depends on**: T21
**Reuses**: `useTheme` e tokens
**Requirement**: AUTH-03, AUTH-04, AUTH-40 (suporte)
**Test file**: `tests/ui/text-field.test.tsx`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Renderiza o rótulo (associado por `accessibilityLabel`), o valor e repassa `keyboardType`, `autoCapitalize`, `autoCorrect`, `autoComplete`, `textContentType`, `secureTextEntry`, `editable`, `returnKeyType`, `onSubmitEditing`, `onChangeText` e `ref` ao `TextInput`
- [x] Com `error`, mostra o texto abaixo do campo com `accessibilityRole="alert"`; sem `error`, não renderiza o texto
- [x] Aceita um elemento à direita (para o ícone de visibilidade da senha) com seu próprio `accessibilityLabel`
- [x] Nenhuma cor literal no arquivo (mesma varredura de T21)
- [x] Gate check passes: `npx jest tests/ui/text-field.test.tsx && npm run typecheck`
- [x] Test count: ≥ 5 tests pass (no silent deletions)

**Tests**: component
**Gate**: quick
**Commit**: `feat(ui): add the TextField component`
**Status**: Done

---

### T23: Formulário de login

**What**: Criar o componente de formulário de login (logo, campos, botão, ajuda, aviso de sessão encerrada, teclado, visibilidade da senha).
**Where**: `src/features/auth/components/login-form.tsx`
**Depends on**: T22
**Reuses**: `useLogin` de T20, `Button` de T21, `TextField` de T22, `messages` de T16, `useSession`/`endReason` de T14, `assets/images/logo.png`, `lucide-react-native`
**Requirement**: AUTH-01, AUTH-03, AUTH-04, AUTH-05, AUTH-38, AUTH-40, AUTH-41, AUTH-42, AUTH-44, AUTH-45, AUTH-46, AUTH-56, AUTH-57, AUTH-59
**Test file**: `tests/auth/login-form.test.tsx`
**Also**: `jest.config.js` (modify: `moduleNameMapper` ganha `'^lucide-react-native$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js'`, porque o campo `react-native` do pacote aponta para um `.mjs` que o Jest não carrega; a entrada `@/` é mantida; T28, T30 e T32 dependem deste mapper e não mocam o lucide por teste)

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `import { Eye, EyeOff } from 'lucide-react-native'` renderiza sob jest-expo com o mapper de `jest.config.js`, sem mock do lucide em nenhum teste, e `npm test` continua verde
- [x] Renderiza o logo, os campos "E-mail" e "Senha", o botão "Entrar" e o texto de AUTH-44 como `Text` simples: nenhum ancestral host de `getByText(<texto de AUTH-44>)` tem `onClick` nem `onStartShouldSetResponder`, e `queryAllByRole('button')`/`queryAllByRole('link')` não incluem o texto (o RNTL 14 só enxerga nós host: `onPress` nunca aparece neles)
- [x] E-mail: `keyboardType="email-address"`, `autoCapitalize="none"`, `autoCorrect={false}`, `autoComplete="email"`, `textContentType="emailAddress"`; senha: `secureTextEntry`, `autoCorrect={false}`, `autoComplete="current-password"`, `textContentType="password"`
- [x] O ícone de visibilidade alterna `secureTextEntry` e o rótulo de acessibilidade entre "Mostrar senha" e "Ocultar senha"; um evento de `AppState` para `background` ou `inactive` volta a senha ao modo oculto
- [x] "Próximo" no campo de e-mail move o foco para a senha; "Enviar" no campo de senha submete o formulário (mesma regra do botão, sem segundo envio durante o carregamento nem durante a contagem)
- [x] Durante o login, o botão mostra carregamento e fica desabilitado e os campos ficam `editable={false}`
- [x] Erros de campo e mensagens de resultado aparecem abaixo dos campos; com `endReason` `expired` mostra "Sua sessão expirou. Entre novamente."; com `trainer` mostra a mensagem de treinador; com `user` ou `null` não mostra aviso; um envio válido remove o aviso
- [x] O conteúdo fica dentro de `KeyboardAvoidingView` com `behavior="padding"` (verificado com um spy/mock do componente que registre as props, ou subindo a árvore até `type === KeyboardAvoidingView`, pois `behavior` não aparece no nó host) e `ScrollView` com `keyboardShouldPersistTaps="handled"` (legível no nó host); o comportamento no aparelho é verificação manual (seção "Manual Verification")
- [x] Nenhuma cor literal no arquivo
- [x] Gate check passes: `npx jest tests/auth/login-form.test.tsx && npm run typecheck`
- [x] Test count: ≥ 15 tests pass (no silent deletions)

**Tests**: component
**Gate**: quick
**Commit**: `feat(auth): add the login form component`
**Status**: Done

---

### T24: Saudação da tela inicial

**What**: Criar a função pura que calcula a saudação a partir do `name`.
**Where**: `src/features/auth/greeting.ts`
**Depends on**: T23
**Reuses**: nada
**Requirement**: AUTH-39
**Test file**: `tests/auth/greeting.test.ts`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `"Maria da Silva"` → "Olá, Maria!"; `"  João  Pedro "` → "Olá, João!"; `"Ana"` → "Olá, Ana!"
- [x] `null`, `""` e `"   "` → "Olá!"; nome com tabulação ou quebra de linha como separador usa o primeiro trecho separado por espaço em branco
- [x] Gate check passes: `npx jest tests/auth/greeting.test.ts && npm run typecheck`
- [x] Test count: ≥ 5 tests pass (no silent deletions)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): add the home greeting helper`
**Status**: Done

---

### T25: Tela inicial provisória

**What**: Criar o componente da tela inicial com saudação, botão "Sair" e a confirmação.
**Where**: `src/features/auth/components/home-placeholder.tsx`
**Depends on**: T24
**Reuses**: `greeting` de T24, `Button` de T21, `useSession` e `sessionManager.end` de T14, `Alert` do React Native
**Requirement**: AUTH-33, AUTH-34, AUTH-35, AUTH-39
**Test file**: `tests/auth/home-placeholder.test.tsx`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Mostra a saudação do usuário da sessão em uma linha com `numberOfLines={1}` e reticências, e o botão "Sair"; sem sessão mostra "Olá!"
- [x] Tocar em "Sair" chama `Alert.alert('Sair da conta?', ...)` com os botões "Cancelar" (estilo `cancel`) e "Sair" (estilo `destructive`) e `cancelable: true`; **não** encerra a sessão ainda
- [x] Acionar "Sair" da confirmação chama `end('user')` uma vez; acionar "Cancelar" e o `onDismiss` (Android: voltar/tocar fora) mantêm a sessão e não chamam `end`
- [x] Nenhuma cor literal no arquivo
- [x] Gate check passes: `npx jest tests/auth/home-placeholder.test.tsx && npm run typecheck`
- [x] Test count: ≥ 6 tests pass (no silent deletions)

**Tests**: component
**Gate**: quick
**Commit**: `feat(auth): add the provisional home screen with logout confirmation`
**Status**: Done

---

### T26: Rota inicial autenticada e remoção da tela de conectividade

**What**: Criar a rota `(tabs)/index` que renderiza a tela inicial e apagar `src/app/index.tsx`.
**Where**: `src/app/(tabs)/index.tsx`
**Depends on**: T25
**Reuses**: `HomePlaceholder` de T25
**Requirement**: AUTH-55, AUTH-39
**Test file**: `tests/routes/home-route.test.tsx`; novo `tests/support/render-routes.tsx` (helper que chama `renderRouter({appDir: <caminho absoluto de src/app>, overrides: {_layout: Slot}}, {initialUrl})`, semeando a sessão no gerenciador quando o teste pede; T27 a T29 o reutilizam, e nenhum teste de T26 a T29 monta o `_layout.tsx` raiz real)

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] O arquivo antigo `src/app/index.tsx` não existe mais (teste de sistema de arquivos) e `getHealth` e seu teste continuam presentes e passando
- [x] `renderRouter` (helper acima, layout raiz neutro) com a rota real em `/` mostra a tela inicial (saudação e "Sair") e o caminho é `/`
- [x] Não existem duas rotas resolvendo para `/` em `src/app` (o teste lista os arquivos de rota e falha se houver colisão)
- [x] Gate check passes: `npm run typecheck && npm run lint && npm test`
- [x] Test count: ≥ 3 new tests pass; suíte inteira verde (no silent deletions)

**Tests**: integration
**Gate**: full
**Commit**: `feat(auth): add the authenticated home route, drop connectivity screen`
**Status**: Done

---

### T27: Layout das abas

**What**: Criar o layout `(tabs)` com a aba "Início".
**Where**: `src/app/(tabs)/_layout.tsx`
**Depends on**: T26
**Reuses**: `Tabs` do `expo-router`, `useTheme`
**Requirement**: AUTH-18 (suporte: grupo protegido), AUTH-55
**Test file**: `tests/routes/tabs-layout.test.tsx`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Pelo helper de T26 (layout raiz neutro), o layout real de `(tabs)` e a rota `index` mostram a aba "Início" e a tela inicial em `/`
- [x] Cabeçalho oculto e cores da barra vindas dos tokens (varredura de cor literal no arquivo)
- [x] Gate check passes: `npm run typecheck && npm run lint && npm test`
- [x] Test count: ≥ 2 new tests pass (no silent deletions)

**Tests**: integration
**Gate**: full
**Commit**: `feat(auth): add the tabs layout with the home tab`
**Status**: Done

---

### T28: Rota de login

**What**: Criar a rota `(auth)/login` que renderiza o formulário.
**Where**: `src/app/(auth)/login.tsx`
**Depends on**: T27
**Reuses**: `LoginForm` de T23
**Requirement**: AUTH-01
**Test file**: `tests/routes/login-route.test.tsx`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Pelo helper de T26 (layout raiz neutro), a rota real em `/login` mostra o formulário (campos, botão, texto de ajuda) e o caminho é `/login`
- [x] Gate check passes: `npm run typecheck && npm run lint && npm test`
- [x] Test count: ≥ 1 new test passes (no silent deletions)

**Tests**: integration
**Gate**: full
**Commit**: `feat(auth): add the login route`
**Status**: Done

---

### T29: Layout do grupo de autenticação

**What**: Criar o layout `(auth)` (pilha sem cabeçalho).
**Where**: `src/app/(auth)/_layout.tsx`
**Depends on**: T28
**Reuses**: `Stack` do `expo-router`
**Requirement**: AUTH-18 (suporte: grupo `(auth)`)
**Test file**: `tests/routes/auth-layout.test.tsx`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Pelo helper de T26 (layout raiz neutro), o layout real de `(auth)` e a rota `login` mostram o formulário sem cabeçalho de navegação
- [x] Gate check passes: `npm run typecheck && npm run lint && npm test`
- [x] Test count: ≥ 1 new test passes (no silent deletions)

**Tests**: integration
**Gate**: full
**Commit**: `feat(auth): add the auth group layout`
**Status**: Done

---

### T30: Layout raiz com splash e rotas protegidas

**What**: Reescrever `src/app/_layout.tsx` com splash enquanto a sessão é restaurada, `QueryClientProvider` do cliente único, `Stack.Protected` por estado da sessão e `startSession`.
**Where**: `src/app/_layout.tsx` (modify)
**Depends on**: T29
**Reuses**: `Stack.Protected` (`guard`, `redirectTo`) do `expo-router`, `expo-splash-screen`, `queryClient` de T13, `useSession` de T14, `startSession` e `resetAppForTest` de T18; layouts e rotas de T26–T29; mocks globais de AsyncStorage (T5) e mapper do lucide (T23). T30 é a única task de rotas que monta o `src/app/_layout.tsx` real e **não** altera os testes de T26 a T29; qualquer teste que precise de `startSession` novo usa `resetAppForTest()` (ou `jest.resetModules()` com `require` posterior de RNTL, `expo-router/testing-library` e do app, em um único registro; nunca `jest.isolateModules`)
**Requirement**: AUTH-15, AUTH-18, AUTH-19, AUTH-06, AUTH-36, AUTH-20
**Test file**: `tests/routes/root-layout.test.tsx`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Com `renderRouter` usando os arquivos reais de `src/app`: enquanto `restore` está pendente nenhuma rota é renderizada (nem login) e `SplashScreen.preventAutoHideAsync` foi chamada; ao terminar, `SplashScreen.hide` é chamada uma vez
- [x] Sem sessão guardada, a rota inicial `/` mostra o login; com sessão guardada, mostra a tela inicial sem nenhuma requisição de rede para restaurar
- [x] Sem sessão: o deep link para `/`, para `/(tabs)` e para um caminho inexistente (`/qualquer-coisa`) terminam no formulário de login (AUTH-18; o caminho inexistente cai no `redirectTo` da guarda, e o teste registra o comportamento observado); com sessão: o deep link para `/login`, e também `router.push('/login')` e `router.replace('/login')` em execução, terminam na tela inicial (AUTH-19)
- [x] **Verificação do risco do design:** entrar pelo formulário (resposta 200 falsa de aluno) leva à tela inicial e `router.canGoBack()` é falso e o `pathname` é `/`; sair (Sair → confirmar) leva ao login com `canGoBack()` falso; o teste documenta o comportamento observado de `guard` false→true (o botão voltar de hardware do Android entra na verificação manual)
- [x] Se a navegação por `Stack.Protected` não se comportar assim, o plano B do design (`<Redirect>` dentro de cada grupo) é implementado nesta task e o teste passa com ele
- [x] `npm run typecheck` aceita `redirectTo="/login"` e `"/"` (se os tipos de rota precisarem ser regenerados, o comando descoberto é anotado em `CLAUDE.md` na T33)
- [x] `startSession` é chamada uma vez por montagem (StrictMode não duplica o `/me`)
- [x] O teste faz mock de `expo-splash-screen` e usa os mocks globais de SecureStore falso e AsyncStorage antes de importar o layout real; `npx jest tests/routes` continua verde com os testes de T26 a T29 inalterados
- [x] Gate check passes: `npm run typecheck && npm run lint && npm test`
- [x] Test count: ≥ 10 new tests pass; suíte inteira verde (no silent deletions)

**Tests**: integration
**Gate**: full
**Commit**: `feat(auth): guard routes by session state, keep splash on restore`
**Status**: Done

---

### T31: Higiene de log e de armazenamento

**What**: Teste transversal que captura toda a saída de log e todos os armazenamentos durante login, renovação e logout, e varre o código de autenticação.
**Where**: `tests/integration/auth-hygiene.test.ts`
**Depends on**: T30
**Reuses**: fake adapter (T3), fake SecureStore (T4), `performLogin` (T17), `sessionManager` (T14), lição do backend: capturar logs e afirmar a ausência de segredos
**Requirement**: AUTH-24, AUTH-23, AUTH-25, AUTH-51
**Test file**: `tests/integration/auth-hygiene.test.ts`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Espiões em `console.log/info/warn/error/debug` durante: login válido, login com erro (401, 429, 503, rede), renovação (ok, 401, falha), `/me`, sair com servidor falhando; nenhuma chamada contém a senha, o access token nem o refresh token
- [x] A senha não aparece em nenhum item do SecureStore falso, no `AsyncStorage` falso, em `queryClient` (queries e mutações), em `sessionManager.store.getState()` nem na URL de nenhuma requisição registrada (a ausência em parâmetros de rota é verificada em T32, onde há roteador)
- [x] Os tokens só aparecem em: item único do SecureStore, estado em memória do manager, cabeçalho `Authorization` e corpo de `refresh`/`logout` (varredura das requisições registradas: nenhum token em URL ou query string)
- [x] Varredura estática: nenhum arquivo em `src/services/session`, `src/services/api`, `src/services/endpoints/auth.ts` e `src/features/auth` contém `console.`
- [x] Todo erro rejeitado por chamadas de `apiClient` nessas execuções é `AppApiError` e nenhum tem propriedades `config`, `request`, `response` ou `headers`
- [x] Varredura estática da arquitetura (lê os arquivos de `src` com `fs`): (a) nenhum arquivo em `src/features/auth` referencia `useMutation` nem `useQuery` (AD-002); (b) nenhum arquivo fora de `src/services/api` e `src/services/endpoints` importa `axios` nem referencia `AxiosError`, e `src/features`, `src/app` e `src/components` não importam `@/services/api` diretamente (AD-003); (c) a string `google_id` não aparece em nenhum arquivo de `src` (AUTH-25); (d) nenhum arquivo em `src/services/session` importa `@/services/api`
- [x] Gate check passes: `npm run typecheck && npm run lint && npm test`
- [x] Test count: ≥ 8 tests pass (no silent deletions)

**Tests**: integration
**Gate**: full
**Commit**: `test(auth): assert no secret reaches logs, caches or URLs`
**Status**: Done

---

### T32: Jornadas de ponta a ponta com HTTP e armazenamento simulados

**What**: Teste de integração das jornadas dos critérios de sucesso, com o roteador real, adaptador falso, SecureStore falso e relógio fixo.
**Where**: `tests/integration/auth-journeys.test.tsx`
**Depends on**: T31
**Reuses**: `renderRouter`, fakes de T3/T4, `src/app` real, `resetAppForTest()` de T18 (reinício simulado no mesmo registro de módulos; proibido `jest.isolateModules`), mocks globais de AsyncStorage (T5) e do lucide (T23)
**Requirement**: AUTH-06, AUTH-13, AUTH-16, AUTH-21, AUTH-24, AUTH-29, AUTH-30, AUTH-36, AUTH-38, AUTH-45, AUTH-46, AUTH-47
**Test file**: `tests/integration/auth-journeys.test.tsx`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Entrar → reiniciar o app (`resetAppForTest()` e nova chamada de `renderRouter`, mesmo SecureStore falso) com `/auth/mobile/me` falhando por rede → continua na tela inicial (offline)
- [x] Duas requisições simultâneas com 401 de token inválido: uma só renovação, as duas concluem; renovação com 401 volta ao login com "Sua sessão expirou. Entre novamente."; renovação com erro de rede mantém a sessão
- [x] Usuário administrador de teste é recusado, o SecureStore falso fica vazio, o `logout` do servidor é chamado e a tela mostra a mensagem de treinador
- [x] Sair com o `logout` do servidor falhando: SecureStore vazio, cache de queries vazio, login visível sem aviso
- [x] Sessão encerrada com `expired` (renovação com 401): o login mostra "Sua sessão expirou. Entre novamente."; reiniciar o app com `resetAppForTest()` mostra o login **sem** aviso nenhum (AUTH-47)
- [x] Sessão restaurada cujo `/auth/mobile/me` responde 200 com `admin: true`: SecureStore falso vazio, `logout` do servidor chamado uma vez e o login mostra "Esta conta é de treinador. Use a versão web do EvoFit." (AUTH-21, AUTH-45)
- [x] Depois do login válido, do logout e do login recusado (administrador), o `pathname` e os parâmetros de busca do roteador (`toHavePathname` e `JSON.stringify` de `useGlobalSearchParams()`) não contêm a senha digitada nem os tokens (AUTH-24)
- [x] Entrar depois de uma sessão expirada remove o aviso; 5 tentativas com 401 seguidas de 429 mostram a contagem regressiva e o botão bloqueado até 0:00 (relógio falso)
- [x] Gate check passes: `npm run typecheck && npm run lint && npm test`
- [x] Test count: ≥ 10 tests pass (no silent deletions)

**Tests**: integration
**Gate**: full
**Commit**: `test(auth): cover the end-to-end auth journeys`
**Status**: Done

---

### T33: Documentação do projeto

**What**: Atualizar o `CLAUDE.md` com o estado da feature, as convenções AD-002/AD-003 e o comando de tipos de rota, e atualizar o `STATE.md`.
**Where**: `CLAUDE.md` (modify)
**Depends on**: T32
**Reuses**: `.specs/STATE.md` (AD-001..003)
**Requirement**: AUTH-55 (docs de apoio; sem requisito funcional novo)
**Test file**: nenhum

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `CLAUDE.md`: a linha "Status" reflete que `mobile-auth` está implementada; a seção de convenções cita `AppApiError` (erros só saem de `services/api`), a regra de nunca usar `useMutation`/`useQuery` com segredos e a localização da sessão (`src/services/session`, `src/features/auth/session.ts`); nenhuma URL, token ou detalhe de infraestrutura é adicionado (repositório público)
- [x] Se a T30 descobriu um comando para regenerar os tipos de rota, ele consta na seção Commands
- [x] `.specs/STATE.md`: Handoff atualizado (feature em Execute concluída, próximo passo: Verifier e a seção "Manual Verification" deste arquivo)
- [x] Gate check passes: `npm run typecheck && npm run lint && npm test && npx expo-doctor`
- [x] Test count: suíte inteira verde, mesma contagem da T32 (no silent deletions)

**Tests**: none
**Gate**: build
**Commit**: `docs(auth): record the auth conventions and project status`
**Status**: Done

---

## Phase Execution Map

```
Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5 → Phase 6 → Phase 7 → Phase 8

Phase 1:  T1 → T2 → T3
Phase 2:  T3 → T4 → T5
Phase 3:  T5 → T6 → T7 → T8
Phase 4:  T8 → T9 → T10 → T11 → T12
Phase 5:  T12 → T13 → T14 → T15 → T16 → T17 → T18 → T19
Phase 6:  T19 → T20 → T21 → T22 → T23 → T24 → T25
Phase 7:  T25 → T26 → T27 → T28 → T29 → T30
Phase 8:  T30 → T31 → T32 → T33
```

Execução estritamente sequencial. Total: 33 tasks em 8 fases (≈ 5 lotes de ~7 tasks, só em fronteira de fase).

---

## Diagram-Definition Cross-Check

| Task | Depends On (task body) | Diagram Shows | Status |
| ---- | ---------------------- | ------------- | ------ |
| T1 | none | início da fase 1 | ✅ Match |
| T2 | T1 | T1 → T2 | ✅ Match |
| T3 | T2 | T2 → T3 | ✅ Match |
| T4 | T3 (fase anterior) | início da fase 2 | ✅ Match |
| T5 | T4 | T4 → T5 | ✅ Match |
| T6 | T5 (fase anterior) | início da fase 3 | ✅ Match |
| T7 | T6 | T6 → T7 | ✅ Match |
| T8 | T7 | T7 → T8 | ✅ Match |
| T9 | T8 (fase anterior) | início da fase 4 | ✅ Match |
| T10 | T9 | T9 → T10 | ✅ Match |
| T11 | T10 | T10 → T11 | ✅ Match |
| T12 | T11 | T11 → T12 | ✅ Match |
| T13 | T12 (fase anterior) | início da fase 5 | ✅ Match |
| T14 | T13 | T13 → T14 | ✅ Match |
| T15 | T14 | T14 → T15 | ✅ Match |
| T16 | T15 | T15 → T16 | ✅ Match |
| T17 | T16 | T16 → T17 | ✅ Match |
| T18 | T17 | T17 → T18 | ✅ Match |
| T19 | T18 | T18 → T19 | ✅ Match |
| T20 | T19 (fase anterior) | início da fase 6 | ✅ Match |
| T21 | T20 | T20 → T21 | ✅ Match |
| T22 | T21 | T21 → T22 | ✅ Match |
| T23 | T22 | T22 → T23 | ✅ Match |
| T24 | T23 | T23 → T24 | ✅ Match |
| T25 | T24 | T24 → T25 | ✅ Match |
| T26 | T25 (fase anterior) | início da fase 7 | ✅ Match |
| T27 | T26 | T26 → T27 | ✅ Match |
| T28 | T27 | T27 → T28 | ✅ Match |
| T29 | T28 | T28 → T29 | ✅ Match |
| T30 | T29 | T29 → T30 | ✅ Match |
| T31 | T30 (fase anterior) | início da fase 8 | ✅ Match |
| T32 | T31 | T31 → T32 | ✅ Match |
| T33 | T32 | T32 → T33 | ✅ Match |

---

## Test Co-location Validation

| Task | Code Layer Created/Modified | Matrix Requires | Task Says | Status |
| ---- | --------------------------- | --------------- | --------- | ------ |
| T1 | Schemas | unit | unit | ✅ OK |
| T2 | HTTP layer | unit/integration | unit | ✅ OK |
| T3 | HTTP layer (endpoints) | unit/integration | unit | ✅ OK |
| T4 | Session domain | unit | unit | ✅ OK |
| T5 | Session domain | unit | unit | ✅ OK |
| T6–T8 | Session domain | unit | unit | ✅ OK |
| T9–T12 | HTTP layer | unit/integration | unit (adaptador real do Axios) | ✅ OK |
| T13 | Session domain (cache) | unit | unit | ✅ OK |
| T14 | Feature composition | unit/integration | integration | ✅ OK |
| T15–T19 | Feature use cases and hooks | unit | unit | ✅ OK |
| T20 | Feature hook | unit | unit | ✅ OK |
| T21–T23, T25 | UI components | component | component | ✅ OK |
| T24 | Feature use case | unit | unit | ✅ OK |
| T26–T30 | Routes | integration | integration | ✅ OK |
| T31–T32 | Cross-cutting | integration | integration | ✅ OK |
| T33 | Docs / config | none | none | ✅ OK |

---

## Requirement Coverage (AUTH → tasks)

| Requisitos | Tasks |
| ---------- | ----- |
| AUTH-01 | T23, T28 |
| AUTH-02 | T3, T9, T17 |
| AUTH-03, AUTH-04 | T15, T20, T22, T23 |
| AUTH-05 | T20, T21, T23 |
| AUTH-06 | T6, T17, T20, T30, T32 |
| AUTH-07 | T16, T17 |
| AUTH-08 | T2, T16, T19, T20 |
| AUTH-09, AUTH-10, AUTH-11 | T1, T3, T16, T17, T20 |
| AUTH-12 | T2, T10, T16, T17 |
| AUTH-13 | T17, T20, T32 |
| AUTH-14 | T14, T17, T32 |
| AUTH-15 | T6, T30 |
| AUTH-16, AUTH-17 | T1, T4, T6, T18 |
| AUTH-18, AUTH-19 | T30 |
| AUTH-20, AUTH-21, AUTH-22 | T3, T7, T8, T18, T32 |
| AUTH-23 | T4, T6, T31 |
| AUTH-24 | T31, T32 |
| AUTH-25 | T9, T14, T31 |
| AUTH-26, AUTH-27, AUTH-28 | T1, T11 |
| AUTH-29, AUTH-30 | T12 |
| AUTH-31 | T8, T11 |
| AUTH-32, AUTH-58 | T12 |
| AUTH-33, AUTH-34, AUTH-35 | T25 |
| AUTH-36 | T7, T13, T14, T30 |
| AUTH-37 | T3, T7, T14 |
| AUTH-38, AUTH-45, AUTH-46, AUTH-47 | T7, T16, T20, T23, T32 |
| AUTH-39 | T24, T25, T26 |
| AUTH-40, AUTH-41, AUTH-42 | T22, T23 |
| AUTH-43 | T5, T18 |
| AUTH-44 | T16, T23 |
| AUTH-48 | T16, T17, T20 |
| AUTH-49 | T6, T17 |
| AUTH-50 | T7, T8, T9, T11, T12, T18 |
| AUTH-51 | T2, T10, T31 |
| AUTH-52 | T9 |
| AUTH-53 | T2, T10 |
| AUTH-54 | T4, T7 |
| AUTH-55 | T26, T27 |
| AUTH-56, AUTH-57 | T23 |
| AUTH-59 | T19, T20, T23 |
| AUTH-60, AUTH-61 | T7 |
| AUTH-62 | T19, T20 |
| AUTH-63 | T8, T11 |

---

## Manual Verification

Itens que um teste automatizado não prova. O Verifier os lista no `validation.md` como pendentes de execução humana; o responsável os executa no aparelho com o app em Expo Go contra o backend local.

| # | Verificação | Requisito |
| - | ----------- | --------- |
| M1 | O teclado do Android não cobre o botão "Entrar" nem o campo em foco | AUTH-56 |
| M2 | Login e logout com o botão voltar de hardware do Android não retornam à tela anterior | AUTH-06, AUTH-36 |
| M3 | A abertura do app não mostra flash do login enquanto a sessão é restaurada | AUTH-15 |
| M4 | O gerenciador de senhas do sistema oferece preencher e-mail e senha | AUTH-40 |
| M5 | Entrar, fechar o app e reabrir em modo avião continua na tela inicial (Success Criterion 1) | AUTH-16 |
| M6 | O comportamento de `Stack.Protected` ao entrar e ao sair confere com o teste automatizado da T30 | AUTH-06, AUTH-19 |
| M7 | O item da sessão não entra no backup do Android (plugin `expo-secure-store` mantido em `app.json`) e `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY` está em uso no iOS | AUTH-23 |
