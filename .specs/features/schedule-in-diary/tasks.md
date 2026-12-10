# schedule-in-diary Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.**

---

**Design**: inline abaixo
**Spec**: `.specs/features/schedule-in-diary/spec.md`
**Status**: Approved

**Design (inline):** Servidor: `cycle-trainings` ganha `exercises` por treino (nome, grupo, séries, repetições, na ordem). App: `cycleTrainingSchema` aceita `exercises` opcional. `TrainingDetail` só mostra a estrutura e `CycleList` só abre o detalhe. Saem `DayPicker`, `ScheduledDates`, `occupancy`, `useAvailableTrainings` e o endpoint `available-trainings` do app. O Diário ganha `ScheduleDay` (`features/diary/components/schedule-day.tsx`) e `useDayScheduling` (`features/diary/use-day-scheduling.ts`), que reusam `useScheduleTraining` e `useCycleTrainings`. Depois de agendar, o dia, o mês e a lista de ciclos recarregam como na remoção.

---

## Test Coverage Matrix

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Servidor | unit | O campo novo em `cycle-trainings` | repositório do servidor | pytest |
| Domínio, esquemas e hooks do app | unit | Todos os ramos | `tests/**/*.test.ts?(x)` | `npx jest` |
| Componentes e rotas | integration | Texto, acessibilidade e toques por requisito | `tests/**/*.test.tsx` | `npx jest` |
| Documentação | none | Sem teste | - | - |

## Gate Check Commands

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Server | Tarefa do servidor | pytest completo com banco em memória |
| Full | Tarefas do app | `npm run typecheck && npm run lint && npm test` |

Nada é enviado ao GitHub. A publicação no servidor só segue a autorização do responsável.

---

## Execution Plan

### Fase 1

```
T1 → T2 → T3 → T4
```

---

## Task Breakdown

### T1: Estrutura do treino no servidor

**What**: `exercises` em cada treino de `cycle-trainings`.
**Where**: servidor
**Depends on**: None
**Requirement**: SCHD-03

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] Gate (server) verde e commit atômico, sem push

**Tests**: unit
**Gate**: server

### T2: Treinos só mostra a estrutura

**What**: `TrainingDetail` com os exercícios, `CycleList` sem agendamento, fim do seletor de dias e de `available-trainings` no app.
**Where**: `src/features/training`, `src/app/(tabs)/treinos`, `src/services/endpoints/diary.ts`
**Depends on**: T1
**Requirement**: SCHD-01, SCHD-02, SCHD-03, SCHD-04, SCHD-05, SCHD-06

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] Gate (full) verde e commit atômico, sem push

**Tests**: unit, integration
**Gate**: full

### T3: Agendar no Diário

**What**: `ScheduleDay` e `useDayScheduling` no dia vazio do Diário, com a recarga do dia e do mês.
**Where**: `src/features/diary`, `src/app/(tabs)/diario`, `src/features/training/use-schedule.ts`
**Depends on**: T2
**Requirement**: SCHD-10, SCHD-11, SCHD-12, SCHD-13, SCHD-14, SCHD-15, SCHD-16, SCHD-17, SCHD-18, SCHD-19, SCHD-20

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] Gate (full) verde e commit atômico, sem push

**Tests**: unit, integration
**Gate**: full

### T4: Documentação

**What**: CLAUDE.md e rastreabilidade do spec.
**Where**: `CLAUDE.md`, `.specs`
**Depends on**: T3
**Requirement**: SCHD-01

**Done when**:

- [ ] CLAUDE.md descreve Treinos e o agendamento no Diário
- [ ] Gate (full) verde e commit atômico, sem push

**Tests**: none
**Gate**: full
