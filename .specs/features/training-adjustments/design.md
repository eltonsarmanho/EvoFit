# Ajustes de Treino (training-adjustments) Design

**Spec**: `.specs/features/training-adjustments/spec.md`
**Status**: Approved

---

## Architecture Overview

Duas mudanças independentes que se encontram só no detalhe do treino e no cartão do exercício. A remoção de agendamento atravessa os dois repositórios: o servidor passa a recusar e a informar, o app reflete a regra e limpa o que guardou. O vídeo é só do app.

```mermaid
graph TD
    subgraph Backend privado
      B1[DELETE calendar/schedule/date: 409 se há execuções]
      B2[GET cycle-trainings: scheduled_dates]
    end
    subgraph App
      D[TrainingDetail] --> SD[ScheduledDates]
      SD --> UH[useUnscheduleTraining]
      SD --> LC[useLocalConcludedDates]
      UH --> EP[unscheduleTraining endpoint]
      UH --> LS[(SQLite: drafts, response_cache)]
      UH --> QC[TanStack: invalidate e remove]
      LC --> LS
      EP --> B1
      CT[useCycleTrainings] --> B2
      CT --> D
      EC[ExerciseCard] --> VL[VideoLinks]
      VL --> VP[VideoPlayer: react-native-youtube-bridge]
      VL --> VU[domain/video: classifica o endereço]
    end
```

A regra "concluído não desagenda" tem duas camadas, e a do servidor é a que protege os dados (AD-005, novo): o app esconde o botão para o caso comum, o `409` cobre outro aparelho, item ainda na fila e dados guardados desatualizados.

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
| --------- | -------- | ---------- |
| `useScheduleTraining` | `src/features/training/use-schedule.ts` | Mesmo molde para `useUnscheduleTraining`: guarda de toque duplo, checagem offline, `networkMode: 'always'`, invalidação das duas listas |
| `trainingKeys`, `useCycleTrainings` | `src/features/training/queries.ts` | Chaves e leitura com fallback; `scheduled_dates` entra no mesmo esquema Zod e no mesmo `cycle-trainings` guardado |
| `TrainingDetail` | `src/features/training/components/training-detail.tsx` | Recebe a nova seção das datas agendadas |
| `useSignOut` e `Alert.alert` | `src/features/training/use-sign-out.ts` | Padrão do diálogo de confirmação em português com botões nomeados |
| `getDrafts`, `deleteDraft` | `src/services/local-store/drafts-repo.ts` | Base das duas funções novas por data; SQL continua só nos repositórios |
| `putResponse`, `getResponse` | `src/services/local-store/response-cache-repo.ts` | Base de `deleteResponse` |
| `VideoLinks` | `src/features/training/components/video-links.tsx` | Reescrito: mantém o contrato `urls`, passa a ter estado do player |
| `isOnline` | `src/features/training/connectivity.ts` | Checagem offline de remover e de abrir vídeo |
| `localIsoDate`, `formatBrDate` | `src/features/training/domain/dates.ts` | Datas das linhas e do diálogo |
| `Button`, tokens de tema | `src/components/ui/button.tsx`, `src/theme` | Botões e cores sem valores fixos |
| Mock global do NetInfo | `tests/setup-netinfo.js`, `jest.config.js` | Mesmo padrão para o mock do player (`tests/setup-youtube.js`) |

### Integration Points

| System | Integration Method |
| ------ | ------------------ |
| `DELETE /diary/calendar/schedule/{date}` | Novo `unscheduleTraining(date)` em `services/endpoints/diary.ts`; erros saem como `AppApiError` (AD-003) |
| `GET /diary/calendar/cycle-trainings` | Campo opcional `scheduled_dates` no esquema Zod; ausente significa backend antigo (UNSCH-14) |
| SQLite (AD-004) | `hasConcludedDraftOnDate`, `deleteUnconcludedDraftsOnDate`, `deleteResponse`; todas recebem o `userId` |
| TanStack Query | `removeQueries(['exercises', date])`, `invalidateQueries` de `cycle-trainings` e `available` |
| YouTube | Só `www.youtube.com` (página inline do pacote, `iframe_api`, embed `www.youtube.com/embed/<id>`), dentro de um `WebView` |

---

## Components

### Backend: guarda do `DELETE` (repositório privado)

- **Purpose**: Recusar o desagendamento quando há execuções (UNSCH-01).
- **Location**: `api/routes/diary.py` (`delete_calendar_schedule`)
- **Interfaces**: antes de `db.delete(schedule)`, consulta `ExerciseExecution.id` onde `schedule_id == schedule.id`; se existir, `HTTPException(409, "Já existem cargas registradas para o treino desta data. Remova os registros antes de desagendar.")`. O 404 sem agendamento e o 200 sem execuções não mudam.
- **Reuses**: a mesma consulta e o mesmo estilo de 409 do `POST /calendar/schedule`.
- **Testes**: `tests/exercise_history/test_schedule_cycle.py` ganha casos com o harness existente: 409 e nada apagado com execuções; 200 e apagado sem execuções; 404 sem agendamento.

### Backend: `scheduled_dates` em `cycle-trainings` (repositório privado)

- **Purpose**: Dizer ao app quais datas estão agendadas por treino e se já têm cargas (UNSCH-02).
- **Location**: `api/routes/diary.py` (`get_cycle_trainings`)
- **Interfaces**: para cada treino, `scheduled_dates = [{"date": d, "has_executions": bool}]` em ordem crescente, com o mesmo filtro de `scheduled_count` (ciclo igual ou legado dentro do período). `has_executions` vem de uma subconsulta `exists` sobre `ExerciseExecution.schedule_id`. `scheduled_count` e os demais campos ficam como estão.
- **Reuses**: a consulta de `scheduled_count`, trocando a contagem por uma lista.
- **Testes**: casos novos no mesmo arquivo: lista ordenada, `has_executions` verdadeiro e falso, agendamento legado incluído, `scheduled_count` igual ao tamanho da lista.

### `unscheduleTraining` (endpoint)

- **Purpose**: Chamar o `DELETE` e validar a resposta.
- **Location**: `src/services/endpoints/diary.ts`
- **Interfaces**:
  - `unscheduleTraining(date: string): Promise<void>` - `DELETE /diary/calendar/schedule/{date}`; a data é `YYYY-MM-DD` validada antes de montar o caminho.
  - `cycleTrainingSchema` ganha `scheduled_dates: z.array(z.object({ date: z.string(), has_executions: z.boolean() })).optional()`.
- **Dependencies**: `apiClient`, `parse`.
- **Reuses**: o formato de `scheduleTraining`.

### Repositórios locais

- **Purpose**: Responder "há exercício concluído nesta data?" e limpar a data sem perder cargas concluídas.
- **Location**: `src/services/local-store/drafts-repo.ts`, `response-cache-repo.ts`
- **Interfaces**:
  - `concludedDraftDates(db, userId): Promise<string[]>` - datas distintas com `concluded_version > 0`.
  - `deleteUnconcludedDraftsOnDate(db, userId, date): Promise<void>` - apaga rascunhos da data com `concluded_version = 0`.
  - `deleteResponse(db, userId, key): Promise<void>`.
- **Dependencies**: `LocalDb`.
- **Reuses**: o estilo e as consultas parametrizadas dos repositórios existentes.

### `useUnscheduleTraining`

- **Purpose**: Orquestrar a remoção de uma data (UNSCH-06 a UNSCH-13).
- **Location**: `src/features/training/use-unschedule.ts`
- **Interfaces**:
  - `useUnscheduleTraining(): { unschedule(date): Promise<UnscheduleOutcome>; pendingDate: string | null }`
  - `UnscheduleOutcome = { ok: true } | { ok: false; reason: 'offline' | 'conflict' | 'gone' | 'error' | 'busy'; message: string }`
  - Fluxo: se já há remoção em andamento, `busy`; se offline, `offline` sem chamada; reconsulta os rascunhos locais e, se a data já tem exercício concluído, devolve `conflict` sem chamar o servidor; chama o endpoint; no 2xx apaga `deleteUnconcludedDraftsOnDate` e `deleteResponse('exercises:<date>')` (melhor esforço, falha local não desfaz a remoção), faz `removeQueries(['exercises', date])` e invalida `cycle-trainings`, `available` e a consulta local de datas concluídas; 409 e 404 também invalidam `cycle-trainings`.
  - Mensagens (texto da spec): `REMOVE_MESSAGES = { success, offline, conflict, gone, generic }`.
- **Dependencies**: endpoint, repositórios, `getLocalDb`, `useQueryClient`, `isOnline`, `sessionManager` para o `userId`.
- **Reuses**: `useScheduleTraining` (molde), `outbox/getLocalDb`.

### `useLocalConcludedDates`

- **Purpose**: Dizer quais datas têm exercício concluído no aparelho (UNSCH-04 e UNSCH-05).
- **Location**: `src/features/training/use-local-concluded-dates.ts`
- **Interfaces**: `useLocalConcludedDates(): Set<string>` - `useQuery` de chave `['local-concluded']`, leitura do SQLite por `concludedDraftDates`, `networkMode: 'always'`, atualiza ao montar e quando o outbox notifica. Falha de leitura vale conjunto vazio, porque o servidor ainda protege com 409.
- **Dependencies**: `concludedDraftDates`, `getOutbox().subscribe`, `getLocalDb`.
- **Reuses**: o padrão de assinatura do `useWorkout`.

### `ScheduledDates`

- **Purpose**: Listar as datas agendadas do treino e oferecer a remoção (UNSCH-03 a UNSCH-06, UNSCH-14).
- **Location**: `src/features/training/components/scheduled-dates.tsx`
- **Interfaces**: props `{ dates: {date, has_executions}[] | undefined; concludedLocally: Set<string>; pendingDate: string | null; onRemove(date): void }`. Sem `dates` ou vazia, não renderiza. Cada linha: "Agendado para dd/mm/aaaa" mais "Remover agendamento" ou "Treino concluído". A confirmação usa `Alert.alert("Remover agendamento?", "O treino de dd/mm/aaaa deixa de estar agendado.", [Cancelar, Remover])` dentro de `onRemove` no `TrainingDetail`.
- **Dependencies**: `formatBrDate`, tema, `Button`.
- **Reuses**: `day-picker.tsx` e `status-badge.tsx` como padrão visual.

### `domain/video`

- **Purpose**: Classificar cada endereço de `urls` (VID-01, VID-08, VID-09).
- **Location**: `src/features/training/domain/video.ts`
- **Interfaces**:
  - `classifyVideoUrl(url: string): { kind: 'youtube'; id: string } | { kind: 'external'; url: string } | null` - `null` quando não é `https`.
  - Reconhece os hosts `youtu.be`, `youtube.com`, `www.youtube.com`, `m.youtube.com` e `youtube-nocookie.com` e as formas `watch?v=`, `/shorts/`, `/embed/`, `/live/` e `/v/`; o ID precisa casar `^[A-Za-z0-9_-]{11}$`, senão vira `external`.
  - Só o `id` validado sai de `classifyVideoUrl` para o player; não há mais `embedUrl`.
  - `isAllowedPlayerRequest({ url, isTopFrame }, id): boolean` - aceita `about:blank`, `about:srcdoc`, a página do player (`PLAYER_BASE_URL`, `https://localhost/`, exata) e o embed `https://www.youtube.com/embed/<id>` do próprio vídeo **em qualquer quadro, também quando `isTopFrame` vem `true`** (VID-10). Nada mais.
  - `PLAYER_BASE_URL = https://localhost/`: o `baseUrl` que o pacote usa para o HTML inline quando não se passa `webViewUrl` (`YoutubeView.tsx`); existe só para o filtro. Se uma versão futura do pacote mudar o padrão, o teste do filtro e a conferência no aparelho acusam.
  - `PlayerFailure = { code: string | null; log: string }` e `playerErrorFailure(code)`: `code` é o `error.code` do pacote; só inteiros viram texto, qualquer outro valor vira "sem código" e `log` `desconhecido` (VID-07). O timeout e o `error` do pacote são os únicos motivos; não há mais mapa de nomes, nem `onHttpError` (o HTML é inline; erro do WebView chega como `error` `1001`).
- **Dependencies**: nenhuma (funções puras).
- **Reuses**: a lógica de extração de ID da web (`VideoReference.tsx`), reescrita com testes.

### `VideoPlayer` e `VideoLinks`

- **Purpose**: Mostrar o player dentro do cartão e controlar abrir e fechar (VID-02 a VID-08).
- **Location**: `src/features/training/components/video-player.tsx`, `video-links.tsx`
- **Interfaces**:
  - `VideoPlayer({ id, onFailure(failure: PlayerFailure) })` - `useYouTubePlayer(id, PLAYER_VARS)` e `<YoutubeView useInlineHtml player width="100%" height="100%" webViewProps=... />` numa caixa 16:9 (a prop `iframeStyle` do exemplo é só web; no nativo o tamanho vem da caixa). `useYouTubeEvent(player, 'ready')` zera o relógio de 20 s; `useYouTubeEvent(player, 'error')` chama `onFailure` na hora com `error.code`. `webViewProps` traz `originWhitelist: ['*']`, `onShouldStartLoadWithRequest` (`isAllowedPlayerRequest`), `allowFileAccess*` falsos, `setSupportMultipleWindows` e `javaScriptCanOpenWindowsAutomatically` falsos, `mixedContentMode='never'`. Só em `__DEV__` cada falha vira `console.warn` `[video] erro <código|desconhecido|timeout>` (nunca endereço, id, token ou carga). Desmontar o `VideoPlayer` chama `player.destroy()` (o hook faz). `PLAYER_VARS = { autoplay: false, controls: true, playsinline: true, rel: false, muted: false }` (o pacote já liga `allowsInlineMediaPlayback` no WebView e repassa `playsinline: 1` ao `YT.Player`; no iOS o vídeo toca no cartão e o aluno amplia pelo botão de tela cheia do YouTube). `VideoLinks` recebe `active={position === current && focused}`: a rota usa `useIsFocused()` e o player fecha ao perder o foco da tela (outra aba ou rota empilhada) sem reabrir sozinho ao voltar (G6).
  - `VideoLinks({ urls, active })` - estado `{ openIndex: number | null; failure: PlayerFailure | null }`. Toque em "Ver vídeo": offline mostra "Vídeo precisa de internet.", online abre o player daquele índice (substitui o anterior). Toque em "Fechar vídeo" fecha. `active === false` fecha e desmonta o player (VID-04). Falha mostra "Não foi possível carregar o vídeo (código N)." (ou "sem código") e "Abrir vídeo" (navegador). Endereço `external` mostra "Abrir vídeo" (navegador) via `expo-web-browser`, como hoje.
- **Dependencies**: `react-native-youtube-bridge` (sobre `react-native-webview`), `expo-web-browser`, `isOnline`, tema.
- **Reuses**: `VideoLinks` atual (contrato e abertura no navegador).

### `ExerciseCard` e a rota de execução

- **Purpose**: Repassar se o cartão está na página ativa para fechar o vídeo (VID-04) e posicionar o player acima das cargas (VID-02).
- **Location**: `src/features/training/components/exercise-card.tsx`, `src/app/training/[date].tsx`
- **Interfaces**: `ExerciseCard` ganha `active?: boolean` (padrão `true`); o `VideoLinks` sai do fim do cartão e passa a vir antes de `LoadEntry`. A rota passa `active={position === current}`, onde `current` é o índice da página já limitado ao total de exercícios. Ao desmontar a tela, o player desmonta junto.
- **Reuses**: o estado de página que a rota já mantém.

---

## Data Models

```typescript
// resposta de cycle-trainings (esquema Zod do app)
type CycleTraining = {
  template_id: number
  name: string
  level: number
  frequency: string | null
  exercise_count: number
  scheduled_count: number
  scheduled_dates?: { date: string; has_executions: boolean }[] // novo, opcional
}

type UnscheduleOutcome =
  | { ok: true }
  | { ok: false; reason: 'offline' | 'conflict' | 'gone' | 'error' | 'busy'; message: string }

type VideoSource =
  | { kind: 'youtube'; id: string }
  | { kind: 'external'; url: string }
```

Nada novo no SQLite: a consulta de "concluído no aparelho" usa `drafts.workout_date` e `drafts.concluded_version`, que já existem. A migração de banco não muda (`user_version = 1`).

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
| -------------- | -------- | ----------- |
| Sem conexão ao remover | `offline` antes de qualquer chamada | "Remover precisa de internet." |
| `DELETE` devolve 409 | `conflict`, recarrega `cycle-trainings` | "Este treino já tem cargas registradas e não pode ser desagendado." e a linha vira "Treino concluído" |
| Exercício concluído só no aparelho, ainda não enviado | `conflict` sem chamar o servidor | A mesma mensagem; a linha já mostra "Treino concluído" |
| `DELETE` devolve 404 | `gone`, recarrega `cycle-trainings` | "Este dia já não tem treino agendado." |
| Rede, tempo esgotado ou 5xx | `error`; a data continua na lista | "Não foi possível remover o agendamento. Tente de novo." |
| Falha ao limpar o SQLite depois de um 2xx | Engolida; a remoção no servidor vale | Nenhum; uma cópia guardada velha só aparece offline e some na próxima leitura online |
| Resposta de `cycle-trainings` sem `scheduled_dates` | Esconde a lista e o botão | O resto do detalhe segue igual |
| Vídeo sem conexão | Não monta o player | "Vídeo precisa de internet." |
| Erro do player, do `WebView` ou sem ficar pronto em 20 s | `failure` (o erro do player vai direto, sem os 20 s) | "Não foi possível carregar o vídeo (código N)." ou "(sem código)." e "Abrir vídeo" |
| Requisição do player fora da lista permitida | `onShouldStartLoadWithRequest` devolve `false` | Nada acontece; o vídeo continua |
| Endereço sem ID válido de YouTube | Tratado como `external` | Botão "Abrir vídeo" no navegador |

---

## Auditoria do pacote `react-native-youtube-bridge` (2.2.4, com `@react-native-youtube-bridge/core` 2.2.3 e `react` 2.1.8)

Lido o código instalado em `node_modules` (não só o README):

| Tema | Achado |
| ---- | ------ |
| Origem do HTML | `useInlineHtml` (padrão `true`): `source = { html, baseUrl: webViewUrl \|\| 'https://localhost/' }` (`YoutubeView.tsx`); o `origin` do `YT.Player` é `https://localhost` (`useCreateLocalPlayerHtml.ts`). O WebView não busca `localhost`. Sem `useInlineHtml` o pacote carregaria `https://react-native-youtube-bridge.pages.dev` (`utils/constants.ts`): terceiro, por isso `useInlineHtml` fica ligado e `webViewUrl` não é passado |
| Domínios | O HTML inline injeta `https://www.youtube.com/iframe_api`; o `YT.Player` cria o iframe em `https://www.youtube.com/embed/<id>`. Nenhum outro endereço fixo no código do pacote |
| Cookies | `playerVars` (`autoplay`, `controls`, `loop`, `mute`, `start`, `end`, `playsinline`, `rel`, `origin`, `enablejsapi`) não tem `host`: não há `youtube-nocookie.com`. O embed usa `www.youtube.com` e o YouTube pode gravar cookies no WebView do app. Troca de privacidade registrada (spec) |
| Requisições de terceiros | Só `useYoutubeOEmbed` (`@react-native-youtube-bridge/react`) faz `fetch` (oEmbed do YouTube): NÃO é usado. O `core` só toca `iframe_api` no caminho web, que não existe neste app |
| JS injetado | O HTML inline traz o script do pacote (comandos `window.playerCommands`, `receiveMessage`, `postMessage` de `ready`/`stateChange`/`error`/`progress`). O app não chama comandos; `onMessage` do pacote faz `JSON.parse` e emite eventos, com `try/catch` (erro de parse vira `error` `1000`) |
| Props do WebView | Padrões do pacote: `domStorageEnabled`, `allowsFullscreenVideo`, `allowsInlineMediaPlayback`, `mediaPlaybackRequiresUserAction={false}`, `originWhitelist=['*']`, `mixedContentMode='compatibility'`, `onShouldStartLoadWithRequest` próprio, `webviewDebuggingEnabled={__DEV__}`. `webViewProps` é espalhado depois, então o app os substitui. Só `ref`, `source` (sem `uri`), `style`, `onMessage`, `javaScriptEnabled` e `onError` não podem ser trocados (`types/youtube.ts`) |
| Filtro de navegação | O padrão abre em `Linking.openURL` todo endereço de YouTube que não seja `/embed/` e deixa passar o resto. O app o substitui (VID-10) |
| Erros | `onPlayerError` posta o número bruto do YouTube em `error.code` (também 152 e 153, com `message` `Unknown error: N`); falha do `iframe_api` vira `-2`; erro do WebView vira `1001`; id inválido `1002`. Os 20 s cobrem o caso sem evento |
| Destruição | `useYouTubePlayer` chama `player.destroy()` ao desmontar o componente (limpa ouvintes e o controlador) |
| Cookies: `incognito` e `thirdPartyCookiesEnabled` (G7) | Lido o `react-native-webview` instalado. iOS: `incognito` usa `WKWebsiteDataStore nonPersistentDataStore` (`RNCWebViewImpl.m:462`), sem armazenamento entre aberturas; é seguro para a reprodução, mas o YouTube não lembra consentimento ou idade entre sessões. Android: `incognito` só roda uma vez na criação e chama `CookieManager.getInstance().removeAllCookies(null)`, que apaga os cookies do app todo (o `CookieManager` é compartilhado) e não impede gravar novos; sem ganho. `thirdPartyCookiesEnabled: false` (`setAcceptThirdPartyCookies`): o embed é um iframe de `www.youtube.com` dentro da página `https://localhost`, ou seja, terceiro; bloqueá-lo pode fazer o YouTube recusar o embed ou pedir login (erros 150/152/153). O pacote não define essas props (o `domStorageEnabled` fica ligado), então valem os padrões (cookies aceitos, armazenamento persistente). **Decisão**: código inalterado. **Recomendação**: testar no aparelho `incognito` (só iOS) e, no Android, `thirdPartyCookiesEnabled: false`; adotar só se o vídeo continuar tocando com `autoplay: false` e sem erro 150/152/153. A troca de privacidade do spec (sem `youtube-nocookie.com`) segue registrada |

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
| ------- | -------------------- | ------ | ---------- |
| O `DELETE` atual apaga agendamento e cargas em cascata sem guarda (`cascade='all, delete-orphan'`) | backend `api/routes/diary.py:404`, `db/models.py:317` | Perda de histórico do aluno por qualquer cliente | UNSCH-01 no servidor; o app só chama depois das duas checagens; teste de regressão no backend |
| O app pode ter `scheduled_dates` velho (cópia guardada) e deixar a remoção aparecer para um dia já concluído em outro aparelho | `src/features/training/queries.ts:129` | Tentativa de remover um dia concluído | O servidor responde 409 (UNSCH-10) e a lista recarrega; remover exige conexão |
| O embed do YouTube pode recusar a reprodução dentro de WebView (erros 101/150/152/153) | `src/features/training/components/video-player.tsx` | Player abre mas não toca | **Ocorreu três vezes** no aparelho (Expo Go): embed direto, `react-native-youtube-iframe` com `baseUrl` `https://www.youtube.com` e com `https://com.evofit.app` (T20 a T27). `react-native-youtube-bridge` reproduziu no projeto de teste do responsável (T29 a T31), com origem padrão `https://localhost`. A reprodução só se confirma no aparelho; a falha cai em VID-07 com o código e o botão para o navegador |
| O filtro padrão do pacote deixa passar `http:`, `intent:`, `data:` e qualquer host, e abre em `Linking.openURL` (app do YouTube) todo endereço de YouTube que não seja `/embed/` | `YoutubeView.tsx` (`handleShouldStartLoadWithRequest`, `originWhitelist={['*']}`) | Navegação do WebView para fora do player | `webViewProps` vem depois dos padrões no `<WebView>`, então `onShouldStartLoadWithRequest` e `originWhitelist` são substituídos: `isAllowedPlayerRequest` permite só `about:blank`, `about:srcdoc`, `https://localhost/` e o embed do próprio id, em qualquer quadro (Android entrega `isTopFrame` sempre `true`). **Risco aceito:** no iOS o `WKWebView` consulta o filtro também para sub-quadros do embed (`RNCWebViewImpl.m`); se o YouTube carregar ali um quadro de outro endereço (anúncio, conta), o filtro o bloqueia e o vídeo pode falhar. Sem aparelho iOS para confirmar, conferir no aparelho; se ocorrer, ampliar a lista com o host observado, nunca para `'*'` |
| `react-native-webview` exige módulo nativo | `package.json` | Dev build precisa recompilar; Expo Go já inclui | Instalar com `npx expo install` (14.0.1 do SDK 58); mock global nos testes |
| A rota de execução usa `FlatList` e cartões vizinhos podem ficar montados | `src/app/training/[date].tsx` | Vídeo tocando num cartão fora da tela | Prop `active` fecha o player quando a página muda (VID-04), com teste |
| `deleteUnconcludedDraftsOnDate` apaga por data e o aluno pode ter reagendado a mesma data com outro treino | `drafts-repo.ts` | Rascunhos de um treino novo apagados | A remoção só roda depois de um 2xx do `DELETE` daquela data, quando não há mais agendamento; um novo agendamento cria `schedule_id` novo e rascunhos novos |

---

## Tech Decisions (only non-obvious ones)

| Decision | Choice | Rationale |
| -------- | ------ | --------- |
| Onde garantir a regra de não apagar concluído | No servidor, com 409 | O app não enxerga outro aparelho nem dados velhos; a guarda no cliente é só conveniência (AD-005) |
| Como o app obtém as datas agendadas | Campo aditivo `scheduled_dates` em `cycle-trainings` | Uma chamada que o app já faz; `calendar/month` não traz template nem cargas |
| Como saber "concluído no aparelho" | `drafts` com `concluded_version > 0`, por `workout_date` | O rascunho concluído continua guardado até a retenção de 7 dias (TRAIN-23), cobrindo item na fila e já confirmado |
| Confirmação de remoção | `Alert.alert` nativo | O mesmo padrão do diálogo de sair; nada de modal próprio |
| Player | `react-native-youtube-bridge` (`useInlineHtml`, origem padrão do pacote) | Decisão do responsável (player no cartão); o `react-native-youtube-iframe` não reproduziu no aparelho e o `react-native-youtube-bridge` reproduziu num projeto de teste (Expo Go). Sem `youtube-nocookie` (o pacote não expõe `host`) |
| Autoplay | `false`, com `controls: true` | O aluno toca para iniciar; o `autoplay: true` e o `muted: true` do exemplo do responsável eram do teste dele. Constante `PLAYER_VARS` |
| Falha do embed | Mensagem e abrir no navegador | Mantém o vídeo acessível quando o embed é recusado |
| Mock do player nos testes | Arquivo global `tests/setup-youtube.js` registrado em `jest.config.js` | Mesmo padrão do mock do NetInfo; evita repetir `jest.mock` por arquivo |
| Remover sem `scheduled_dates` | Esconder tudo | Antes do deploy do backend não existe guarda; o app nunca chama o `DELETE` às cegas |

> **Project-level decision:** AD-005 (regras que impedem perda de dados valem no servidor; o app só as reflete) será acrescentada a `.specs/STATE.md` quando o design for aprovado.

## Ordem de implantação do backend

O app não consegue detectar um backend que já devolve `scheduled_dates` (T2) mas ainda não recusa o `DELETE` com cargas (T1). Por isso os dois commits do backend são implantados juntos, nunca um sem o outro. Antes dessa implantação o app esconde a lista de datas e o botão (UNSCH-14).
