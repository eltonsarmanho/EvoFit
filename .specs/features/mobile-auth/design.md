# Autenticação do App (mobile-auth) — Design

**Spec**: `.specs/features/mobile-auth/spec.md`
**Status**: Draft (aguarda aprovação)

---

## Pesquisa (fatos verificados)

| Fato | Fonte |
| ---- | ----- |
| `Stack.Protected` aceita `guard` e, desde o SDK 58, `redirectTo`. Quando `guard` vai de true para false, as entradas do histórico da tela são removidas e o usuário é redirecionado. O comportamento de false para true **não está documentado**. Links diretos para rota protegida caem no `redirectTo`/âncora. | `node_modules/expo-router/build/views/Protected.d.ts` (`redirectTo?: Href`); docs.expo.dev/router/advanced/authentication e /protected |
| Splash: `SplashScreen.preventAutoHideAsync()` no escopo do módulo e `SplashScreen.hide()` quando a sessão terminou de carregar (também existe `hideAsync()`). | docs.expo.dev/router/advanced/authentication; `expo-splash-screen/build/SplashScreen.d.ts:20,32,37` |
| `SecureStore.setItemAsync(key, value, {keychainAccessible})`; `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY` existe; o valor só precisa ser `string` (texto vazio é aceito pela validação JS). `keychainAccessible` vale só no iOS. | `expo-secure-store/build/SecureStore.d.ts:86`, `SecureStore.js:155` |
| O config plugin `expo-secure-store` (já em `app.json`) configura o backup do Android por padrão (`configureAndroidBackup: true`), excluindo o armazenamento seguro do backup. Nada a fazer além de manter o plugin. | `expo-secure-store/plugin/build/withSecureStore.d.ts` |
| `expo-router/testing-library` expõe `renderRouter(context, {initialUrl})`, `screen`, `act`; `@react-native-async-storage/async-storage/jest/async-storage-mock` existe. | `node_modules/expo-router/build/testing-library/index.d.ts` |
| Não há `axios-mock-adapter` no projeto; o Axios aceita `adapter` customizado por requisição/instância, o que basta para os testes sem nova dependência. | `package.json` |
| `react-hook-form` fica instalado, mas este formulário (2 campos) não o usa (ver Tech Decisions). | `package.json` |

**Não verificado (vira tarefa de verificação no Execute, ver Riscos):** o efeito de `guard` false→true na navegação; a regeneração dos tipos de rotas (`typedRoutes`) para as rotas novas; o comportamento do teclado no Android com edge-to-edge.

---

## Abordagens consideradas

| | A. Gerenciador de sessão sem React + interceptors injetados (recomendada) | B. Tudo em hooks e Context | C. Interceptors acoplados à store Zustand |
| - | - | - | - |
| Ideia | Núcleo TypeScript puro (`createSessionManager`) com estado Zustand vanilla; interceptors recebem o gerenciador por parâmetro; efeitos (revogar token, limpar cache) injetados na raiz de composição | Sessão num `AuthContext`; interceptor lê o token por ref do Context | `apiClient` importa a store diretamente |
| Testabilidade | Alta: gerenciador e interceptors testados sem React, com armazenamento e relógio falsos | Média: precisa montar árvore React para testar renovação | Média: store global compartilhada entre testes |
| Dependências circulares | Nenhuma (efeitos injetados) | Interceptor depende de React | `services` passa a importar de `features` (viola a camada) |
| Risco | Mais arquivos | Corridas entre render e interceptor; AUTH-61 (invalidar antes de qualquer passo assíncrono) fica refém do ciclo de render | Ciclo `api` ↔ store |

**Escolha: A.** AUTH-27, AUTH-32, AUTH-50 e AUTH-61 são regras de ordenação e concorrência; precisam de um núcleo síncrono e determinístico, testável sem renderizar nada.

---

## Visão geral da arquitetura

```mermaid
graph TD
    subgraph app["src/app (rotas finas)"]
        ROOT["_layout.tsx<br/>Splash + Stack.Protected"]
        LOGIN["(auth)/login.tsx"]
        HOME["(tabs)/index.tsx"]
    end
    subgraph features["src/features/auth"]
        SESSION["session.ts<br/>raiz de composição"]
        LF["login-flow.ts"]
        UL["use-login.ts / use-countdown.ts"]
        FORM["components/login-form.tsx"]
        BOOT["bootstrap.ts (startSession)"]
    end
    subgraph services["src/services"]
        SM["session/session-manager.ts<br/>(estado + geração)"]
        SS["session/secure-session-store.ts"]
        FR["session/first-run.ts"]
        INT["api/auth-interceptors.ts<br/>Bearer, 401, voo único"]
        ERR["api/errors.ts (AppApiError)"]
        EP["endpoints/auth.ts"]
        QC["query/query-client.ts"]
    end
    ROOT --> SESSION
    ROOT --> BOOT
    LOGIN --> FORM --> UL --> LF
    LF --> EP
    LF --> SM
    HOME --> SM
    SESSION --> SM
    SESSION --> INT
    SESSION --> QC
    INT --> SM
    INT --> ERR
    INT --> EP
    SM --> SS
    BOOT --> FR
    BOOT --> SM
    EP --> ERR
    SS --> SecureStore[(expo-secure-store)]
    FR --> AsyncStorage[(AsyncStorage)]
```

**Regra de dependência:** `app → features → services`. `services/session` não importa `services/api` (os efeitos de saída entram por injeção em `session.ts`). `services/api/auth-interceptors.ts` conhece só uma interface (`SessionAccess`), nunca a store concreta.

**Máquina de estados da sessão** (um estado Zustand vanilla dentro do gerenciador):

```mermaid
stateDiagram-v2
    [*] --> restoring
    restoring --> authenticated: sessão válida lida (AUTH-16)
    restoring --> anonymous: sem sessão / inválida / leitura falhou (AUTH-17)
    anonymous --> authenticated: signIn gravado (AUTH-06)
    authenticated --> anonymous: end(user | expired | trainer) (AUTH-34/28/29/21)
```

`generation` é um inteiro que **sobe em toda entrada e saída de sessão** (`signIn` e `end`), nunca em renovação. Toda requisição com Bearer carrega a geração em que nasceu; uma resposta só é aplicada se a geração ainda for a atual (AUTH-50). `end` é síncrono nos passos que importam para AUTH-61: troca o estado, incrementa a geração e dispara os efeitos de cache; só depois vêm apagar o SecureStore e revogar no servidor.

---

## Reuso de código

### Componentes existentes

| Componente | Local | Como usar |
| ---------- | ----- | --------- |
| Instância Axios | `src/services/api/client.ts` | Continua única; ganha interceptors por `installAuthInterceptors` (não é alterada) |
| `REQUEST_TIMEOUT_MS` | `src/services/api/client.ts` | 15 s em login/refresh/`me`; logout passa `timeout: 5000` na própria chamada |
| `env.apiUrl` | `src/config/env.ts` | Base para decidir se a URL é da API (AUTH-25, AUTH-52) |
| Tokens de tema | `src/theme/tokens.ts`, `use-theme.ts` | Todo estilo dos componentes novos; nenhuma cor literal |
| Logo | `assets/images/logo.png` | Tela de login (AUTH-01) |
| `getHealth` | `src/services/endpoints/health.ts` | Permanece intocado (usado pelo aviso de offline futuro) |
| Padrão de teste de endpoint | `tests/health.test.ts` | Mesmo estilo com `jest.spyOn`/adapter |
| Dependências já instaladas | `expo-secure-store`, `@react-native-async-storage/async-storage`, `zustand`, `zod`, `expo-splash-screen`, `@testing-library/react-native` | Nenhum pacote novo |

### Pontos de integração

| Sistema | Método |
| ------- | ------ |
| API `/auth/mobile/{login,refresh,logout,me}` | `src/services/endpoints/auth.ts`, contrato da spec |
| Rotas protegidas futuras | Toda feature nova mora sob `(tabs)` ou outro grupo dentro de `Stack.Protected guard={autenticado}`; usa `apiClient` e herda Bearer e renovação sem código extra |
| `training-execution` (fila offline) | Lê o token por `sessionManager.getAccessToken()`/chaveiro `AFTER_FIRST_UNLOCK` (AUTH-23); decidirá lá o que descartar ao sair (hook `onEnded` já existe) |

---

## Componentes

### `services/session/schemas.ts`
- **Propósito**: schemas Zod do contrato e do item guardado.
- **Interfaces**:
  - `sessionUserSchema` — `{id: int, name: string|null, email: string, admin: boolean, super_admin: boolean}`
  - `loginResponseSchema` — AUTH-11 (`token_type` literal `"bearer"`, tokens não vazios, `user` completo)
  - `refreshResponseSchema` — tokens não vazios obrigatórios; `user` opcional e tolerante (`.optional().catch(undefined)`; AUTH-26)
  - `storedSessionSchema` — `{accessToken: /^[^.]+\.[^.]+\.[^.]+$/, refreshToken: min(1), user}` (AUTH-16)
- **Dependências**: `zod`.

### `services/session/secure-session-store.ts`
- **Propósito**: único ponto que fala com o `expo-secure-store` (AUTH-23, AUTH-54).
- **Interfaces**:
  - `SESSION_KEY = 'evofit.session.v1'`; `OPTIONS = {keychainAccessible: AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY}` (em toda chamada)
  - `loadStoredSession(): Promise<Session | null>` — leitura, `JSON.parse` e `storedSessionSchema`; qualquer falha ou item vazio → `null` (o chamador apaga; AUTH-17)
  - `saveStoredSession(s: Session): Promise<void>` — uma única `setItemAsync`; propaga o erro
  - `eraseStoredSession(): Promise<boolean>` — `deleteItemAsync`; se falhar, uma segunda tentativa; se falhar de novo, `setItemAsync(KEY, '')`; nunca lança; devolve `true` se o item sumiu ou foi esvaziado (AUTH-54)
- **Interface injetável** `SessionStorage` (as três funções) para o gerenciador usar nos testes um armazenamento em memória com falhas programáveis.
- **Dependências**: `expo-secure-store`, `schemas.ts`.

### `services/session/first-run.ts`
- **Propósito**: AUTH-43.
- **Interfaces**: `eraseResidualSessionOnFirstRun(deps): Promise<void>` — lê a marca em `AsyncStorage` (`evofit.first-run.v1`); se a leitura funcionou e a marca não existe: apaga a sessão (com `eraseStoredSession`, que devolve se conseguiu) e **só então** grava a marca; qualquer falha deixa a marca sem gravar e não propaga.
- **Nota**: usa o `boolean` de `eraseStoredSession` para decidir se grava a marca.

### `services/session/session-manager.ts`
- **Propósito**: dono do estado da sessão, da geração e das regras de encerramento (AUTH-15..17, 23, 31, 36, 50, 54, 60, 61).
- **Interfaces** (`createSessionManager({storage, effects})`):
  - `store` — store Zustand vanilla com `SessionState` (abaixo)
  - `restore(): Promise<void>` — `restoring → authenticated | anonymous`; item inválido é apagado (AUTH-17)
  - `signIn(user, tokens): Promise<void>` — só se `anonymous`; grava no SecureStore **antes** de trocar o estado; se gravar falha: apaga o item e lança `SessionStorageError` (AUTH-49); sobe `generation`; zera `endReason`
  - `end(reason: 'user'|'expired'|'trainer', generation?: number): void` — se não está `authenticated`, ou se `generation` é dado e difere da atual, não faz nada (AUTH-60, AUTH-50); todo chamador que age em nome de uma requisição, renovação ou `/me` passa a geração que carimbou ou capturou, e sem o argumento encerra a sessão atual (ação do usuário). Em ordem **síncrona**: troca o estado para `anonymous` com `session: null`, sobe `generation`, guarda `endReason`, chama `effects.resetCache()`. Depois, sem esperar: `eraseStoredSession()` e, para `user`/`trainer`, `effects.revoke(refreshToken)` (AUTH-37). Navegar é consequência do estado (guarda de rota)
  - `applyRefreshed(generation, tokens, user?): 'applied' | 'stale' | 'trainer'` — se a geração mudou, `'stale'`; se o `user` recebido é de treinador (`admin` ou `super_admin`), guarda o novo par só em memória, chama `end('trainer', generation)` (o `revoke` recebe o refresh token novo) e devolve `'trainer'` (AUTH-63); senão atualiza a memória primeiro e depois tenta gravar; se gravar falha, tenta apagar o item guardado e mantém a memória (AUTH-31)
  - `updateUser(generation, user): void` — `/me` (AUTH-20); ignora geração antiga; grava o item com os tokens atuais, falha ignorada
  - `getCurrent(): {generation, session} | null`, `clearEndReason()`
- **`effects`** (injetados): `revoke(refreshToken)` e `resetCache()`.
- **Ordenação do armazenamento**: toda operação (`save`, `erase`, sobrescrita vazia) passa por uma única fila de promessas dentro do gerenciador. Cada escrita enfileirada relê o estado ao executar, só grava se a geração e o status ainda correspondem aos capturados na chamada e grava sempre a sessão vigente em memória, nunca um valor capturado. `signIn` espera a fila esvaziar (inclusive um apagamento pendente) antes do seu `save`. Sem isso, uma gravação atrasada de `applyRefreshed`/`updateUser` poderia ressuscitar a sessão encerrada ou sobrescrever a da conta nova.
- **Dependências**: `zustand/vanilla`, `SessionStorage`.

`SessionState`:
```ts
type Session = { accessToken: string; refreshToken: string; user: SessionUser };
type EndReason = 'user' | 'expired' | 'trainer';
type SessionState =
  | { status: 'restoring'; generation: number; session: null; endReason: null }
  | { status: 'anonymous'; generation: number; session: null; endReason: EndReason | null }
  | { status: 'authenticated'; generation: number; session: Session; endReason: null };
```
O `endReason` vive só na memória (AUTH-47); a senha nunca entra aqui (AUTH-06).

### `services/api/errors.ts`
- **Propósito**: `AppApiError` e `toAppApiError(e)` — AUTH-51.
- **Interfaces**:
  - `class AppApiError extends Error { kind: 'session_expired'|'network'|'http'|'invalid_response'; status?: number; retryAfter?: number }` — `message` é um texto fixo por `kind`, sem `cause`, sem `config`/`headers`/corpo
  - `toAppApiError(e: unknown): AppApiError` — AxiosError sem resposta ou cancelado → `network`; com resposta → `http` com `status` (429 traz `retryAfter`: inteiro positivo de `Retry-After`, senão 60); `ZodError` → `invalid_response`; já `AppApiError` → o mesmo
  - `isTokenInvalid401(error)` — `status === 401 && data?.detail === 'Token inválido ou expirado'` (comparação exata; AUTH-53), usado só dentro do interceptor com o `AxiosError` cru
- **Dependências**: `axios` (`isAxiosError`, `isCancel`), `zod`.

### `services/api/auth-interceptors.ts`
- **Propósito**: Bearer, 401 de token, renovação de voo único, descarte de respostas velhas (AUTH-25..32, 50, 52, 53, 58).
- **Interfaces**:
  - `installAuthInterceptors(client, {session: SessionAccess, baseUrl, refresh: (refreshToken) => Promise<RefreshTokens>, revoke})`
  - `SessionAccess = { getCurrent(); applyRefreshed(...); end(reason, generation?) }` (satisfeita pelo gerenciador)
- **Comportamento**:
  - *Requisição*: resolve a URL completa (`axios.getUri(config)`); só se ela é igual a `baseUrl` ou começa com `baseUrl + '/'` **e** não é `/auth/mobile/login|refresh|logout`: anexa `Authorization` com o token da sessão atual e grava `config.sessionGeneration`. Em qualquer outro caso remove um `Authorization` eventual (AUTH-52). Nunca toca em `params` (sem `google_id`, AUTH-25). Comparação por prefixo de texto (sem `new URL`, que no React Native tem suporte parcial).
  - *Erro de resposta*: se `isTokenInvalid401` **e** a requisição tem `sessionGeneration`:
    1. geração diferente da atual → rejeita `session_expired` sem renovar e sem encerrar (AUTH-50);
    2. requisição já repetida (`config.retried`) → `session.end('expired', geração da requisição)` e rejeita `session_expired` (AUTH-28);
    3. sem refresh token → `end('expired', geração)`, rejeita `session_expired`;
    4. senão `await refreshOnce(generation)` e, em `ok`, repete **uma vez** com o novo token e `retried = true` (AUTH-26/27).
    Qualquer outro erro → `toAppApiError` (AUTH-12, AUTH-51, AUTH-53).
  - *`refreshOnce(generation)`*: mantém um único `inflight: {generation, promise}`; chamadores da mesma geração compartilham a promessa (AUTH-27). Resultado: `ok` (aplicado), `expired` (401 → `end('expired', geração)`, AUTH-29), `network` (sessão mantida, AUTH-30), `stale` (geração mudou durante o voo: descarta o resultado, seja 200, 401 ou falha; se veio 200 com `refresh_token`, `revoke(refresh_token)` — AUTH-32/58), `trainer` (200 com usuário de treinador, AUTH-63). `network` rejeita as esperas com `AppApiError('network')`; `expired`, `stale` e `trainer` com `session_expired`.
- **Dependências**: `axios`, `errors.ts`.

### `services/endpoints/auth.ts`
- **Interfaces**: `login(email, password)`, `refreshTokens(refreshToken)`, `logout(refreshToken)` (`timeout: 5000`), `getMe(signal?)`; respostas validadas por Zod (falha → `AppApiError('invalid_response')`); erros HTTP já chegam normalizados pelo interceptor.
- **Reuso**: `apiClient`; mesmo padrão de `health.ts`.

### `services/query/query-client.ts`
- **Propósito**: `QueryClient` único de módulo (hoje criado dentro do `_layout`), para o gerenciador poder limpá-lo ao encerrar.
- **Interfaces**: `queryClient`, `resetQueryCache()` = `cancelQueries()` + `clear()` (AUTH-36).

### `features/auth/session.ts` (raiz de composição)
- **Propósito**: instancia `sessionManager` com `storage` real e `effects` reais, e instala os interceptors em `apiClient`.
- **Interfaces**: `sessionManager`, hook `useSession(selector)` (usa `useStore` do Zustand).
- **Observação**: o `_layout` importa este módulo primeiro; um teste confirma que, depois do import, `apiClient` envia Bearer.

### `features/auth/login-flow.ts`
- **Propósito**: caso de uso do login, sem React (AUTH-02, 06, 07..11, 13, 14, 48, 49).
- **Interface**: `performLogin(email, password, deps?): Promise<LoginOutcome>` — nunca rejeita: qualquer exceção inesperada vira `generic` sem expor a mensagem, com `revoke` do refresh token recebido se a sessão não chegou a ser estabelecida
  ```ts
  type LoginOutcome =
    | { ok: true }
    | { ok: false; reason: LoginFailureReason; retryAfter?: number };
  // LoginFailureReason = 'invalid_credentials' | 'invalid_email' | 'rate_limited' | 'unavailable'
  //   | 'network' | 'trainer' | 'generic'  (declarado em messages.ts)
  ```
  Ordem: `login()` → se `admin||super_admin` → `revoke(refresh)` e `trainer`; senão `sessionManager.signIn`; se `signIn` lançar `SessionStorageError` → `revoke(refresh)` e `generic`.
- **Reuso**: `endpoints/auth.ts`, `sessionManager`.

### `features/auth/use-login.ts`, `use-countdown.ts`, `messages.ts`, `login-schema.ts`
- `messages.ts`: **todos** os textos fixos em um arquivo (AUTH-12) e `messageFor(outcome, remaining)`.
- `login-schema.ts`: `z.object({ email: z.string().trim().email(), password: z.string().min(1) })`.
- `use-login.ts`: estado local do formulário (`email`, `password`, erros por campo, `busy`) e `submit()`. Trava dupla por `ref` síncrono mais `busy` (AUTH-05, AUTH-59). **Não usa `useMutation`** (ver Tech Decisions): a senha não pode ir para o `MutationCache`.
- `use-countdown.ts`: recebe `endsAt` (timestamp) e devolve `remainingSeconds`; recalcula a partir de `Date.now()` a cada tick de 1 s e quando o app volta ao primeiro plano (AUTH-08, AUTH-62, caso de borda).

### `features/auth/components/login-form.tsx` e `src/app/(auth)/login.tsx`
- Formulário (AUTH-01, 03..05, 40..42, 44, 56, 57): `KeyboardAvoidingView` + `ScrollView keyboardShouldPersistTaps="handled"`; campos com as propriedades de AUTH-40; ícone de olho (`lucide-react-native`) com `accessibilityLabel`; `AppState` volta o campo a oculto (AUTH-57); aviso de sessão encerrada por `endReason` (AUTH-38, 45, 46). A rota é um arquivo de duas linhas.

### `features/auth/bootstrap.ts`
- **Propósito**: `startSession()` memoizada (executa uma vez por processo): `eraseResidualSessionOnFirstRun` → `sessionManager.restore()` → se autenticado, `refreshProfile(generation)` em segundo plano (AUTH-20..22): `getMe`; 200 de treinador → `end('trainer', geração capturada)`; 200 válido → `updateUser(geração capturada, ...)`; qualquer outro resultado → nada.
- Chamada pelo `_layout` num `useEffect`; a memoização garante "exatamente uma vez por abertura" mesmo com StrictMode.

### `features/auth/components/home-placeholder.tsx` e `src/app/(tabs)/index.tsx`
- Saudação (`firstName`: primeiro trecho do `name` aparado por espaço em branco; AUTH-39), botão "Sair" com `Alert.alert('Sair da conta?', undefined, [Cancelar, Sair], {cancelable: true})` (AUTH-33..35), `end('user')` na confirmação.

### `src/components/ui/button.tsx`, `text-field.tsx`
- Componentes pequenos que só usam tokens; reaproveitáveis pelas próximas features.

### `src/app/_layout.tsx` e `(auth)/_layout.tsx`, `(tabs)/_layout.tsx`
```tsx
SplashScreen.preventAutoHideAsync();
// dentro do componente:
const status = useSession((s) => s.status);
// restoring → return null (splash visível, AUTH-15); ao sair de restoring → SplashScreen.hide()
<QueryClientProvider client={queryClient}>
  <Stack screenOptions={{ headerShown: false }}>
    <Stack.Protected guard={status === 'authenticated'} redirectTo="/login"><Stack.Screen name="(tabs)" /></Stack.Protected>
    <Stack.Protected guard={status === 'anonymous'} redirectTo="/"><Stack.Screen name="(auth)" /></Stack.Protected>
  </Stack>
</QueryClientProvider>
```
`(tabs)/_layout.tsx` usa `Tabs` com a aba "Início" (as demais chegam depois). `src/app/index.tsx` é removido (AUTH-55).

---

## Modelos de dados

```ts
type SessionUser = { id: number; name: string | null; email: string; admin: boolean; super_admin: boolean };

// Item único no SecureStore (chave evofit.session.v1), JSON ≈ 1 KB:
type StoredSession = { accessToken: string; refreshToken: string; user: SessionUser };

// Erro entre camadas (AUTH-51)
class AppApiError extends Error {
  kind: 'session_expired' | 'network' | 'http' | 'invalid_response';
  status?: number;      // só kind 'http'
  retryAfter?: number;  // só 429
}
```

**Relacionamentos**: `generation` liga requisição, renovação e `/me` à sessão que as originou; `endReason` só existe no estado anônimo e só na memória.

---

## Tratamento de erros

| Cenário | Tratamento | O que o usuário vê |
| ------- | ---------- | ------------------ |
| Login 401 | `reason: invalid_credentials`; mantém e-mail, limpa senha | "E-mail ou senha incorretos." |
| Login 422 | `invalid_email` no campo de e-mail | "Informe um e-mail válido." |
| Login 429 | `rate_limited` com `retryAfter`; botão travado até `endsAt` | "Muitas tentativas. Tente novamente em m:ss." |
| Login 503 | `unavailable` | "Login indisponível no momento. Tente novamente mais tarde." |
| Login sem resposta / 15 s | `network` | "Sem conexão com o servidor. Verifique sua internet e tente novamente." |
| Login outro status ou corpo inválido | `generic`; nada gravado | "Não foi possível entrar. Tente novamente." |
| Treinador | descarta, `revoke`, `trainer` | "Esta conta é de treinador. Use a versão web do EvoFit." |
| Gravação da sessão falha ao entrar | apaga item, `revoke`, `generic` | "Não foi possível entrar. Tente novamente." |
| 401 de token + renovação ok | repete a requisição uma vez | nada |
| Renovação 401 / repetição 401 / sem refresh token | `end('expired', geração)`, esperas com `session_expired` | login com "Sua sessão expirou. Entre novamente." |
| Renovação sem rede, 5xx, 429, corpo inválido | mantém sessão; esperas com `network` | a tela da feature mostra o erro de conexão dela |
| Resposta de geração velha | descartada | nada |
| `/me` falha (qualquer coisa exceto 401 de token e treinador) | ignora | nada |
| Leitura do SecureStore falha / item inválido | apaga o item, vai ao login | login |
| Remoção do SecureStore falha ao sair | 2ª tentativa, depois sobrescreve com `''`; navega mesmo assim | login |
| Logout no servidor falha | ignorado | nada |

---

## Riscos e preocupações

| Preocupação | Local | Impacto | Mitigação |
| ----------- | ----- | ------- | --------- |
| Comportamento de `Stack.Protected` com `guard` false→true não documentado (login → tela inicial; AUTH-06, AUTH-19) | `src/app/_layout.tsx` | O app poderia não navegar depois do login ou deixar a tela de login no histórico | Primeira tarefa de rotas é um teste com `renderRouter` cobrindo restaurar, entrar, sair e deep link; confirmação manual no Expo Go; plano B: `<Redirect>` dentro de cada grupo |
| Tipos de `typedRoutes` não regeneram sozinhos para `/login`; `redirectTo="/login"` pode falhar no `typecheck` | `.expo/types` | `npm run typecheck` quebra | Descobrir na tarefa de rotas como regenerar (gerado por `expo start`); registrar o comando no `CLAUDE.md` se for necessário; não afirmar sem testar |
| Credenciais em `useMutation` ficam no `MutationCache` (`variables`) | `features/auth/use-login.ts` | Senha em memória do cache e em ferramentas de depuração (AUTH-06, AUTH-24) | Login e logout por função assíncrona com estado local; vira AD-002 |
| `AxiosError` carrega `Authorization` e corpo | `services/api` | Vazamento para cache de queries e logs (AUTH-51) | Conversão única no interceptor; teste verifica as chaves próprias do erro e a ausência de `cause`/`config` |
| `new URL` parcial no React Native | `auth-interceptors.ts` | `origin`/`pathname` podem faltar | Comparação por prefixo de texto sobre a URL resolvida pelo `axios.getUri` |
| Estado de módulo (`inflight`, gerenciador) com Fast Refresh | `session.ts`, `auth-interceptors.ts` | Só em desenvolvimento: pode duplicar interceptors | `installAuthInterceptors` guarda os ids e ejeta os anteriores (idempotente) |
| Teclado no Android com edge-to-edge (AUTH-56) | `login-form.tsx` | Botão coberto | `KeyboardAvoidingView behavior="padding"` nas duas plataformas + `ScrollView`; verificação manual no aparelho (não automatizável); anotada como verificação manual no `validation.md` |
| Texto vazio no SecureStore nativo (AUTH-54, plano B de remoção) | `secure-session-store.ts` | A validação JS aceita; o comportamento nativo não foi verificado | Só ocorre depois de duas remoções falharem; verificação manual impossível de provocar; coberta por teste com mock; risco aceito e documentado |
| Infra de teste: o `lucide-react-native` não carrega no Jest (campo `react-native` aponta para `.mjs`), o AsyncStorage exige mock global e os testes que leem arquivos precisam dos tipos do Node | `jest.config.js`, `tsconfig.json` | Gate vermelho nas tasks de UI e de varredura | `moduleNameMapper` para o lucide (T23), `setupFiles` com o mock do AsyncStorage (T5), `types: ["jest", "node"]` (T4) |
| Escritas de armazenamento fora de ordem (uma gravação atrasada ressuscita a sessão encerrada ou sobrescreve a da conta nova) | `session-manager.ts` | Sessão sobrevive ao logout ou conta nova perde a sessão | Fila única de operações com revalidação de geração (seção do gerenciador) e testes de interleaving em T7/T8 |
| Reuso de refresh token se a resposta da renovação se perder | backend | Login obrigatório | Limitação aceita na spec (AD-001) |
| React Compiler ativo (`experiments.reactCompiler`) | `login-form.tsx` | Refs lidos em render podem ser otimizados errado | Refs só em handlers/effects; estado de sessão fora de componentes |

---

## Decisões técnicas (só as não óbvias)

| Decisão | Escolha | Racional |
| ------- | ------- | -------- |
| Núcleo da sessão | `createSessionManager` em TypeScript puro com Zustand vanilla | Ordenação e concorrência testáveis sem React (abordagem A) |
| Geração da sessão | Inteiro que sobe em `signIn` e `end` | Um único critério para descartar respostas tardias (AUTH-32, AUTH-50) |
| Efeitos injetados | `revoke` e `resetCache` entram em `session.ts` | Evita ciclo `session` ↔ `api`; testes passam espiões |
| Erros | Conversão para `AppApiError` dentro do interceptor, não em cada endpoint | Garante AUTH-51 em todas as chamadas atuais e futuras |
| Formulário | `useState` + Zod, sem `react-hook-form` | Dois campos; evita atrito com o React Compiler; `react-hook-form` continua para formulários maiores |
| Login/logout | Funções assíncronas, não `useMutation` | Senha fora do `MutationCache` |
| Testes de HTTP | `adapter` customizado do Axios | Sem nova dependência; exercita os interceptors reais |
| Teste de rotas | `renderRouter` de `expo-router/testing-library` | Cobre `Stack.Protected` de verdade, não um mock |
| Relógio | `jest` fake timers (`Date.now` fixo) | Lição do backend: fixar relógio em tudo que deriva de tempo (contagem de AUTH-08) |

**Decisões de projeto a registrar em `.specs/STATE.md`:**
- **AD-002** — dados secretos (senha, tokens) nunca passam por `useMutation`/`useQuery`: o `MutationCache` guarda `variables` e o cache guarda os dados.
- **AD-003** — todo erro HTTP sai de `services/api` como `AppApiError`; telas e hooks nunca veem `AxiosError`.

---

## Mapa de rastreabilidade (requisito → componente)

| Requisitos | Componente |
| ---------- | ---------- |
| AUTH-01, 03, 04, 40–42, 44, 56, 57 | `login-form.tsx`, `text-field.tsx`, `login-schema.ts` |
| AUTH-02, 06–14, 48, 49, 62 | `login-flow.ts`, `use-login.ts`, `use-countdown.ts`, `messages.ts`, `endpoints/auth.ts` |
| AUTH-05, 59 | `use-login.ts` |
| AUTH-08 | `use-countdown.ts`, `errors.ts` (`retryAfter`) |
| AUTH-15–19 | `_layout.tsx` (splash e `Stack.Protected`), `session-manager.ts` (`restore`) |
| AUTH-20–22 | `bootstrap.ts` |
| AUTH-23, 54 | `secure-session-store.ts` |
| AUTH-24 | todo o código de auth (teste de saída de log + varredura de `console.`) |
| AUTH-25–32, 50, 52, 53, 58 | `auth-interceptors.ts`, `session-manager.ts` (`applyRefreshed`) |
| AUTH-33–39, 45–47, 60, 61 | `session-manager.ts` (`end`), `home-placeholder.tsx`, `login-form.tsx` (avisos) |
| AUTH-43 | `first-run.ts` |
| AUTH-51 | `errors.ts` |
| AUTH-55 | remoção de `src/app/index.tsx`, `(tabs)/index.tsx` |

---

## Estrutura de arquivos

```
src/
  app/
    _layout.tsx                  (alterado)
    (auth)/_layout.tsx, login.tsx
    (tabs)/_layout.tsx, index.tsx
    index.tsx                    (removido)
  components/ui/button.tsx, text-field.tsx
  features/auth/
    components/login-form.tsx, home-placeholder.tsx
    bootstrap.ts, login-flow.ts, login-schema.ts, messages.ts,
    session.ts, use-countdown.ts, use-login.ts
  services/
    api/auth-interceptors.ts, errors.ts      (client.ts inalterado)
    endpoints/auth.ts
    query/query-client.ts
    session/first-run.ts, schemas.ts, secure-session-store.ts, session-manager.ts
tests/                           (espelha as camadas; mocks em tests/support/)
```
