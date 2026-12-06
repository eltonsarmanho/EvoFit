# Remover agendamento no Diário (diary-unschedule) — Tasks

**Spec**: `.specs/features/diary-unschedule/spec.md`
**Status**: Approved (escopo médio: sem design.md)

## Test Coverage Matrix

> Guidelines found: `CLAUDE.md` (typecheck, lint e testes antes de concluir; testes em `tests/`; só tokens de tema), `jest.config.js` (jest-expo, `tests/**/*.test.ts?(x)`).

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Domínio puro (`features/diary/domain`) | unit | Tabela cobrindo cada condição do DUNS-01..04 | `tests/diary/*.test.ts` | `npx jest tests/diary` |
| Hooks | unit | Cada ramo do spec via `renderHook` | `tests/training/*.test.tsx` | `npx jest tests/training` |
| Componentes | component | Texto, acessibilidade e interação por critério | `tests/ui/*.test.tsx`, `tests/diary/*.test.tsx` | `npx jest tests/ui tests/diary` |
| Rotas (`src/app/(tabs)/diario/**`) | integration | Sucesso, 409, 404, erro, offline, ocupado | `tests/routes/diario-date.test.tsx` | `npx jest tests/routes` |

## Gate Check Commands

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | Tasks com testes unitários/componente | `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>` |
| Full | Rota e fim | `npm run typecheck && npm run lint && npm test` |

Global rules: a suíte inteira continua verde ao fim de cada task; nenhum teste é apagado ou enfraquecido; sem push; comandos nunca encadeados com `;`.

---

## Execution Plan

### Fase 1: Tudo em ordem

```
T1 → T2 → T3 → T4 → T5
```

---

## Task Breakdown

### T1: Variante destrutiva do Button

**What**: Prop `variant?: 'primary' | 'destructive'` no `Button`.
**Where**: `src/components/ui/button.tsx`
**Depends on**: None
**Requirement**: DUNS-05
**Test file**: tests/ui/button.test.tsx

**Done when**:

- [ ] `destructive` tem fundo transparente, borda e texto `colors.danger`; `primary` segue igual
- [ ] Mesmo role, estado `disabled`/`busy` e `loading` nas duas variantes
- [ ] Gate (quick) e commit atômico, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(ui): add a destructive button variant`
**Status**: Pending

---

### T2: Regra de visibilidade da remoção

**What**: Função pura `removalState` (`removable` | `concluded` | `hidden`).
**Where**: `src/features/diary/domain/removal.ts`
**Depends on**: T1
**Requirement**: DUNS-01, DUNS-02, DUNS-03, DUNS-04
**Test file**: tests/diary/removal.test.ts

**Done when**:

- [ ] Teste de tabela: sem `scheduled_dates`, data ausente, `has_executions`, carga `registered`, `pending`, `unknown`, concluído no aparelho, ciclos nulos e caso removível
- [ ] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(diary): add the rule that decides removing a schedule`
**Status**: Pending

---

### T3: Remoção atualiza o calendário do mês

**What**: `useUnscheduleTraining` recarrega `diaryKeys.calendar` do mês, apaga a cópia `calendar:YYYY-MM` e faz o dia refletir "nenhum treino".
**Where**: `src/features/training/use-unschedule.ts`
**Depends on**: T2
**Requirement**: DUNS-11, DUNS-16, DUNS-17
**Test file**: tests/training/use-unschedule.test.tsx

**Done when**:

- [ ] Sucesso recarrega só o mês da data, apaga só a cópia desse mês do usuário e invalida o dia
- [ ] Testes existentes (UNSCH-*) seguem verdes
- [ ] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): refresh the month after removing a schedule`
**Status**: Pending

---

### T4: Bloco de remoção no DayDetail

**What**: `DayDetail` recebe `removal` e mostra botão, aviso de conclusão, texto offline e mensagem de resultado.
**Where**: `src/features/diary/components/day-detail.tsx`
**Depends on**: T3
**Requirement**: DUNS-02, DUNS-04, DUNS-09, DUNS-10, DUNS-11, DUNS-14
**Test file**: tests/diary/day-detail.test.tsx

**Done when**:

- [ ] Botão destrutivo abaixo de "Abrir treino"; `loading`; desabilitado offline com o texto
- [ ] Aviso "Treino concluído..." em `textMuted`; mensagem com papel `alert` e cor do tema, também no estado `none`
- [ ] Gate (quick) e commit atômico, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(diary): show the remove-schedule action on the day`
**Status**: Pending

---

### T5: Fluxo completo na rota do dia

**What**: Hook `useDayRemoval` (confirmação, resultado, visibilidade) ligado à rota `[date]`.
**Where**: `src/features/diary/use-day-removal.ts`
**Depends on**: T4
**Requirement**: DUNS-06, DUNS-07, DUNS-08, DUNS-12, DUNS-13, DUNS-15, DUNS-17, DUNS-18
**Test file**: tests/routes/diario-date.test.tsx

**Done when**:

- [ ] Rota: alerta com ordem e texto, cancelar sem chamada, sucesso, 409, 404, erro, offline, ocupado, mensagem apagada na nova remoção, volta ao calendário sem a marca, sem dado sensível em logs
- [ ] Gate (full) e commit atômico, sem push

**Tests**: integration
**Gate**: full
**Commit**: `feat(diary): remove a schedule from the day screen`
**Status**: Pending
