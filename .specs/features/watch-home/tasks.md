# watch-home Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.**

---

**Design**: inline abaixo
**Spec**: `.specs/features/watch-home/spec.md`
**Status**: Approved

**Design (inline):** `features/watches/domain.ts` tem `watchesView(garmin, polar)` (conectado = Garmin com credenciais, Polar autorizado) e `features/watches/copy.ts` os textos. `garmin/sync.ts` ganha `dropGarmin(client)` e `profile/polar.ts` ganha `dropPolar(userId, client)`, ambos devolvem `none`, `dropped` ou `failed` depois de ler o estado do outro. `connectPolar` chama `dropGarmin` depois que o servidor confirma e guarda o resultado em `link` (`otherStays`). `GarminScreen` chama `dropPolar` em `onConnected`. `features/watches/components/watch-notice.tsx` é o aviso "Só um relógio fica conectado". `features/home/components/watches-card.tsx` faz o Início e `features/watches/components/watches-screen.tsx` com a rota `src/app/relogios.tsx` fazem a escolha. O Perfil perde a seção.

---

## Test Coverage Matrix

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Domínio | unit | Todos os ramos de `watchesView` | `tests/watches/*.test.ts` | `npx jest` |
| Troca de relógio | integration | Ordem, falha e cancelamento | `tests/watches/*.test.ts*` | `npx jest` |
| Telas e cartões | integration | Texto, acessibilidade e toques por requisito | `tests/watches/*.test.tsx`, `tests/auth/home-screen.test.tsx`, `tests/profile/*.test.tsx` | `npx jest` |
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
T1 → T2 → T3 → T4
```

---

## Task Breakdown

### T1: Domínio e troca de relógio

**What**: `watchesView`, os textos, `dropGarmin`, `dropPolar` e a troca depois de conectar o Polar.
**Where**: `src/features/watches/`, `src/features/garmin/sync.ts`, `src/features/profile/polar.ts`
**Depends on**: None
**Requirement**: WATCH-01, WATCH-02, WATCH-03, WATCH-08, WATCH-09, WATCH-10

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] Gate (full) verde e commit atômico, sem push

**Tests**: unit, integration
**Gate**: full

### T2: Início e tela de escolha

**What**: `WatchesCard` no Início, a rota `/relogios`, o aviso nas telas do Garmin e do Polar, a troca ao conectar o Garmin e o voltar das duas telas ao Início.
**Where**: `src/features/home/`, `src/features/watches/`, `src/app/`, `garmin-screen.tsx`, `polar-screen.tsx`
**Depends on**: T1
**Requirement**: WATCH-01, WATCH-02, WATCH-03, WATCH-04, WATCH-05, WATCH-06, WATCH-07, WATCH-08, WATCH-09, WATCH-11, WATCH-13

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] Gate (full) verde e commit atômico, sem push

**Tests**: integration
**Gate**: full

### T3: Perfil sem relógios

**What**: tirar "Meus relógios" do Perfil e a leitura dos estados do puxar para atualizar, com os testes existentes atualizados.
**Where**: `src/features/profile/components/profile-screen.tsx`, `tests/profile`
**Depends on**: T2
**Requirement**: WATCH-12

**Done when**:

- [ ] Os requisitos da tarefa têm teste que confere o resultado da spec
- [ ] Gate (full) verde e commit atômico, sem push

**Tests**: integration
**Gate**: full

### T4: Documentação

**What**: CLAUDE.md, rastreabilidade da spec e decisão em STATE.md.
**Where**: `CLAUDE.md`, `.specs`
**Depends on**: T3
**Requirement**: WATCH-01

**Done when**:

- [ ] CLAUDE.md descreve os relógios no Início e a regra de um por vez
- [ ] Gate (full) verde e commit atômico, sem push

**Tests**: none
**Gate**: full
