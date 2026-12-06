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
      VL --> VP[VideoPlayer: react-native-youtube-iframe]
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
| YouTube | Só `www.youtube.com` (página local do pacote, `iframe_api`, embed `www.youtube.com/embed/<id>`), dentro de um `WebView` |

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
  - `isAllowedPlayerRequest({ url, isTopFrame }, id): boolean` - aceita `about:blank`, `about:srcdoc`, a página do player (`PLAYER_BASE_URL/`, exata, só no quadro principal) e o embed `https://www.youtube.com/embed/<id>` do próprio vídeo **em qualquer quadro, também quando `isTopFrame` vem `true`** (VID-10). Nada mais.
  - `PLAYER_BASE_URL = https://com.evofit.app` (identificador reverse-DNS do app, público; o HTML é local e o WebView não busca esse endereço). Decisão pendente: o app não tem bundle id nem `package` em `app.json`; quando existirem, igualar a constante a eles (esta correção não mexe em `app.json`).
  - `PlayerFailure = { reason, code }` e as funções que o descrevem: `code` é o número do YouTube (`2`, `5`, `100`, `101/150`) ou `null`; `reason` é `identification` para o erro sem nome do pacote (152/153 provável), `player`, `timeout`, `http` ou `webview` (VID-07).
- **Dependencies**: nenhuma (funções puras).
- **Reuses**: a lógica de extração de ID da web (`VideoReference.tsx`), reescrita com testes.

### `VideoPlayer` e `VideoLinks`

- **Purpose**: Mostrar o player dentro do cartão e controlar abrir e fechar (VID-02 a VID-08).
- **Location**: `src/features/training/components/video-player.tsx`, `video-links.tsx`
- **Interfaces**:
  - `VideoPlayer({ id, onFailure(failure: PlayerFailure) })` - `react-native-youtube-iframe` com `videoId={id}`, `useLocalHTML`, `baseUrlOverride={PLAYER_BASE_URL}`; `webViewProps` traz `originWhitelist: ['*']` (lista mais estreita faz o WebView abrir a URL excluída em `Linking.openURL` antes do filtro, VID-10), `onShouldStartLoadWithRequest` (`isAllowedPlayerRequest`), `onError`/`onHttpError`, sem acesso a arquivos, sem janelas extras, `mixedContentMode='never'`. `onError` do player, os erros do WebView e 20 s sem `onReady` chamam `onFailure` com o motivo; só em `__DEV__` cada falha vira uma linha `console.warn` `[video] erro <código|undefined|timeout|http <status>|webview>` (nunca endereço, id, token ou carga). Qualquer `onError` do player, inclusive `undefined` (152/153 provável) e 101/150, vai ao fallback na hora, sem os 20 s. Caixa 16:9.
  - `VideoLinks({ urls, active })` - estado `{ openIndex: number | null; failure: PlayerFailure | null }`. Toque em "Ver vídeo": offline mostra "Vídeo precisa de internet.", online abre o player daquele índice (substitui o anterior). Toque em "Fechar vídeo" fecha. `active === false` fecha e desmonta o player (VID-04). Falha mostra "Não foi possível carregar o vídeo (código N)." (ou "sem código") e "Abrir vídeo" (navegador). Endereço `external` mostra "Abrir vídeo" (navegador) via `expo-web-browser`, como hoje.
- **Dependencies**: `react-native-youtube-iframe` (nova, sobre `react-native-webview`), `expo-web-browser`, `isOnline`, tema.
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

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
| ------- | -------------------- | ------ | ---------- |
| O `DELETE` atual apaga agendamento e cargas em cascata sem guarda (`cascade='all, delete-orphan'`) | backend `api/routes/diary.py:404`, `db/models.py:317` | Perda de histórico do aluno por qualquer cliente | UNSCH-01 no servidor; o app só chama depois das duas checagens; teste de regressão no backend |
| O app pode ter `scheduled_dates` velho (cópia guardada) e deixar a remoção aparecer para um dia já concluído em outro aparelho | `src/features/training/queries.ts:129` | Tentativa de remover um dia concluído | O servidor responde 409 (UNSCH-10) e a lista recarrega; remover exige conexão |
| O embed do YouTube pode recusar a reprodução dentro de WebView sem origem ou referer (erro de incorporação) | `src/features/training/components/video-player.tsx` (novo) | Player abre mas não toca | **Ocorreu** no aparelho (Expo Go): o `uri` direto para o embed não tocou, provavelmente por falta de origem/Referer (erro 153). Corrigido com `react-native-youtube-iframe` e página local (T20 a T22), mas também não tocou com `baseUrl` `https://www.youtube.com`. Hipótese seguinte (T25 a T27, sem teste no aparelho): o YouTube identifica o app pelo Referer/origem e espera um identificador do app (erro 153 sem identificação; 152/153 chegam ao `onError` como `undefined`); `baseUrl` `https://com.evofit.app`, código de erro visível ao aluno e linha `[video]` em `__DEV__` para o diagnóstico. A reprodução continua só confirmável no aparelho; a falha cai em VID-07 com o botão para o navegador |
| `onShouldStartLoadWithRequest` bloqueia por URL e o player pode navegar por endereços próprios do YouTube | `video-player.tsx` (novo) | Vídeo para de carregar | Permitir só `about:blank`, `about:srcdoc`, a página do player e o embed daquele ID, por `isAllowedPlayerRequest`. **Corrigido (T26):** o Android entrega `isTopFrame` sempre `true` (react-native-webview 14.0.1, `TopShouldStartLoadWithRequestEvent.kt:18`) e o iOS usa `URL == mainDocumentURL`, então o embed pode chegar como quadro principal e era bloqueado; passou a valer em qualquer quadro, mas só com o id do vídeo aberto |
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
| Player | `react-native-youtube-iframe` (`useLocalHTML`, `baseUrlOverride` `https://com.evofit.app`) | Decisão do responsável (player no cartão); o `uri` direto do embed falhou no aparelho. O padrão do pacote usa uma página em `lonelycpp.github.io` (terceiro), desligada. Sem `youtube-nocookie` (o pacote não expõe `host`) |
| Origem da página do player (decisão pendente) | `PLAYER_BASE_URL = https://com.evofit.app`, constante única | Identificador reverse-DNS público do app; o app não tem bundle id nem `package` em `app.json`. Definir os identificadores de loja é decisão do responsável e fora desta correção; depois, igualar a constante a eles |
| Falha do embed | Mensagem e abrir no navegador | Mantém o vídeo acessível quando o embed é recusado |
| Mock do player nos testes | Arquivo global `tests/setup-youtube.js` registrado em `jest.config.js` | Mesmo padrão do mock do NetInfo; evita repetir `jest.mock` por arquivo |
| Remover sem `scheduled_dates` | Esconder tudo | Antes do deploy do backend não existe guarda; o app nunca chama o `DELETE` às cegas |

> **Project-level decision:** AD-005 (regras que impedem perda de dados valem no servidor; o app só as reflete) será acrescentada a `.specs/STATE.md` quando o design for aprovado.

## Ordem de implantação do backend

O app não consegue detectar um backend que já devolve `scheduled_dates` (T2) mas ainda não recusa o `DELETE` com cargas (T1). Por isso os dois commits do backend são implantados juntos, nunca um sem o outro. Antes dessa implantação o app esconde a lista de datas e o botão (UNSCH-14).
