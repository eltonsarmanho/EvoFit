# Barra de navegação das telas empilhadas (navigation-ux) — Tasks

**Spec**: `.specs/features/navigation-ux/spec.md`
**Status**: Approved (escopo médio: sem design.md)

## Test Coverage Matrix

> Guidelines found: `CLAUDE.md` (typecheck, lint e testes antes de concluir; testes em `tests/`; só tokens de tema), `jest.config.js` (jest-expo, `tests/**/*.test.ts?(x)`).

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Componente de navegação (`src/components/navigation`) | component | Barra visível, título, tokens claro/escuro, botão sem histórico por plataforma, voltar nativo com histórico | `tests/ui/*.test.tsx` | `npx jest tests/ui` |
| Rotas empilhadas (`src/app/**`) | integration | Título por estado, botão sem histórico leva ao pai, sem "Voltar" no corpo | `tests/routes/*.test.tsx` | `npx jest tests/routes` |

## Gate Check Commands

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | Tasks com testes de componente | `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>` |
| Full | Rotas e fim | `npm run typecheck && npm run lint && npm test` |

Global rules: a suíte inteira continua verde ao fim de cada task; nenhum teste é apagado ou enfraquecido; sem push; comandos nunca encadeados com `;`.

---

## Execution Plan

### Fase 1: Tudo em ordem

```
T1 → T2 → T3 → T4 → T5 → T6
```

---

## Task Breakdown

### T1: Barra nativa compartilhada

**What**: `StackHeader` (`<Stack.Screen options>` com `headerShown`, título, tokens, gesto, `headerBackTitle` opcional e o botão sem histórico) e `goUp(parent)`.
**Where**: `src/components/navigation/stack-header.tsx`, `tests/support/stack-header.ts`
**Depends on**: None
**Requirement**: NAV-05, NAV-06, NAV-10, NAV-20, NAV-21
**Test file**: tests/ui/stack-header.test.tsx

**Done when**:

- [ ] Aberta sem histórico: barra visível com o título e botão "Voltar" que faz `replace` para o pai; iOS com texto "Voltar", Android sem texto; alvo ≥44
- [ ] Com histórico: nenhum botão próprio à esquerda
- [ ] Cores dos tokens claro e escuro; `fullScreenGestureEnabled` falso e `gestureEnabled` não desligado
- [ ] Gate (quick) e commit atômico, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(nav): add the native stack header for pushed screens`
**Status**: Pending

---

### T2: Barra na execução do treino

**What**: `training/[date]` usa `StackHeader` (título `training_type` ou "Treino", pai `/`, voltar "Voltar"); sai o cabeçalho do nome e os "Voltar" do corpo; `SafeAreaView` sem `top`.
**Where**: `src/app/training/[date].tsx`
**Depends on**: T1
**Requirement**: NAV-01, NAV-07, NAV-11, NAV-12, NAV-16, NAV-17, NAV-19, NAV-22, NAV-23
**Test file**: tests/routes/training-route.test.tsx

**Done when**:

- [ ] Título por estado (pronto, carregando, erro), botão sem histórico leva a `/` sem diálogo, nenhum "Voltar" no corpo (erro e concluído)
- [ ] Gate (full) e commit atômico, sem push

**Tests**: integration
**Gate**: full
**Commit**: `feat(training): show the native bar on the workout screen`
**Status**: Pending

---

### T3: Barra no dia do Diário

**What**: `diario/[date]` usa `StackHeader` ("Dia", pai `/diario`); sai o "Voltar" do fim; raiz da stack com título "Diário"; `SafeAreaView` sem `top`.
**Where**: `src/app/(tabs)/diario/[date].tsx`, `src/app/(tabs)/diario/_layout.tsx`
**Depends on**: T2
**Requirement**: NAV-02, NAV-08, NAV-13, NAV-16, NAV-19, NAV-23
**Test file**: tests/routes/diario-date.test.tsx

**Done when**:

- [ ] Os testes do "Voltar" do corpo passam a tocar o da barra (mudança deliberada): sem histórico vai a `/diario`; vindo da raiz, só o voltar nativo
- [ ] Gate (full) e commit atômico, sem push

**Tests**: integration
**Gate**: full
**Commit**: `feat(diary): show the native bar on the day screen`
**Status**: Pending

---

### T4: Barra no detalhe do treino

**What**: `treinos/[cycleId]/[templateId]` usa `StackHeader` (nome ou "Treino", pai `/treinos`); sai o nome do corpo do `TrainingDetail` e o "Voltar" dos avisos; raiz da stack com título "Treinos"; `SafeAreaView` sem `top`.
**Where**: `src/app/(tabs)/treinos/[cycleId]/[templateId].tsx`, `src/app/(tabs)/treinos/_layout.tsx`, `src/features/training/components/training-detail.tsx`
**Depends on**: T3
**Requirement**: NAV-03, NAV-09, NAV-14, NAV-15, NAV-16, NAV-18, NAV-19, NAV-23
**Test file**: tests/routes/treinos-detail.test.tsx, tests/training/training-detail.test.tsx

**Done when**:

- [ ] Título por estado (pronto, carregando, erro, não encontrado), botão sem histórico vai a `/treinos`, corpo sem nome e sem "Voltar"
- [ ] Gate (full) e commit atômico, sem push

**Tests**: integration
**Gate**: full
**Commit**: `feat(training): show the native bar on the training detail`
**Status**: Pending

---

### T5: Telas raiz sem barra

**What**: Teste de regressão: Início, Treinos, Diário e login sem barra de stack.
**Where**: `tests/routes/stack-roots.test.tsx`
**Depends on**: T4
**Requirement**: NAV-04
**Test file**: tests/routes/stack-roots.test.tsx

**Done when**:

- [ ] As quatro telas raiz renderizam sem barra visível
- [ ] Gate (full) e commit atômico, sem push

**Tests**: integration
**Gate**: full
**Commit**: `test(nav): keep the tab roots and the login without a bar`
**Status**: Pending

---

### T6: Documentação

**What**: `CLAUDE.md` (navegação das telas empilhadas) e Handoff do `.specs/STATE.md`.
**Where**: `CLAUDE.md`, `.specs/STATE.md`
**Depends on**: T5
**Requirement**: NAV-01, NAV-06
**Test file**: none

**Done when**:

- [ ] CLAUDE.md e Handoff atualizados
- [ ] Gate (full) e commit atômico, sem push

**Tests**: none
**Gate**: full
**Commit**: `docs(nav): record the stack navigation bar`
**Status**: Pending
