# password-reset Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.**

---

**Design**: inline abaixo
**Spec**: `.specs/features/password-reset/spec.md`
**Status**: Approved

**Design (inline):** `services/endpoints/auth.ts` ganha `requestPasswordReset(email)` (`POST /auth/forgot-password`, resposta ignorada, erros como `AppApiError`). `features/auth/messages.ts` troca `forgotPassword` por textos do pedido. `features/auth/use-password-reset.ts` é um hook com estado local (função assíncrona simples, AD-002) que valida o e-mail com o esquema do login, guarda a fase (`form`, `sending`, `sent`, `failed`), o texto de erro e o instante da próxima tentativa, e conta os 60 s por segundo. `features/auth/components/forgot-password-form.tsx` é a tela e `src/app/(auth)/forgot-password.tsx` a rota. O login troca o texto de ajuda pelo link.

---

## Test Coverage Matrix

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Endpoint | unit | Rota, corpo e erro como `AppApiError` | `tests/auth/*.test.ts` | `npx jest` |
| Hook e mensagens | unit | Todas as fases, erros e a contagem | `tests/auth/*.test.ts*` | `npx jest` |
| Tela e rota | integration | Texto, acessibilidade e toques por requisito | `tests/auth/*.test.tsx`, `tests/routes/*.test.tsx` | `npx jest` |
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

### T1: Endpoint, textos e hook do pedido

**What**: `requestPasswordReset`, os textos novos de `messages.ts` e `usePasswordReset` com validação, fases, erros e espera de 60 s.
**Where**: `src/services/endpoints/auth.ts`, `src/features/auth/messages.ts`, `src/features/auth/use-password-reset.ts`
**Depends on**: None
**Requirement**: PWRESET-03, PWRESET-04, PWRESET-06, PWRESET-07

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] Gate (full) verde e commit atômico, sem push

**Tests**: unit
**Gate**: full

### T2: Tela, rota e link no login

**What**: `ForgotPasswordForm`, a rota `/forgot-password` e o link "Esqueci minha senha" no login, com os testes existentes atualizados.
**Where**: `src/features/auth/components/`, `src/app/(auth)/forgot-password.tsx`, `login-form.tsx`
**Depends on**: T1
**Requirement**: PWRESET-01, PWRESET-02, PWRESET-05, PWRESET-08, PWRESET-09

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] Gate (full) verde e commit atômico, sem push

**Tests**: integration
**Gate**: full

### T3: Documentação

**What**: CLAUDE.md, rastreabilidade da spec e decisão em STATE.md.
**Where**: `CLAUDE.md`, `.specs`
**Depends on**: T2
**Requirement**: PWRESET-01

**Done when**:

- [x] CLAUDE.md descreve o fluxo de recuperar a senha
- [x] Gate (full) verde e commit atômico, sem push

**Tests**: none
**Gate**: full
