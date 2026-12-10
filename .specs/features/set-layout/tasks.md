# set-layout Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.**

---

**Design**: inline abaixo
**Spec**: `.specs/features/set-layout/spec.md`
**Status**: Approved

**Design (inline):** `SetTable` perde a coluna e o texto "Reps" (o domínio `repsOfSet` fica, usado por outros pontos se houver, senão sai). `SetTable` escolhe o layout pelo `isPyramid(exercise.planned_reps)`: tabela para o normal e `PyramidSets` (`components/pyramid-sets.tsx`) para a pirâmide, com campos "Carga da repetição N (kg)" e a fileira de `SetNumber` (`components/set-number.tsx`, botão numerado com marca no canto). `describeDetails` (`domain/details.ts`) tira o rótulo "Obs:" só na exibição, e `parseRestSeconds` continua lendo o texto original.

---

## Test Coverage Matrix

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Domínio | unit | Todos os ramos | `tests/training/*.test.ts` | `npx jest` |
| Componentes e cartão | integration | Texto, acessibilidade e toques por requisito | `tests/training/*.test.tsx` | `npx jest` |
| Documentação | none | Sem teste | - | - |

## Gate Check Commands

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Full | Todas as tarefas | `npm run typecheck && npm run lint && npm test` |

Nada é enviado ao GitHub.

---

## Execution Plan

### Fase 1

```
T1 → T2 → T3
```

---

## Task Breakdown

### T1: Treino normal sem Reps e prescrição sem "Obs:"

**What**: tira a coluna "Reps" do treino normal e o rótulo "Obs:" da linha de detalhes.
**Where**: `src/features/training/components/set-table.tsx`, `exercise-card.tsx`, `domain/details.ts`
**Depends on**: None
**Requirement**: SETLAY-01, SETLAY-02, SETLAY-20, SETLAY-21

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] Gate (full) verde e commit atômico, sem push

**Tests**: unit, integration
**Gate**: full

### T2: Layout da pirâmide

**What**: campos "Carga da repetição N (kg)" e fileira de botões numerados centralizada.
**Where**: `src/features/training/components/`
**Depends on**: T1
**Requirement**: SETLAY-10, SETLAY-11, SETLAY-12, SETLAY-13, SETLAY-14, SETLAY-15, SETLAY-16, SETLAY-17

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] Gate (full) verde e commit atômico, sem push

**Tests**: unit, integration
**Gate**: full

### T3: Documentação

**What**: CLAUDE.md e rastreabilidade do spec.
**Where**: `CLAUDE.md`, `.specs`
**Depends on**: T2
**Requirement**: SETLAY-01

**Done when**:

- [x] CLAUDE.md descreve os dois layouts e o texto sem "Obs:"
- [x] Gate (full) verde e commit atômico, sem push

**Tests**: none
**Gate**: full
