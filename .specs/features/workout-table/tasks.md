# workout-table Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.**

---

**Design**: inline abaixo
**Spec**: `.specs/features/workout-table/spec.md`
**Status**: Approved

**Design (inline):** `loadEntryCount` passa a ser `setCount`. `domain/loads.ts` ganha `repsOfSet`, `resolveLoads` e `loadText` e perde `stepLoad`. `buildPayload` resolve as linhas vazias e envia valor único (não pirâmide e todas iguais) ou a lista unida por `-`. `draft-store` perde `stepLoad` e expande a carga única de um rascunho antigo (SETROW-12). `SetTable` substitui `LoadEntry` e a fileira de `SetCheck`, que passa a mostrar só a marca. Descanso: `useRestTimer.extend` soma 15 s ao instante final e `RestTimer` mostra `mm:ss`. Vídeo: `VideoLinks` vira a área 16:9 e vai para o topo do cartão. Sem endpoint, tabela ou token novo.

---

## Test Coverage Matrix

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Domínio e rascunho | unit | Todos os ramos | `tests/training/*.test.ts` | `npx jest` |
| Componentes e rotas | integration | Texto, acessibilidade e toques por requisito | `tests/**/*.test.tsx` | `npx jest` |
| Documentação | none | Sem teste | - | - |

## Gate Check Commands

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Full | Toda tarefa | `npm run typecheck && npm run lint && npm test` |

Nada é publicado nem enviado ao GitHub nestas tarefas.

---

## Execution Plan

### Fase 1

```
T1 → T2 → T3 → T4
```

---

## Task Breakdown

### T1: Séries em linhas

**What**: Domínio, rascunho, `SetTable` e cartão com uma linha por série.
**Where**: `src/features/training`
**Depends on**: None
**Requirement**: SETROW-01, SETROW-02, SETROW-03, SETROW-04, SETROW-05, SETROW-06, SETROW-07, SETROW-08, SETROW-09, SETROW-10, SETROW-11, SETROW-12, SETROW-13, SETROW-14

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] Gate (full) verde e commit atômico, sem push

**Tests**: unit, integration
**Gate**: full

### T2: Descanso com mm:ss e +15 s

**What**: `RestTimer` em minutos e segundos, "+15 s" e anúncio sem repetir o início.
**Where**: `src/features/training`
**Depends on**: T1
**Requirement**: SETROW-30, SETROW-31, SETROW-32, SETROW-33, SETROW-34, SETROW-35

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] Gate (full) verde e commit atômico, sem push

**Tests**: unit, integration
**Gate**: full

### T3: Vídeo no topo

**What**: Área 16:9 do vídeo como primeiro elemento do cartão.
**Where**: `src/features/training`
**Depends on**: T2
**Requirement**: SETROW-20, SETROW-21, SETROW-22, SETROW-23

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] Gate (full) verde e commit atômico, sem push

**Tests**: integration
**Gate**: full

### T4: Documentação

**What**: CLAUDE.md e rastreabilidade do spec.
**Where**: `CLAUDE.md`, `.specs`
**Depends on**: T3
**Requirement**: SETROW-01

**Done when**:

- [ ] CLAUDE.md descreve o cartão novo
- [ ] Gate (full) verde e commit atômico, sem push

**Tests**: none
**Gate**: full
