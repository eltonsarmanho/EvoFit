# single-load Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.**

---

**Design**: inline abaixo
**Spec**: `.specs/features/single-load/spec.md`
**Status**: Approved

**Design (inline):** `domain/loads.ts` ganha `stepLoad(text, direction, previous)` (passo de 2,5 kg, limites 0 e 999, uma casa decimal, vírgula) e `previousText(previous)` (um valor ou por extenso). `draft-store.ts` ganha `setAllLoads(exerciseId, text)` (a mesma carga em todas as séries, exposto como `draft.setAllLoads`) e normaliza `initialItem` e `restoredLoads` de um exercício que não é pirâmide para a carga da primeira série (SINGLE-09). `components/set-numbers.tsx` extrai a fileira centralizada de `SetNumber` com a dica, usada pela pirâmide e pelo normal. `components/single-load.tsx` é o layout normal. `SetTable` escolhe `PyramidSets` ou `SingleLoad` e perde `SetRows`. `SetCheck` e a tabela saem.

---

## Test Coverage Matrix

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Domínio | unit | Todos os ramos | `tests/training/*.test.ts` | `npx jest` |
| Rascunho | integration | Normalização e escrita em todas as séries | `tests/training/*.test.ts*` | `npx jest` |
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

### T1: Domínio e rascunho

**What**: `stepLoad`, `previousText`, `setAllLoads` e a normalização de um exercício que não é pirâmide.
**Where**: `src/features/training/domain/loads.ts`, `src/features/training/draft-store.ts`
**Depends on**: None
**Requirement**: SINGLE-03, SINGLE-04, SINGLE-05, SINGLE-08, SINGLE-09

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] Gate (full) verde e commit atômico, sem push

**Tests**: unit, integration
**Gate**: full

### T2: Layout do treino normal

**What**: `SingleLoad` com "−" e "+", fileira `SetNumbers` compartilhada e `SetTable` sem a tabela.
**Where**: `src/features/training/components/`, `exercise-card.tsx`
**Depends on**: T1
**Requirement**: SINGLE-01, SINGLE-02, SINGLE-05, SINGLE-06, SINGLE-07, SINGLE-10

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] A tabela e `SetCheck` saem com seus testes
- [x] Gate (full) verde e commit atômico, sem push

**Tests**: unit, integration
**Gate**: full

### T3: Documentação

**What**: CLAUDE.md e rastreabilidade da spec.
**Where**: `CLAUDE.md`, `.specs`
**Depends on**: T2
**Requirement**: SINGLE-01

**Done when**:

- [ ] CLAUDE.md descreve o treino normal com uma carga
- [ ] Gate (full) verde e commit atômico, sem push

**Tests**: none
**Gate**: full
