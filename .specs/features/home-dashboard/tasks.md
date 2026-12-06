# Aba Início (home-dashboard) — Tasks

**Spec**: `.specs/features/home-dashboard/spec.md`
**Status**: Approved (escopo médio: sem design.md; o desenho está nos "Where" e "What" de cada task)

## Test Coverage Matrix

> Guidelines found: `CLAUDE.md` (typecheck, lint e testes antes de concluir; testes em `tests/`; só tokens de tema), `jest.config.js` (jest-expo, `tests/**/*.test.ts?(x)`).

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Domínio puro (`features/home/domain`) | unit | Tabela por critério, incl. virada de mês, de ano e DST | `tests/home/*.test.ts` | `npx jest tests/home` |
| Hooks (`features/home`) | unit | Cada ramo do spec via `renderHook` com QueryClient novo | `tests/home/*.test.tsx` | `npx jest tests/home` |
| Componentes (`features/home/components`) | component | Texto, acessibilidade e interação por critério | `tests/home/*.test.tsx` | `npx jest tests/home` |
| Rota (`src/app/(tabs)/index.tsx`) | integration | Sair, atualizar, foco, offline, navegação aos destinos | `tests/routes/home.test.tsx` | `npx jest tests/routes` |

## Gate Check Commands

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | Tasks com testes unitários/componente | `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>` |
| Full | Rota e fim | `npm run typecheck && npm run lint && npm test` |

Global rules: a suíte inteira continua verde ao fim de cada task; nenhum teste é apagado ou enfraquecido; sem push; comandos nunca encadeados com `;`; reaproveitar `useDoneDates`, `useCalendarMonth`, `useCycleTrainings`, `StaleLabel`, `OfflineBanner`, `useSignOut`, `localIsoDate`, `addDaysIso`, `longDate` e `Button`; nenhuma cor fixa (só `useTheme`); nada de `exercises/{date}` nem `exercise-executions` na Início (HOME-19).

---

## Execution Plan

### Fase 1: Domínio puro

```
T1 → T2
```

### Fase 2: Dados

```
T2 → T3 → T4
```

### Fase 3: Interface

```
T4 → T5 → T6 → T7 → T8
```

### Fase 4: Documentação

```
T8 → T9
```

---

## Task Breakdown

### T1: Semana e resumo da semana

**What**: `weekDays(today)` devolve os sete dias `YYYY-MM-DD` de domingo a sábado do dia local (calendário, sem passar por UTC); `weekMonths(days)` devolve os meses distintos da semana; `weekSummary({ days, today, scheduled, done })` devolve os sete dias com estado `done` | `scheduled` | `missed` | `today` | `free`, o total de agendados e o de concluídos (`null` quando `done` é `null`). `scheduled` é o conjunto de datas com treino agendado (contagem por dia, nunca duplicada). Um dia de hoje agendado e concluído é `done`; hoje agendado e não concluído é `today`; perdido só no passado.
**Where**: `src/features/home/domain/week.ts`
**Depends on**: None
**Requirement**: HOME-07, HOME-08, HOME-09, HOME-11
**Test file**: tests/home/week.test.ts

**Done when**:

- [ ] Semana de uma quarta, de um domingo e de um sábado; semana que cruza fim de mês, fim de ano e uma mudança de horário
- [ ] Estados `done`, `scheduled`, `missed`, `today`, `free`; `done` nulo vira concluídos nulos e nenhum `done`/`missed`
- [ ] Contagem por dia com duas entradas na mesma data
- [ ] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(home): add the week and its summary`
**Status**: Pending

---

### T2: Estado de hoje, próximo treino e últimos treinos

**What**: `todayState({ today, status, day, done, localConcluded })` devolve `unknown` (leitura do mês carregando ou falha), `scheduled` (com `name` e `resume`, verdadeiro quando o aparelho tem exercício concluído hoje), `concluded` (com `name`) ou `rest`; `done` nulo nunca dá `concluded`, salvo concluído no aparelho. `nextWorkout(cycles, today)` devolve `{ date, name }` do menor dia depois de hoje em `scheduled_dates` (ou `null`). `recentWorkouts(cycles, done, today, limit = 3)` devolve até três `{ date, name }` concluídos, de hoje para trás, com "Treino" quando só o aparelho concluiu; `done` nulo devolve `null` (bloco oculto).
**Where**: `src/features/home/domain/today.ts`, `src/features/home/domain/recent.ts`
**Depends on**: T1
**Requirement**: HOME-01, HOME-04, HOME-06, HOME-12, HOME-13
**Test file**: tests/home/today.test.ts, tests/home/recent.test.ts

**Done when**:

- [ ] Tabela de `todayState`: carregando, falha, descanso, agendado, agendado com concluído só no aparelho (`resume`), concluído pelo servidor, `done` nulo
- [ ] `nextWorkout`: sem ciclos, sem datas futuras, vários treinos, datas hoje ou passadas ignoradas, mesma data repetida
- [ ] `recentWorkouts`: limite, ordem decrescente, futuro nunca, nome do servidor ou "Treino", `done` nulo
- [ ] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(home): add the today state, next workout and recent workouts`
**Status**: Pending

---

### T3: Dia de hoje que acompanha o relógio

**What**: `useToday()` devolve o dia local `YYYY-MM-DD`, recalculado quando o app volta ao primeiro plano (`AppState`) e quando a tela ganha foco (`useIsFocused`), sem timers.
**Where**: `src/features/home/use-today.ts`
**Depends on**: T2
**Requirement**: HOME-16
**Test file**: tests/home/use-today.test.tsx

**Done when**:

- [ ] Valor inicial é hoje; mudar o relógio e voltar ao primeiro plano atualiza; mudar o relógio e ganhar foco atualiza
- [ ] Sem mudança de dia o valor mantém a mesma identidade (sem renderização extra)
- [ ] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(home): follow the clock for the current day`
**Status**: Pending

---

### T4: Hook da Início

**What**: `useHome()` compõe `useToday`, `useCalendarMonth` de cada mês da semana (`weekMonths`), `useCycleTrainings`, `useDoneDates` e o `useLocalConcludedDates`, e devolve `{ today, week, todayCard, next, recent, status por bloco (loading | error | ready), stale (fetchedAt da cópia mais antiga ou null), refresh(), retry() }`. `refresh` recarrega os meses da semana e `cycle-trainings` e só resolve quando todos terminam (sucesso ou falha). `status` do bloco de hoje usa só o mês de hoje; o da semana espera os meses da semana. Ao ganhar foco depois do primeiro foco, invalida `cycle-trainings` e o mês de hoje (como o Diário). Não chama `exercises/{date}`.
**Where**: `src/features/home/use-home.ts`
**Depends on**: T3
**Requirement**: HOME-05, HOME-10, HOME-14, HOME-15, HOME-16, HOME-19
**Test file**: tests/home/use-home.test.tsx

**Done when**:

- [ ] Carregando, erro sem cópia, dado da rede e dado da cópia (`stale` preenchido) por bloco
- [ ] Semana que cruza dois meses pede os dois; semana de um mês só pede um
- [ ] `refresh` recarrega e sempre termina, mesmo com falha; foco invalida só `cycle-trainings` e o mês de hoje
- [ ] Nenhuma chamada a `getDayExercises` nem `getExecutions`
- [ ] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(home): compose the home data from the diary and the cycles`
**Status**: Pending

---

### T5: Cartão de hoje

**What**: `TodayCard` renderiza o estado de `todayCard` e `next`: carregando, erro com "Tentar de novo", `scheduled` ("Treino de hoje", nome, "Começar treino" ou "Continuar treino" → `training/<hoje>`), `concluded` ("Treino de hoje concluído", nome, "Ver no Diário" → `diario/<hoje>`) e `rest` ("Hoje é dia de descanso.", "Próximo treino: …" com `longDate` abreviado, "Ver treinos" → `/treinos`). `Button` existente, título com `accessibilityRole="header"`.
**Where**: `src/features/home/components/today-card.tsx`
**Depends on**: T4
**Requirement**: HOME-02, HOME-03, HOME-04, HOME-05, HOME-06, HOME-18
**Test file**: tests/home/today-card.test.tsx

**Done when**:

- [ ] Cada estado mostra os textos do spec e o destino correto ao tocar (rotas testadas por `router.push`)
- [ ] Carregando e erro nunca afirmam descanso nem conclusão
- [ ] Gate (quick) e commit atômico, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(home): add the card of today's workout`
**Status**: Pending

---

### T6: Cartão da semana

**What**: `WeekCard` mostra "Semana", "{x} de {y} treinos" (ou "{y} treinos agendados" sem conclusão, ou "Nenhum treino agendado esta semana.") e os sete marcadores com letra, estado por forma e cor de tema (não só cor: ícone ou preenchimento) e rótulo de acessibilidade por dia. Carregando e erro com "Tentar de novo".
**Where**: `src/features/home/components/week-card.tsx`
**Depends on**: T5
**Requirement**: HOME-08, HOME-09, HOME-10, HOME-11, HOME-18
**Test file**: tests/home/week-card.test.tsx

**Done when**:

- [ ] Sete marcadores na ordem D S T Q Q S S com rótulo "domingo, 6 de dezembro: treino concluído" e equivalentes
- [ ] Textos de resumo dos três casos; carregando e erro sem números
- [ ] Gate (quick) e commit atômico, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(home): add the week card with a marker per day`
**Status**: Pending

---

### T7: Últimos treinos

**What**: `RecentList` mostra até três itens (dia da semana e data, nome), cada um abrindo `diario/<data>`; "Nenhum treino concluído ainda." quando vazio; não renderiza nada com `recent` nulo.
**Where**: `src/features/home/components/recent-list.tsx`
**Depends on**: T6
**Requirement**: HOME-12, HOME-13, HOME-18
**Test file**: tests/home/recent-list.test.tsx

**Done when**:

- [ ] Itens em ordem, alvo de toque de 44 pt, destino `diario/<data>`
- [ ] Vazio e oculto (nulo)
- [ ] Gate (quick) e commit atômico, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(home): add the list of recent workouts`
**Status**: Pending

---

### T8: Tela Início

**What**: A rota `src/app/(tabs)/index.tsx` renderiza a nova tela: saudação (`greeting`), `OfflineBanner`, `StaleLabel` quando há cópia, `TodayCard`, `WeekCard`, `RecentList` e "Sair" (`useSignOut`) no fim, dentro de `ScrollView` com `RefreshControl` ligado a `refresh`. Remove `HomePlaceholder` (a saudação e o Sair migram) e ajusta os testes que o citam.
**Where**: `src/app/(tabs)/index.tsx`, `src/features/home/components/home-screen.tsx`, `src/features/auth/components/home-placeholder.tsx` (removido)
**Depends on**: T7
**Requirement**: HOME-14, HOME-15, HOME-16, HOME-17, HOME-18, HOME-19
**Test file**: tests/routes/home.test.tsx

**Done when**:

- [ ] "Sair" continua com o portão existente; os testes de AUTH (`root-layout`, saudação) seguem verdes
- [ ] Puxar para atualizar chama `refresh`; foco recarrega; rótulo de cópia e banner offline aparecem e somem
- [ ] Início continua sem barra de navegação (NAV-04) e sem chamada a `exercises/{date}` além do aquecimento do layout das abas
- [ ] Gate (full) e commit atômico, sem push

**Tests**: integration
**Gate**: full
**Commit**: `feat(home): replace the placeholder with the home dashboard`
**Status**: Pending

---

### T9: Documentação

**What**: Atualiza `CLAUDE.md` (status e convenção da Início), `STATE.md` (Handoff) e a rastreabilidade do spec (`Pending` para `Implementing`).
**Where**: `CLAUDE.md`, `.specs/STATE.md`, `.specs/features/home-dashboard/spec.md`
**Depends on**: T8
**Requirement**: HOME-01..19
**Test file**: none (documentação)

**Done when**:

- [ ] Convenção curta da Início no `CLAUDE.md` (fontes, "concluído" igual ao Diário, hoje que acompanha o relógio, "Sair" provisório)
- [ ] Handoff aponta o Verifier de `home-dashboard`
- [ ] Gate (full) e commit atômico, sem push

**Tests**: none
**Gate**: full
**Commit**: `docs(home): record the home dashboard`
**Status**: Pending
