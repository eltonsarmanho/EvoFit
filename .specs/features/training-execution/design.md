# training-execution Design

**Spec**: `.specs/features/training-execution/spec.md`
**Status**: Approved

---

## Architecture Overview

A tela nunca fala com a rede nem com o SQLite diretamente. Ela lê e escreve o **rascunho** (estado local, fonte da verdade da execução) e o **outbox** envia o que o aluno concluiu quando houver rede. O servidor só confirma; o estado "Salvo no servidor" é derivado da confirmação, nunca do toque do aluno.

```mermaid
graph TD
    UI[Telas: training/date, treinos] --> H[Hooks: features/training]
    H --> D[draft-store: rascunho em memória + SQLite]
    H --> Q[TanStack Query: leituras com fallback]
    D --> L[(SQLite: drafts, outbox, response_cache)]
    D -->|concluir| O[outbox engine]
    O --> L
    O -->|POST exercise-executions| E[services/endpoints/diary]
    Q --> E
    Q -->|grava e lê fallback| L
    E --> A[apiClient + interceptors do mobile-auth]
    N[NetInfo + AppState] --> O
    S[sessionManager.store] --> O
    S --> P[purga de outro usuário]
    P --> L
    G[sign-out gate] --> O
    G --> L
    G --> SM[sessionManager.end user]
```

**Camadas (CLAUDE.md):** telas → hooks de `src/features/training` → TanStack Query / stores → `src/services/endpoints/diary.ts` → `apiClient`. Só `services/api` e `services/endpoints` importam `axios` (AD-003); o outbox recebe `AppApiError`, nunca `AxiosError`.

**Abordagem escolhida (confirmada pelo responsável):** o SQLite guarda rascunho, fila **e** respostas do servidor para leitura offline (`response_cache`). Foi descartada a persistência do TanStack Query: exigiria dois pacotes, o cache seria um blob sem dono por usuário e o `resetQueryCache()` do fim de sessão (AUTH-36) apagaria o que foi persistido.

**Fluxo de uma conclusão:** `Concluir exercício` → valida cargas → `draft-store.conclude()` grava o rascunho e faz upsert no `outbox` numa única transação (TRAIN-16, 12, 24) → o engine acorda → envia um item por vez → 2xx grava `saved_version` e remove o item do outbox (TRAIN-25).

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
| --------- | -------- | ---------- |
| `apiClient` + interceptors | `src/services/api/client.ts`, `auth-interceptors.ts` | Todas as chamadas; Bearer e refresh único já resolvidos (AUTH-26..28). O outbox não trata 401 de token: o interceptor renova e repete |
| `AppApiError` (`kind`, `status`, `retryAfter`) | `src/services/api/errors.ts` | Base da classificação do outbox (retentar, atenção, pausar) |
| `parse(schema, data)` com `invalid_response` | `src/services/endpoints/auth.ts` (função local) | Mesmo padrão em `diary.ts`; mover para um helper compartilhado `services/endpoints/parse.ts` e reusar nos dois |
| `sessionManager` (`store`, `getCurrent`, `end`) | `src/features/auth/session.ts` | Dono do `user.id` atual; assinatura da store liga e desliga o outbox; `end('user')` ao sair |
| `useCountdown(endsAt)` | `src/features/auth/use-countdown.ts` | Contagem do descanso pelo instante final (TRAIN-46, 50). Move para `src/hooks/use-countdown.ts` para não importar de outra feature |
| `queryClient` | `src/services/query/query-client.ts` | Mesma instância; consultas desta feature usam `networkMode: 'always'` |
| `Button`, `TextField` | `src/components/ui/` | Botões e campo de carga |
| Tokens e `useTheme` | `src/theme/` | Toda cor, espaço e fonte; nada fixo (CLAUDE.md) |
| Tabs e `Stack.Protected` | `src/app/(tabs)/_layout.tsx`, `src/app/_layout.tsx` | Nova aba Treinos e a rota `training/[date]` dentro do guarda `authenticated` |
| `@react-native-community/netinfo`, `expo-sqlite`, `expo-keep-awake`, `expo-haptics` | já em `package.json` | Sem pacote novo em runtime |
| `tests/support/reset-app.ts`, mock de AsyncStorage | `tests/support`, `tests/setup-async-storage.js` | Reiniciar app nos testes de jornada |

### Integration Points

| System | Integration Method |
| ------ | ------------------ |
| Backend `diary` | `getDayExercises`, `postExecution`, `getCycleTrainings`, `getAvailableTrainings`, `scheduleTraining` em `services/endpoints/diary.ts`; respostas validadas com Zod; o app nunca envia `google_id` (AD-001) |
| Sessão (`mobile-auth`) | Assinatura de `sessionManager.store`: ao autenticar, `purgeOtherUsers(userId)` e `outbox.start(userId)`; ao anonimizar, `outbox.stop()` sem apagar (TRAIN-36, 37) |
| Tela inicial provisória | `home-placeholder.tsx` troca o `Alert` de saída por `useSignOut()`; o caso sem pendentes mantém o mesmo diálogo "Sair da conta?" (testes de AUTH continuam valendo) |
| SQLite local | Um arquivo `evofit.db`, `PRAGMA user_version` para migrações; apagado pelo SO na desinstalação |

---

## Components

### LocalDb (porta) e ExpoSqliteDb

- **Purpose**: Isolar o SQL do `expo-sqlite` para poder testar os repositórios com SQLite real fora do aparelho.
- **Location**: `src/services/local-store/local-db.ts` (porta), `expo-sqlite-db.ts` (adaptador), `migrations.ts`
- **Interfaces**:
  - `run(sql, params): Promise<{ changes: number }>`, `all<T>(sql, params): Promise<T[]>`, `first<T>(sql, params): Promise<T | null>`
  - `transaction<T>(task: (tx: LocalDb) => Promise<T>): Promise<T>` - serializa escritas (usa `withExclusiveTransactionAsync`)
  - `openLocalDb(): Promise<LocalDb>` - abre `evofit.db`, ativa `PRAGMA journal_mode = WAL` e roda as migrações; memoizado
- **Dependencies**: `expo-sqlite`
- **Reuses**: Padrão de memoização de `startSession`

### Repositórios (todos escopados por `user_id`)

- **Purpose**: Único lugar com SQL; toda função recebe `userId`.
- **Location**: `src/services/local-store/drafts-repo.ts`, `outbox-repo.ts`, `response-cache-repo.ts`, `user-data.ts`
- **Interfaces**:
  - `drafts.get(userId, scheduleId)`: `DraftRow[]`; `drafts.upsert(userId, row)`; `drafts.markSaved(userId, scheduleId, exerciseId, version)`; `drafts.purgeConfirmedOlderThan(userId, isoDate)`
  - `outbox.enqueue(tx, userId, item)`: upsert por chave; incrementa `version`; se a linha está `sending`, mantém `sending`; `outbox.nextDue(userId, now)`; `outbox.markSending`, `markRetry(key, attempts, nextAt)`, `markAttention(key, status)`, `requeue(key)`, `remove(key, version)`; `outbox.countUnsent(userId)`; `outbox.listByTraining(userId, scheduleId)`
  - `responseCache.put(userId, key, body, fetchedAt)`, `responseCache.get(userId, key)`
  - `userData.eraseUser(userId)`, `userData.purgeOtherUsers(keepUserId)`, `userData.eraseResponseCache(userId)`
- **Dependencies**: `LocalDb`
- **Reuses**: nada (novo)

### Domínio puro de treino

- **Purpose**: Regras sem I/O: cargas, pirâmide, descanso, estado derivado.
- **Location**: `src/features/training/domain/` (`loads.ts`, `rest.ts`, `exercise-status.ts`, `payload.ts`)
- **Interfaces**:
  - `isPyramid(plannedReps: string | null): boolean`; `setCount(ex): number` (pirâmide = nº de valores, senão `planned_sets`, mínimo 1)
  - `prefillLoads(weight: string, ex): string[]` - algoritmo da web (TRAIN-06)
  - `validateLoad(text: string): { ok: true, value: string } | { ok: false }` - 0 a 999, 1 casa, vírgula vira ponto, vazio é válido (TRAIN-08)
  - `stepLoad(text: string, delta: 2.5 | -2.5): string` - limitado a 0 e 999 (TRAIN-07)
  - `buildPayload(scheduleId, ex, loads, checked): ExecutionPayload` - `actual_weight`, `sets_completed`, `reps_completed`, `notes: null` (TRAIN-13)
  - `parseRestSeconds(details: string | null): number | null` - trecho `<n>seg` (TRAIN-44)
  - `exerciseStatus({ outboxRow, draft }): 'not_done' | 'pending' | 'sending' | 'saved' | 'attention'` (TRAIN-27)
- **Dependencies**: nenhuma
- **Reuses**: nada; é a parte com testes unitários 1:1 com os critérios

### Outbox engine

- **Purpose**: Enviar os itens pendentes, um por vez, com espera crescente, sem nunca marcar salvo antes do 2xx.
- **Location**: `src/features/training/outbox/engine.ts`, `classify.ts`, `backoff.ts`
- **Interfaces**:
  - `createOutbox({ repo, send, now, setTimer, isOnline, onChange }): Outbox`
  - `Outbox.start(userId)`, `stop()`, `kick()` (acorda o laço), `flushNow(timeoutMs): Promise<{ remaining: number }>`, `subscribe(listener)`
  - `classify(error: AppApiError): 'retry' | 'attention' | 'pause'` - `network`, `http` 408/429/5xx retentam (429 usa o maior entre a espera e `retryAfter`); `http` 4xx restante é atenção; `session_expired` pausa sem contar tentativa (TRAIN-32)
  - `delayFor(attempts: number): number` - 5, 15, 45, 120, 300 s e depois 300 s (TRAIN-28)
- **Dependencies**: `outbox-repo`, `drafts-repo`, `postExecution` injetado, relógio e timer injetados
- **Reuses**: O padrão de efeitos injetados de `createSessionManager` (o engine não importa `services/api`; a composição fica em `features/training/outbox/index.ts`)

### Rascunho em memória (`draft-store`)

- **Purpose**: Estado reativo do treino aberto, com gravação no SQLite antes de qualquer indicador mudar (TRAIN-16).
- **Location**: `src/features/training/draft-store.ts` (Zustand) e `use-workout.ts`
- **Interfaces**:
  - `useWorkout(date)`: `{ status: 'loading' | 'ready' | 'none' | 'invalid' | 'offline-empty' | 'error', training, exercises, source: 'network' | 'cache', fetchedAt, progress }`
  - `useExerciseDraft(exerciseId)`: `{ loads, checked, status, setLoad, stepLoad, toggleSet, conclude, retry, discard, saveError }`
  - `conclude()` grava rascunho + `outbox.enqueue` na mesma transação e chama `outbox.kick()`
- **Dependencies**: repos, `outbox`, domínio, `Haptics`
- **Reuses**: Zustand (já no projeto); padrão `useSession` de seletor reativo

### Leituras com fallback (`diary` queries)

- **Purpose**: Buscar na rede, gravar em `response_cache` e, se a rede falhar, ler o cache marcando a origem.
- **Location**: `src/features/training/queries.ts`, `services/endpoints/diary.ts`
- **Interfaces**:
  - `useDayExercises(date)`, `useCycleTrainings()`, `useAvailableTrainings(date)` - `networkMode: 'always'`, `retry` só para `network` e 5xx, nunca para 404
  - `queryFn` devolve `{ data, source, fetchedAt }`; erro de rede com cache vira `source: 'cache'`; sem cache propaga o erro
  - `prefetchToday(userId)` - TRAIN-20, ignora 404
  - `useScheduleTraining()` - `useMutation` (corpo sem segredo, AD-002 não se aplica) com bloqueio de duplo toque
- **Dependencies**: `diary.ts`, `response-cache-repo`, `queryClient`
- **Reuses**: `queryClient`, `AppApiError`

### Sign-out gate

- **Purpose**: Decidir entre sair direto ou perguntar quando há registros não enviados (TRAIN-39 a 43).
- **Location**: `src/features/training/sign-out.ts`, `use-sign-out.ts`
- **Interfaces**:
  - `inspectBeforeSignOut(userId): Promise<{ unsent: number }>`
  - `signOutDiscarding(userId)`: tenta `userData.eraseUser`, ignora falha, depois `sessionManager.end('user')`
  - `useSignOut()`: abre o diálogo (`Alert.alert`) com 3 ações, ou o diálogo atual sem pendentes; "Tentar enviar agora" chama `outbox.flushNow(20_000)`
- **Dependencies**: `outbox`, `userData`, `sessionManager`
- **Reuses**: `sessionManager.end('user')`; o texto "Sair da conta?" de `home-placeholder.tsx`

### Conectividade

- **Purpose**: Dizer se há rede e acordar o outbox ao reconectar ou voltar ao primeiro plano.
- **Location**: `src/features/training/connectivity.ts`, `components/offline-banner.tsx`
- **Interfaces**: `useIsOnline()`; `startConnectivity(outbox)` assina `NetInfo.addEventListener` e `AppState`; online = `isConnected === true && isInternetReachable !== false`
- **Dependencies**: `@react-native-community/netinfo`, `react-native` `AppState`
- **Reuses**: o mesmo cuidado com `AppState` de `use-countdown.ts`

### Timer de descanso

- **Purpose**: Contagem local, tela acesa, vibração apenas se o fim ocorreu no prazo.
- **Location**: `src/features/training/use-rest-timer.ts`, `components/rest-timer.tsx`
- **Interfaces**: `useRestTimer(seconds | null)`: `{ remaining, running, start, skip, finished }`; vibra ao chegar a 0 só se `Date.now() - endsAt < 2000` (TRAIN-47, 50); `activateKeepAwakeAsync('rest')` enquanto roda e a tela está em foco, `deactivateKeepAwake('rest')` ao fim, ao sair da tela e no desmonte (TRAIN-49)
- **Dependencies**: `useCountdown`, `expo-keep-awake`, `expo-haptics`, `useIsFocused` do `expo-router`
- **Reuses**: `useCountdown`

### Telas e componentes

- **Purpose**: Apresentação sem regra de negócio.
- **Location**:
  - `src/app/training/[date].tsx` (rota raiz, dentro de `Stack.Protected authenticated`), componentes em `src/features/training/components/` (`exercise-card`, `load-entry`, `set-check`, `progress-bar`, `status-badge`, `video-links`, `training-done`)
  - `src/app/(tabs)/treinos/_layout.tsx` (Stack), `index.tsx` (ciclos), `[cycleId]/[templateId].tsx` (detalhe e agendar), componentes `cycle-list`, `training-detail`, `day-picker`
  - `src/app/(tabs)/_layout.tsx` ganha a aba "Treinos"
- **Interfaces**: parâmetros de rota só com ids e a data (`date`, `cycleId`, `templateId`); nada secreto (CLAUDE.md)
- **Dependencies**: hooks acima, `useTheme`
- **Reuses**: `Button`, `TextField`, tokens

---

## Data Models

### SQLite (`evofit.db`, `user_version = 1`)

```sql
CREATE TABLE drafts (
  user_id        TEXT    NOT NULL,
  schedule_id    INTEGER NOT NULL,
  exercise_id    INTEGER NOT NULL,
  workout_date   TEXT    NOT NULL,            -- YYYY-MM-DD, para a retenção (TRAIN-23)
  loads          TEXT    NOT NULL,            -- JSON array de strings (uma por entrada)
  checked        TEXT    NOT NULL,            -- JSON array de booleanos (uma por série)
  concluded_version INTEGER NOT NULL DEFAULT 0, -- 0 = nunca concluído
  saved_version  INTEGER NOT NULL DEFAULT 0,  -- última versão confirmada pelo servidor
  dirty          INTEGER NOT NULL DEFAULT 0,  -- 1 = editado depois de concluir (TRAIN-15)
  updated_at     INTEGER NOT NULL,
  PRIMARY KEY (user_id, schedule_id, exercise_id)
);

CREATE TABLE outbox (
  user_id        TEXT    NOT NULL,
  schedule_id    INTEGER NOT NULL,
  exercise_id    INTEGER NOT NULL,
  payload        TEXT    NOT NULL,            -- JSON do corpo do POST (TRAIN-13)
  version        INTEGER NOT NULL,            -- sobe a cada conclusão (coalescência, TRAIN-24)
  status         TEXT    NOT NULL CHECK (status IN ('pending','sending','attention')),
  sent_version   INTEGER,                     -- versão em voo quando status = 'sending'
  attempts       INTEGER NOT NULL DEFAULT 0,
  next_attempt_at INTEGER NOT NULL,           -- ms epoch
  last_status    INTEGER,                     -- HTTP do último 4xx, só para diagnóstico local
  enqueued_at    INTEGER NOT NULL,
  PRIMARY KEY (user_id, schedule_id, exercise_id)
);

CREATE TABLE response_cache (
  user_id    TEXT    NOT NULL,
  key        TEXT    NOT NULL,                -- 'exercises:YYYY-MM-DD' | 'cycle-trainings' | 'available:YYYY-MM-DD'
  body       TEXT    NOT NULL,                -- JSON já validado por Zod
  fetched_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, key)
);
```

**Estado de um exercício (derivado, TRAIN-27):** há linha no `outbox` → seu `status` (`pending`, `sending`, `attention`); senão `saved_version > 0` e `dirty = 0` → "Salvo no servidor"; senão "Não concluído". `dirty = 1` mostra o aviso "Alterado: toque em Concluir" sem tirar um envio já pendente da fila.

**Coalescência e ordem (TRAIN-24, 33):** `enqueue` faz upsert pela chave e incrementa `version`. Se a resposta de um envio em voo chega com `sent_version < version`, o item volta a `pending` com `attempts = 0` e `drafts.saved_version` recebe só `sent_version`, de modo que o exercício não aparece salvo antes de o estado mais novo ser confirmado. Um único laço envia um item por vez, na ordem de `enqueued_at`, portanto nunca há dois pedidos da mesma chave em voo.

### Tipos Zod (`services/endpoints/diary.ts`)

```typescript
const dayExercisesSchema = z.object({
  schedule_id: z.number().int(),
  training_type: z.string(),
  date: z.string(),
  exercises: z.array(z.object({
    id: z.number().int(), exercise_name: z.string(), category: z.string().nullable(),
    details: z.string().nullable(), weight: z.string().nullable(),
    last_session_weight: z.string().nullable(), last_session_date: z.string().nullable(),
    planned_sets: z.number().int().nullable(), planned_reps: z.string().nullable(),
    urls: z.array(z.string()).nullable(), order: z.number().int(),
  })),
});
```

Campos além desses (`training_level`, `template_exercise_id`, `is_*`) são aceitos e ignorados; campo obrigatório ausente ou de tipo errado vira `invalid_response` e a tela mostra "Não foi possível carregar o treino." (edge case da spec). `cycleTrainingsSchema` e `availableTrainingsSchema` seguem as formas da spec; `scheduleResponseSchema` valida só `schedule_id` e `training_date`. A resposta do `POST /diary/exercise-executions` não é lida: qualquer 2xx confirma.

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
| -------------- | -------- | ----------- |
| `GET exercises` 404 | Query resolve `status: 'none'`; nada vai ao cache | "Nenhum treino agendado para este dia." (TRAIN-03) |
| `GET exercises` sem rede, com cache | `source: 'cache'` | Treino aberto com selo "Dados de <hora>" (TRAIN-21) |
| `GET exercises` sem rede, sem cache | Erro `network` propagado | "Sem conexão e este treino ainda não foi baixado." |
| Resposta fora do schema | `invalid_response`, sem dados parciais | "Não foi possível carregar o treino." |
| SQLite falha ao gravar | `saveError` na store, exercício não entra no outbox | "Não foi possível guardar no aparelho. Não feche o app." (TRAIN-19) |
| POST: rede, timeout, 408, 429, 5xx | `markRetry` com `delayFor(attempts)`; 429 respeita `retryAfter` | Badge "Pendente de envio" |
| POST: 400, 404, 422, outro 4xx | `markAttention`; sem nova tentativa automática | "Este exercício não pôde ser salvo. Toque para tentar de novo." |
| POST: 401 de token | O interceptor renova e repete; se a sessão acabar, `classify` devolve `pause` | Badge "Pendente de envio"; nada se perde (TRAIN-32) |
| App fechado com item `sending` | `outbox.start` volta `sending` para `pending` | Reenvio idempotente (TRAIN-34) |
| `POST schedule` 409 / 400 / rede | Mensagens fixas por `status`; rede mostra "Agendar precisa de internet." sem enfileirar | TRAIN-59 a 61 |
| Falha ao apagar dados locais ao sair | Ignorada; a sessão termina mesmo assim; a purga de outro usuário no próximo login limpa o resto | Sair nunca trava (TRAIN-42) |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
| ------- | -------------------- | ------ | ---------- |
| `networkMode` padrão do TanStack pausa consultas sem rede: o fallback para o cache nunca rodaria | `src/services/query/query-client.ts:4` | Treino não abre offline | Consultas desta feature usam `networkMode: 'always'`; teste de TRAIN-21 com a rede simulada fora do ar |
| O fim de sessão chama `resetCache` e esvazia o cache de queries | `src/services/session/session-manager.ts:100-104` | Dados offline poderiam sumir com a sessão | `response_cache` fica no SQLite, fora do `queryClient`; é apagado só pela purga de outro usuário ou pelo Sair (TRAIN-36, 42, 43) |
| `home-placeholder` chama `sessionManager.end('user')` direto; testes de AUTH dependem do diálogo atual | `src/features/auth/components/home-placeholder.tsx:16-20` | Quebrar os testes de logout | `useSignOut()` mantém o mesmo diálogo e as mesmas chamadas no caso sem pendentes; `tests/auth/home-placeholder.test.tsx` roda no gate da tarefa |
| `use-countdown` mora em `features/auth` | `src/features/auth/use-countdown.ts:1` | Dependência cruzada entre features | Tarefa inicial move para `src/hooks/use-countdown.ts` sem mudar comportamento; os testes existentes mudam só o caminho de import |
| O banco guarda cargas de treino sem criptografia | `evofit.db` (novo) | Dado de saúde de baixa sensibilidade legível com o aparelho desbloqueado ou com acesso root; sem tokens | Nenhum token ou senha entra no SQLite (AD-002); dados apagados ao sair; criptografia em repouso fica para `hardening` |
| Relógio do aparelho alterado muda a espera do reenvio | `outbox.next_attempt_at` | Reenvio adiantado ou atrasado | A espera só afeta quando tentar; o reenvio também acorda por reconexão e primeiro plano; o upsert é idempotente |
| Sem teste de SQL real no Jest | `tests/` | Repositórios sem cobertura de SQL | `sql.js` como devDependency implementa a porta `LocalDb` nos testes; mesma sintaxe do SQLite do aparelho |
| `Alert.alert` com três botões no Android corta textos longos | diálogo de saída | Texto ilegível | Títulos e botões curtos; a contagem fica no título |
| Fila de outro usuário sobra se a purga falhar | `userData.purgeOtherUsers` | Registros de outro aluno no aparelho | A purga roda a cada autenticação, e nenhuma leitura ou envio aceita um `user_id` diferente do da sessão (TRAIN-18) |

---

## Tech Decisions (only non-obvious ones)

| Decision | Choice | Rationale |
| -------- | ------ | --------- |
| Armazenamento offline | SQLite para rascunho, fila e respostas guardadas | Decisão do responsável; uma tecnologia, apagar por usuário em transação, sem pacote novo |
| Estado "salvo" | Derivado de `outbox` + `saved_version`/`dirty`, nunca de um booleano ligado ao toque | Garante "nunca salvo antes da confirmação" por construção |
| Coalescência | `version` por chave e comparação com `sent_version` | Resolve o envio em voo sem dois pedidos da mesma chave |
| Escolha da data ao agendar | Faixa de dias do ciclo a partir de hoje, sem biblioteca de calendário; `available-trainings` só para marcar o treino de hoje já agendado (TRAIN-57) | Evita dependência nova; o 400 do backend continua a palavra final (TRAIN-61) |
| Vibração do fim do descanso | Só se o fim ocorreu a menos de 2 s do instante previsto | Distingue fim no prazo de retorno do segundo plano (TRAIN-47 vs 50) sem estado extra |
| Diálogo de saída | `Alert.alert` do React Native | Sem componente novo; testável com mock, igual ao diálogo atual |
| Teste do SQL | `sql.js` (devDependency) atrás da porta `LocalDb` | SQLite real em Jest; o adaptador do `expo-sqlite` fica fino e coberto por um teste de contrato com a mesma suíte |

**Decisão de projeto:** AD-004 em `.specs/STATE.md` (estado local persistente no SQLite com `user_id` em toda linha; consultas com fallback usam `networkMode: 'always'`).

---

## Requirement coverage

| Área | IDs |
| ---- | --- |
| Domínio puro (`loads`, `rest`, `payload`, `exercise-status`) | TRAIN-05 a 08, 13, 15, 27, 44 |
| Repos e migração | TRAIN-16 a 18, 23, 24, 33, 34, 36, 42, 43 |
| Outbox engine | TRAIN-24 a 34, 37 |
| Leituras com fallback e pré-carga | TRAIN-01 a 04, 20 a 22, 52, 54 a 56 |
| Rascunho e telas de execução | TRAIN-09 a 12, 14, 16, 17, 19, 35 |
| Sign-out gate | TRAIN-39 a 43 |
| Timer | TRAIN-44 a 51 |
| Treinos e agendar | TRAIN-52 a 63 |
| Vídeos | TRAIN-64, 65 |
| Sem segredo em log | TRAIN-38 |
