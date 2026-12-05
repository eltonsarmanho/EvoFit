# Diário e Histórico (diary-history) Design

**Spec**: `.specs/features/diary-history/spec.md`
**Status**: Approved

---

## Architecture Overview

Feature só de leitura, sem mudança de backend. A aba **Diário** é uma pilha com a tela do calendário/progressão e a rota do dia. Cada leitura passa por `readThrough` (rede primeiro, cópia no SQLite em falha de rede/5xx), como em `training-execution` (AD-004). As regras de domínio (grade do mês, chip de zona, variação de carga) são funções puras em `domain/`, testáveis sem tela.

```mermaid
graph TD
    TAB[Tab Diário] --> IDX[diario/index: Calendário | Progressão]
    TAB --> DAY[diario/date]
    IDX --> MG[MonthGrid]
    IDX --> PG[ProgressionList]
    MG --> UM[useCalendarMonth]
    MG --> UD[useDoneDates]
    DAY --> DD[DayDetail]
    DD --> UDE[useDayExercises: reuso de training]
    DD --> UEX[useExecutions]
    DD --> UM
    DD --> LD[(drafts: pendente de envio)]
    PG --> UCT[useCycleTrainings: reuso]
    PG --> UP[useProgression: 3 em paralelo]
    UP --> UDE
    UP --> UEX
    UM --> RT[readThrough]
    UEX --> RT
    UCT --> RT
    RT --> API[services/endpoints/diary]
    RT --> RC[(response_cache)]
    DD -- Abrir treino --> TR[training/date]
```

**Abordagem escolhida** (A, entre três):
- **A. Composição no app (escolhida):** reutiliza `exercises/{date}`, `exercise-executions` e `cycle-trainings`; progressão sob demanda, 2 chamadas por sessão concluída. Sem deploy novo; custa chamadas.
- **B. Endpoint agregado no backend (`/diary/history?cycle_id`)**: 1 chamada e cobre ciclos encerrados, mas exige código e deploy no servidor antes de qualquer tela. Fica como evolução se a progressão pesar.
- **C. Detalhe do dia em modal na mesma tela:** descarta a rota (`diario/<date>`), perde o botão voltar do sistema e o rascunho de estado por rota. Rejeitada.

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
| --------- | -------- | ---------- |
| `readThrough`, `Sourced`, `isValidIsoDate`, `canFallBack`/`shouldRetry` (via `useQuery` options) | `src/features/training/queries.ts` | Importados para as leituras novas; o fallback só em rede e 5xx (DIARY-36/37) já está ali. `canFallBack` e `shouldRetry` passam a ser exportados |
| `useDayExercises`, `exercisesCacheKey` | idem | Detalhe do dia e progressão leem o mesmo dia e a mesma cópia (404 → `none`, DIARY-20) |
| `useCycleTrainings` | idem | Aderência e marcas de concluído |
| `useLocalConcludedDates` | `src/features/training/use-local-concluded-dates.ts` | Une as datas concluídas no aparelho (DIARY-06, DIARY-28) |
| `getDrafts`, `buildPayload` | `src/services/local-store/drafts-repo.ts`, `domain/payload.ts` | Carga do rascunho ainda não confirmado (DIARY-19): `loads`/`checked` viram `actual_weight` pelo mesmo formato do envio |
| `StatusBadge` | `src/features/training/components/status-badge.tsx` | Selo "Pendente de envio" |
| `OfflineBanner`, `formatAge`, `formatBrDate`, `localIsoDate` | `src/features/training/components`, `domain/dates.ts` | Aviso offline, "Atualizado há <tempo>", datas locais |
| `getResponse`, `putResponse` | `src/services/local-store/response-cache-repo.ts` | Chaves novas `calendar:YYYY-MM` e `executions:<schedule_id>` sem tabela nova |
| `Button`, tokens, `useTheme` | `src/components/ui`, `src/theme` | Botões e cores; novos tokens de zona |
| `parse` | `src/services/endpoints/parse.ts` | Validação Zod dos dois endpoints novos |

### Integration Points

| System | Integration Method |
| ------ | ------------------ |
| `GET /diary/calendar/month` | `getCalendarMonth(year, month)` com `params`; schema tolerante (campos extras ignorados, `zone_color` descartado) |
| `GET /diary/exercise-executions` | `getExecutions(scheduleId)`; lista validada |
| Tabs (`src/app/(tabs)/_layout.tsx`) | `Tabs.Screen name="diario"` com ícone `CalendarDays` |
| `training/<date>` | Navegação do botão "Abrir treino"; ao voltar a rota foca e recarrega (edge case) |

---

## Components

### Domínio (funções puras) — `src/features/diary/domain/`

- `calendar.ts`
  - `buildMonthGrid(year, month): (number | null)[][]` — semanas dom–sáb, `null` antes do dia 1 e depois do último (DIARY-01, edge de 28–31 dias)
  - `monthLabel(year, month): string` — "Dezembro de 2026" (DIARY-02)
  - `shiftMonth({year, month}, delta)`; `monthWindow(today): {min, max}` e `canGo(view, delta, today)` — 24 antes, 12 depois (DIARY-03)
  - `zoneChip(intensityZone): {label: 'Z0'..'Z5' | 'S/FC'; token: ZoneToken} | null` — enum fechado; outro valor → `null` (DIARY-07)
- `loads.ts`
  - `topLoad(actualWeight): number | null` — maior número de `"40-45kg"`; sem número → `null`
  - `formatVariation(previous, current): string | null` — `+2,5 kg`, `−5 kg`, `igual` (vírgula decimal, sinal com `−` U+2212); `null` se faltar número (DIARY-32)
  - `describeLoad(actualWeight): string` — vazio → "Peso corporal"; formato desconhecido → texto como veio
- `concurrency.ts`
  - `runLimited<T, R>(items, limit, worker, onProgress?): Promise<Settled<R>[]>` — no máximo `limit` workers vivos (DIARY-31)
- `done-dates.ts`
  - `doneDates(cycles, localConcluded): ReadonlySet<string> | null` — `null` quando `scheduled_dates` não veio (DIARY-13, DIARY-29)

### Endpoints — `src/services/endpoints/diary.ts` (acrescentar)

- `calendarMonthSchema`, `CalendarMonth`, `getCalendarMonth(year, month)`
- `executionSchema`, `Execution`, `getExecutions(scheduleId): Promise<Execution[]>`

### Queries — `src/features/diary/queries.ts`

- `diaryKeys`: `calendar(y, m)`, `executions(id)`, `progression(cycleId, templateId)` — só ids e datas (DIARY-26)
- `useCalendarMonth(year, month)` — chave por mês: um mês antigo nunca sobrescreve o atual (DIARY-04); `networkMode: 'always'`; `readThrough('calendar:YYYY-MM')`
- `useExecutions(scheduleId | undefined)` — `enabled` só com o id; `readThrough('executions:<id>')`
- `useDoneDates()` — junta `useCycleTrainings` e `useLocalConcludedDates` via `doneDates`
- `useDayDetail(date)` — compõe `useDayExercises`, `useExecutions`, rascunhos do aparelho e o dia do `useCalendarMonth`; devolve linhas `{exercise, load: {kind: 'registered'|'pending'|'none', text}}`; o HR é opcional e nunca gera erro se o mês não estiver disponível
- `useProgression(dates)` — estado local (não `useQuery`) porque exibe "Carregando sessão X de Y": `runLimited(dates, 3, loadSession)`; cada sessão lê `exercises/{date}` e `exercise-executions` por `readThrough`; falhas ficam em `failed[]`; `retryFailed()` repete só elas (DIARY-33); `source` vira `cache` se qualquer sessão veio da cópia

### Telas e componentes

- `src/app/(tabs)/diario/_layout.tsx` — `Stack` sem cabeçalho
- `src/app/(tabs)/diario/index.tsx` — alternância "Calendário" / "Progressão" (DIARY-27); foco recarrega `cycle-trainings`
- `src/app/(tabs)/diario/[date].tsx` — valida `date` (DIARY-14) e renderiza `DayDetail`; `useFocusEffect` recarrega ao voltar
- `src/features/diary/components/`: `month-header.tsx`, `month-grid.tsx`, `day-cell.tsx` (acessibilidade DIARY-09), `zone-chip.tsx`, `month-summary.tsx`, `day-detail.tsx`, `exercise-load-row.tsx`, `heart-rate-block.tsx`, `progression-list.tsx`, `session-load-list.tsx`, `stale-label.tsx` (extraído do texto de `cycle-list.tsx`: "Atualizado há <tempo>" + "Tentar de novo")

---

## Data Models

### Cópias guardadas (`response_cache`, sem migração)

| Chave | Corpo |
| ----- | ----- |
| `calendar:2026-12` | `CalendarMonth` validado |
| `executions:<schedule_id>` | `Execution[]` |
| `exercises:<date>`, `cycle-trainings` | já existentes |

### Tokens de zona (`src/theme/tokens.ts`)

`zone0..zone5` nas paletas clara e escura (ThemeColors). O chip usa fundo `surfaceMuted`, **borda** na cor da zona e texto `text`, para o contraste não depender da cor da zona; o texto `Z3` carrega a informação (DIARY-08).

### Execução (parse)

```typescript
type Execution = {
  id: number;
  schedule_id: number;
  exercise_id: number;
  actual_weight: string | null;
  sets_completed: number | null;
};
```

---

## Error Handling Strategy

| Cenário | Tratamento | Impacto no usuário |
| ------- | ---------- | ------------------ |
| Mês falha sem cópia | Painel de erro no lugar da grade, cabeçalho e botões de mês mantidos | "Não foi possível carregar o mês. Tente de novo." + botão |
| `cycle-trainings` falha ou sem `scheduled_dates` | `doneDates` devolve `null` | Grade sem checks, sem mensagem (DIARY-13) |
| `exercise-executions` falha, exercícios ok | Lista sem rótulo de carga + aviso | "Não foi possível carregar as cargas registradas." (DIARY-24) |
| 404, vazio ou resposta inválida do dia | `none` | "Nenhum treino agendado para este dia." |
| Sessão da progressão falha | Fica em `failed[]`; as outras seguem | "Não foi possível carregar N sessões." + retry parcial |
| 4xx | Sem cópia (só rede e 5xx caem) | Erro da leitura |
| Cópia inválida | `safeParse` falha → ignorada | Como sem cópia |

---

## Risks & Concerns

| Risco | Mitigação |
| ----- | --------- |
| `readThrough`, `canFallBack` e `shouldRetry` moram em `features/training`; `diary` passa a importá-los (acoplamento entre features) | Exportar os três de `training/queries.ts` agora; mover para `src/services/` só se uma terceira feature precisar (`home-dashboard`) |
| A progressão custa 2 chamadas por sessão e pode ser lenta com ciclos longos | Só ao abrir o treino, só datas concluídas, 3 em paralelo, cada leitura vira cópia; endpoint agregado (abordagem B) fica como evolução |
| `exercises/{date}` devolve `weight` sugerido; usá-lo como registrado enganaria o aluno | Carga registrada vem só de `exercise-executions` ou rascunho; teste explícito de que `weight` não aparece (DIARY-18) |
| Marca de "concluído" só existe depois do deploy do backend de `training-adjustments` | `doneDates` → `null` esconde a marca e a progressão mostra a mensagem de DIARY-29; item no runbook já exige os dois commits juntos |
| O servidor devolve cor em hex (`zone_color`) | Descartada no schema; chip só com tokens do tema |
| Mês de grade nova a cada render (42 células) | Funções puras memoizadas por `(year, month)`; custo baixo |
| `useLocalConcludedDates` conta datas de qualquer agendamento, não só de ciclo ativo | Aceito: o aparelho só tem rascunhos de treinos que o aluno concluiu, e o rascunho confirmado é limpo por TRAIN-23 |

---

## Tech Decisions (só o que foge do óbvio)

| Decisão | Escolha | Racional |
| ------- | ------- | -------- |
| Progressão com estado local em vez de `useQuery` | `useProgression` próprio | Precisa de progresso por sessão, retry parcial e limite de concorrência, que `useQuery` por sessão não dá sem coordenação |
| Chip de zona com borda colorida | Fundo neutro, texto do tema | Contraste garantido nos dois temas sem calcular cor sobre cor |
| Sem novo AD | Conforma AD-004 e AD-005 | Leitura, sem ação destrutiva |
