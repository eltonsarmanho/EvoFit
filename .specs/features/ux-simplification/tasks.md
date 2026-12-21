# ux-simplification Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path.

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

**Design**: `.specs/features/ux-simplification/design.md`
**Status**: Em execução, inline.

## Test Coverage Matrix

> Guidelines found: `CLAUDE.md`, `jest.config.js`.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Domínio | unit | Todos os ramos dos critérios | `tests/**/*.test.ts` | `npm test` |
| Componentes | unit | Caminho feliz, bordas e acessibilidade | `tests/**/*.test.tsx` | `npm test` |
| Rotas | integration | Caminho feliz, bordas e falhas | `tests/routes/*` | `npm test` |
| Documentação | none | Só o gate | - | gate |

## Gate Check Commands

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| quick | Fim de cada tarefa | `npx jest` |
| build | Fim de cada tarefa e da feature | `npm run typecheck && npm run lint` depois do jest, nunca junto |

## Execution Plan

### Phase 1: Treino

```
T1 → T2 → T3 → T4 → T5
```

### Phase 2: Peso, Perfil, Compartilhar, Evolução

```
T6 → T7 → T8 → T9 → T10
```

### Phase 3: Agendar e Início

```
T11 → T12 → T13 → T14 → T15 → T16
```

## Task Breakdown

### T1: Folha por cima e aviso com Desfazer

**Where**: `src/components/ui/sheet.tsx`
**Depends on**: None
**Requirement**: UXS-20, UXS-39
**Done when**: os critérios UXS-20, UXS-39 têm teste que afirma o resultado da spec e o gate passa
**Tests**: unit (`tests/ui/sheet.test.tsx`)
**Gate**: build
**Status**: Pending

### T2: Vídeo como botão no cartão

**Where**: `src/features/training/components/video-links.tsx`
**Depends on**: T1
**Requirement**: UXS-04
**Done when**: os critérios UXS-04 têm teste que afirma o resultado da spec e o gate passa
**Tests**: unit (`tests/training/video-links.test.tsx`)
**Gate**: build
**Status**: Pending

### T3: Uma ação por exercício no rodapé

**Where**: `src/features/training/components/exercise-card.tsx`
**Depends on**: T2
**Requirement**: UXS-01, UXS-02, UXS-05, UXS-06, UXS-36, UXS-37
**Done when**: os critérios UXS-01, UXS-02, UXS-05, UXS-06, UXS-36, UXS-37 têm teste que afirma o resultado da spec e o gate passa
**Tests**: unit (`tests/training/exercise-card.test.tsx`)
**Gate**: build
**Status**: Pending

### T4: Barrinhas, Encerrar e contar descanso

**Where**: `src/app/training/[date].tsx`
**Depends on**: T3
**Requirement**: UXS-03, UXS-07, UXS-08, UXS-09
**Done when**: os critérios UXS-03, UXS-07, UXS-08, UXS-09 têm teste que afirma o resultado da spec e o gate passa
**Tests**: integration (`tests/routes/training-route.test.tsx`)
**Gate**: build
**Status**: Pending

### T5: Resumo e treino concluído

**Where**: `src/features/training/components/workout-summary.tsx`
**Depends on**: T4
**Requirement**: UXS-10, UXS-11, UXS-12, UXS-13
**Done when**: os critérios UXS-10, UXS-11, UXS-12, UXS-13 têm teste que afirma o resultado da spec e o gate passa
**Tests**: unit (`tests/training/workout-summary.test.tsx`)
**Gate**: build
**Status**: Pending

### T6: Peso primeiro no registro

**Where**: `src/features/evolution/components/measurement-form.tsx`
**Depends on**: None
**Requirement**: UXS-32, UXS-33
**Done when**: os critérios UXS-32, UXS-33 têm teste que afirma o resultado da spec e o gate passa
**Tests**: unit (`tests/evolution/measurement-form.test.tsx`)
**Gate**: build
**Status**: Pending

### T7: Perfil em lista

**Where**: `src/features/profile/components/profile-screen.tsx`
**Depends on**: T6
**Requirement**: UXS-34
**Done when**: os critérios UXS-34 têm teste que afirma o resultado da spec e o gate passa
**Tests**: integration (`tests/profile`)
**Gate**: build
**Status**: Pending

### T8: Personalizar no Compartilhar

**Where**: `src/features/share/components/share-composer.tsx`
**Depends on**: T7
**Requirement**: UXS-35
**Done when**: os critérios UXS-35 têm teste que afirma o resultado da spec e o gate passa
**Tests**: unit (`tests/share`)
**Gate**: build
**Status**: Pending

### T9: Cargas, Esforço e Corpo

**Where**: `src/features/evolution/components/evolution-screen.tsx`
**Depends on**: T8
**Requirement**: UXS-26, UXS-27
**Done when**: os critérios UXS-26, UXS-27 têm teste que afirma o resultado da spec e o gate passa
**Tests**: integration (`tests/routes/evolucao.test.tsx`)
**Gate**: build
**Status**: Pending

### T10: Aba Treinos com Calendário e Meus treinos

**Where**: `src/app/(tabs)/_layout.tsx`
**Depends on**: T9
**Requirement**: UXS-25
**Done when**: os critérios UXS-25 têm teste que afirma o resultado da spec e o gate passa
**Tests**: integration (`tests/routes/tabs-layout.test.tsx`)
**Gate**: build
**Status**: Pending

### T11: Lista de treinos com um toque

**Where**: `src/features/diary/components/schedule-day.tsx`
**Depends on**: None
**Requirement**: UXS-17, UXS-18, UXS-38
**Done when**: os critérios UXS-17, UXS-18, UXS-38 têm teste que afirma o resultado da spec e o gate passa
**Tests**: unit (`tests/diary/schedule-day.test.tsx`)
**Gate**: build
**Status**: Pending

### T12: Folha do dia e calendário

**Where**: `src/features/diary/components/day-sheet.tsx`
**Depends on**: T11
**Requirement**: UXS-19, UXS-20, UXS-21, UXS-22
**Done when**: os critérios UXS-19, UXS-20, UXS-21, UXS-22 têm teste que afirma o resultado da spec e o gate passa
**Tests**: integration (`tests/routes/diario-schedule.test.tsx`)
**Gate**: build
**Status**: Pending

### T13: Ações no detalhe do treino

**Where**: `src/features/training/components/training-detail.tsx`
**Depends on**: T12
**Requirement**: UXS-23, UXS-24
**Done when**: os critérios UXS-23, UXS-24 têm teste que afirma o resultado da spec e o gate passa
**Tests**: unit (`tests/training/training-detail.test.tsx`)
**Gate**: build
**Status**: Pending

### T14: Treinar hoje no Início

**Where**: `src/features/home/components/today-card.tsx`
**Depends on**: T13
**Requirement**: UXS-14, UXS-15, UXS-16, UXS-31
**Done when**: os critérios UXS-14, UXS-15, UXS-16, UXS-31 têm teste que afirma o resultado da spec e o gate passa
**Tests**: unit (`tests/home/today-card.test.tsx`)
**Gate**: build
**Status**: Pending

### T15: Semana, último treino e relógio no Início

**Where**: `src/features/home/components/home-screen.tsx`
**Depends on**: T14
**Requirement**: UXS-28, UXS-29, UXS-30
**Done when**: os critérios UXS-28, UXS-29, UXS-30 têm teste que afirma o resultado da spec e o gate passa
**Tests**: integration (`tests/routes/home.test.tsx`)
**Gate**: build
**Status**: Pending

### T16: Documentar e subir a versão para 1.0.7

**Where**: `CLAUDE.md`
**Depends on**: T15
**Requirement**: sucesso
**Done when**: os critérios sucesso têm teste que afirma o resultado da spec e o gate passa
**Tests**: none (`gate`)
**Gate**: build
**Status**: Pending
