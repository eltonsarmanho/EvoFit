# free-training Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.**

---

**Design**: `.specs/features/free-training/design.md`
**Spec**: `.specs/features/free-training/spec.md`
**Status**: Approved

---

## Test Coverage Matrix

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Servidor | unit | Cada regra e recusa da spec | repositório do servidor | pytest |
| Domínio, esquemas e hooks do app | unit | Todos os ramos | `tests/**/*.test.ts?(x)` | `npx jest` |
| Componentes e rotas | integration | Texto, acessibilidade e toques por requisito | `tests/**/*.test.tsx` | `npx jest` |
| Documentação | none | Sem teste | - | - |

## Gate Check Commands

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Server | Tarefas do servidor | pytest completo com banco em memória |
| Full | Tarefas do app | `npm run typecheck && npm run lint && npm test` |

Nada é publicado nem enviado ao GitHub nestas tarefas.

---

## Execution Plan

### Fase 1

```
T1 → T2 → T3 → T4 → T5 → T6 → T7
```

---

## Task Breakdown

### T1: Treino Livre e tabela no servidor

**What**: Serviço, modelo, migração e listas do professor sem o nível 0.
**Where**: servidor
**Depends on**: None
**Requirement**: FREE-04, FREE-20

**Done when**:

- [ ] Os requisitos da tarefa têm teste que confere o resultado da spec
- [ ] Gate (server) verde e commit atômico, sem push

**Tests**: unit
**Gate**: server
**Commit**: `feat(free-training): add the free workout template and record table`

---

### T2: Rotas do Treino Livre

**What**: Ciclos, agendamento, leitura do dia e gravação do registro.
**Where**: servidor
**Depends on**: T1
**Requirement**: FREE-02, FREE-09, FREE-11, FREE-15, FREE-17, FREE-18

**Done when**:

- [ ] Os requisitos da tarefa têm teste que confere o resultado da spec
- [ ] Gate (server) verde e commit atômico, sem push

**Tests**: unit
**Gate**: server
**Commit**: `feat(free-training): schedule and record the free workout`

---

### T3: Dados do app

**What**: Esquemas, envio pela fila e lista de atividades.
**Where**: `src/services/endpoints/diary.ts`
**Depends on**: T2
**Requirement**: FREE-04, FREE-06, FREE-10

**Done when**:

- [ ] Os requisitos da tarefa têm teste que confere o resultado da spec
- [ ] Gate (full) verde e commit atômico, sem push

**Tests**: unit
**Gate**: full
**Commit**: `feat(free-training): read and send the free workout`

---

### T4: Cartões e detalhe

**What**: Treino Livre sem nível nem contagem, fora da Progressão.
**Where**: `src/features/training/components/cycle-list.tsx`
**Depends on**: T3
**Requirement**: FREE-01, FREE-02, FREE-03, FREE-16

**Done when**:

- [ ] Os requisitos da tarefa têm teste que confere o resultado da spec
- [ ] Gate (full) verde e commit atômico, sem push

**Tests**: integration
**Gate**: full
**Commit**: `feat(free-training): list the free workout in every cycle`

---

### T5: Tela de registro

**What**: Atividades, duração, esforço, texto, confirmação e correção.
**Where**: `src/features/free-training`
**Depends on**: T4
**Requirement**: FREE-05, FREE-06, FREE-07, FREE-08, FREE-09, FREE-10, FREE-11, FREE-12, FREE-19

**Done when**:

- [ ] Os requisitos da tarefa têm teste que confere o resultado da spec
- [ ] Gate (full) verde e commit atômico, sem push

**Tests**: integration
**Gate**: full
**Commit**: `feat(free-training): record what was done`

---

### T6: Diário e Início

**What**: Resumo do dia e marcadores.
**Where**: `src/features/diary/components`
**Depends on**: T5
**Requirement**: FREE-13, FREE-14, FREE-15

**Done when**:

- [ ] Os requisitos da tarefa têm teste que confere o resultado da spec
- [ ] Gate (full) verde e commit atômico, sem push

**Tests**: integration
**Gate**: full
**Commit**: `feat(free-training): show the free workout in the diary`

---

### T7: Documentação

**What**: CLAUDE.md e rastreabilidade.
**Where**: `CLAUDE.md`
**Depends on**: T6
**Requirement**: FREE-01

**Done when**:

- [ ] Os requisitos da tarefa têm teste que confere o resultado da spec
- [ ] Gate (full) verde e commit atômico, sem push

**Tests**: none
**Gate**: full
**Commit**: `docs(free-training): describe the free workout`

---
