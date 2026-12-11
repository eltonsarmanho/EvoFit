# visual-identity Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.**

---

**Design**: inline abaixo
**Spec**: `.specs/features/visual-identity/spec.md`
**Status**: Approved

**Design (inline):** `src/theme/tokens.ts` recebe as cores do design system (nomes do app, mais `link` e `onSuccess`) e `fonts` e `typography` na escala mobile. `src/theme/fonts.ts` importa só os quatro arquivos de fonte e `src/app/_layout.tsx` os carrega com `useFonts`, segurando a abertura até carregarem ou falharem. Todo `fontWeight` vira o arquivo de fonte (`fonts.textSemibold`). `AppLogo` (`src/components/brand`) escolhe o arquivo pelo tema e entra no login (variante `nexus`) e no Início (variante `wordmark`). Os logos com fundo transparente, o ícone e a abertura saem dos arquivos entregues, em `assets/`. O design system e os originais ficam em `design/`.

---

## Test Coverage Matrix

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Tokens e contraste | unit | Valores do design system e pares de contraste | `tests/ui/*.test.ts*` | `npx jest` |
| Layout raiz | integration | Fontes seguram e liberam a abertura | `tests/routes/root-layout.test.tsx` | `npx jest` |
| Logo, ícone e abertura | integration | Versão por tema e arquivos existentes | `tests/ui/*.test.ts*` | `npx jest` |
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

### T1: Design system e arquivos de marca no repositório

**What**: copia o design system, o logo oficial e as telas mobile para `design/`.
**Where**: `design/`, `.specs/features/visual-identity`
**Depends on**: None
**Requirement**: BRAND-04

**Done when**:

- [x] Os arquivos estão em `design/` e a spec está aprovada
- [x] Gate (full) verde e commit atômico, sem push

**Tests**: none
**Gate**: full

### T2: Cores e tipografia

**What**: tokens de cor, fontes Exo 2 e Inter, escala mobile, `fontWeight` trocado por arquivo de fonte e `link` e `onSuccess` onde o contraste exige.
**Where**: `src/theme`, `src/app/_layout.tsx`, estilos com `fontWeight`
**Depends on**: T1
**Requirement**: BRAND-01, BRAND-02, BRAND-03, BRAND-06

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] Gate (full) verde e commit atômico, sem push

**Tests**: unit, integration
**Gate**: full

### T3: Logo, ícone e abertura

**What**: `AppLogo` no login e no Início, logos transparentes, ícone do app e abertura nos dois temas.
**Where**: `src/components/brand`, `assets`, `app.json`, login e Início
**Depends on**: T2
**Requirement**: BRAND-04, BRAND-05

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] CLAUDE.md descreve a identidade visual
- [x] Gate (full) verde e commit atômico, sem push

**Tests**: unit, integration
**Gate**: full
