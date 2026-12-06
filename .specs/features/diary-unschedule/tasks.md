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

### Fase 2: Correções da validação

```
T5 → T6 → T7 → T8 → T9
```

### Fase 3: Correção de visibilidade

```
T9 → T10 → T11 → T12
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

- [x] `destructive` tem fundo transparente, borda e texto `colors.danger`; `primary` segue igual
- [x] Mesmo role, estado `disabled`/`busy` e `loading` nas duas variantes
- [x] Gate (quick) e commit atômico, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(ui): add a destructive button variant`
**Status**: Done

---

### T2: Regra de visibilidade da remoção

**What**: Função pura `removalState` (`removable` | `concluded` | `hidden`).
**Where**: `src/features/diary/domain/removal.ts`
**Depends on**: T1
**Requirement**: DUNS-01, DUNS-02, DUNS-03, DUNS-04
**Test file**: tests/diary/removal.test.ts

**Done when**:

- [x] Teste de tabela: sem `scheduled_dates`, data ausente, `has_executions`, carga `registered`, `pending`, `unknown`, concluído no aparelho, ciclos nulos e caso removível
- [x] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(diary): add the rule that decides removing a schedule`
**Status**: Done

---

### T3: Remoção atualiza o calendário do mês

**What**: `useUnscheduleTraining` recarrega `diaryKeys.calendar` do mês, apaga a cópia `calendar:YYYY-MM` e faz o dia refletir "nenhum treino".
**Where**: `src/features/training/use-unschedule.ts`
**Depends on**: T2
**Requirement**: DUNS-11, DUNS-16, DUNS-17
**Test file**: tests/training/use-unschedule.test.tsx

**Done when**:

- [x] Sucesso recarrega só o mês da data, apaga só a cópia desse mês do usuário e invalida o dia
- [x] Testes existentes (UNSCH-*) seguem verdes
- [x] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): refresh the month after removing a schedule`
**Status**: Done

---

### T4: Bloco de remoção no DayDetail

**What**: `DayDetail` recebe `removal` e mostra botão, aviso de conclusão, texto offline e mensagem de resultado.
**Where**: `src/features/diary/components/day-detail.tsx`
**Depends on**: T3
**Requirement**: DUNS-02, DUNS-04, DUNS-09, DUNS-10, DUNS-11, DUNS-14
**Test file**: tests/diary/day-detail.test.tsx

**Done when**:

- [x] Botão destrutivo abaixo de "Abrir treino"; `loading`; desabilitado offline com o texto
- [x] Aviso "Treino concluído..." em `textMuted`; mensagem com papel `alert` e cor do tema, também no estado `none`
- [x] Gate (quick) e commit atômico, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(diary): show the remove-schedule action on the day`
**Status**: Done

---

### T5: Fluxo completo na rota do dia

**What**: Hook `useDayRemoval` (confirmação, resultado, visibilidade) ligado à rota `[date]`.
**Where**: `src/features/diary/use-day-removal.ts`
**Depends on**: T4
**Requirement**: DUNS-06, DUNS-07, DUNS-08, DUNS-12, DUNS-13, DUNS-15, DUNS-17, DUNS-18
**Test file**: tests/routes/diario-date.test.tsx

**Done when**:

- [x] Rota: alerta com ordem e texto, cancelar sem chamada, sucesso, 409, 404, erro, offline, ocupado, mensagem apagada na nova remoção, volta ao calendário sem a marca, sem dado sensível em logs
- [x] Gate (full) e commit atômico, sem push

**Tests**: integration
**Gate**: full
**Commit**: `feat(diary): remove a schedule from the day screen`
**Status**: Done

---

## Correções da validação

### T6: Calendário sem a marca depois da remoção

**What**: Teste de ponta a ponta: calendário com a data marcada, remover no dia, voltar; a célula perde o ponto e o nome do treino.
**Where**: `tests/routes/diario-date.test.tsx` (sem mudança de código esperada)
**Depends on**: T5
**Requirement**: DUNS-17
**Test file**: tests/routes/diario-date.test.tsx

**Done when**:

- [x] Afirma a ausência de `day-dot` e do nome do treino no rótulo da data; a mutação "não recarregar o mês" derruba o teste
- [x] Gate (full) e commit atômico, sem push

**Tests**: integration
**Gate**: full
**Commit**: `test(diary): check the calendar loses the mark after removing`
**Status**: Done

---

### T7: Data repetida em `scheduled_dates`

**What**: `removalState` considera `concluded` se qualquer entrada da data tiver `has_executions`.
**Where**: `src/features/diary/domain/removal.ts`
**Depends on**: T6
**Requirement**: DUNS-04
**Test file**: tests/diary/removal.test.ts

**Done when**:

- [x] Teste vermelho antes: data em duas entradas, a concluída não é a primeira, nos dois treinos
- [x] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `fix(diary): treat a repeated date as concluded if any entry is`
**Status**: Done

---

### T8: Sem dado sensível em logs na remoção

**What**: Espiões de `console` durante sucesso, 409, 404 e erro da remoção, sem token, carga ou corpo do erro.
**Where**: `tests/routes/diario-date.test.tsx`
**Depends on**: T7
**Requirement**: DUNS-18
**Test file**: tests/routes/diario-date.test.tsx

**Done when**:

- [x] Nenhuma chamada de `console.log/info/warn/error/debug` contém token, carga ou o corpo do erro nos quatro desfechos
- [x] Gate (full) e commit atômico, sem push

**Tests**: integration
**Gate**: full
**Commit**: `test(diary): check removing logs nothing sensitive`
**Status**: Done

---

### T9: Borda só na variante destructive

**What**: `borderWidth: 1` só em `destructive`, com o padding reduzido em 1 para manter o mesmo tamanho (DUNS-05); `primary` volta ao tamanho original.
**Where**: `src/components/ui/button.tsx`
**Depends on**: T8
**Requirement**: DUNS-05
**Test file**: tests/ui/button.test.tsx

**Done when**:

- [x] `primary` sem borda; `destructive` com borda e altura/largura totais iguais às do `primary`
- [x] Gate (full) e commit atômico, sem push

**Tests**: component
**Gate**: full
**Commit**: `fix(ui): draw the border only on the destructive button`
**Status**: Done

---

## Correção de visibilidade

Revisão deliberada do DUNS-01..04 (decisão do responsável): o botão sumia em silêncio quando a data não constava em `scheduled_dates`. Agora o motivo aparece na tela e a data não precisa constar na lista quando o servidor tem a regra de proteção.

### T10: Motivos da regra de visibilidade

**What**: `removalState` devolve `removable`, `concluded`, `loading`, `unsupported` ou `unknown_loads`; recebe `{ status, data }` de `cycle-trainings`; `useDayRemoval` e `DayRemoval` passam o novo estado. A data não precisa constar em `scheduled_dates`.
**Where**: `src/features/diary/domain/removal.ts`, `src/features/diary/use-day-removal.ts`, `src/features/diary/components/day-detail.tsx` (só o tipo)
**Depends on**: T9
**Requirement**: DUNS-01, DUNS-02, DUNS-03, DUNS-04, DUNS-19
**Test file**: tests/diary/removal.test.ts, tests/routes/diario-date.test.tsx

**Done when**:

- [ ] Tabela de domínio vermelha antes: data fora da lista com servidor novo é `removable`; sem o campo, falha e lista vazia são `unsupported`; carregando é `loading`; `unknown` é `unknown_loads`; `has_executions` (em qualquer entrada), carga registrada ou pendente e concluído no aparelho são `concluded`
- [ ] Testes de rota que afirmavam "data fora da lista, sem botão" atualizados ao spec novo (não é enfraquecer: o spec mudou)
- [ ] Gate (full) e commit atômico, sem push

**Tests**: unit, integration
**Gate**: full
**Commit**: `fix(diary): decide removing a schedule by the server rule`
**Status**: Pending

---

### T11: Dizer o motivo na tela do dia

**What**: `DayDetail` mostra "Remover agendamento ainda não está disponível." (`unsupported`) e "Não foi possível confirmar as cargas do dia. Tente de novo mais tarde." (`unknown_loads`) em `textMuted`, sem botão; `loading` não mostra nada.
**Where**: `src/features/diary/components/day-detail.tsx`
**Depends on**: T10
**Requirement**: DUNS-03, DUNS-19
**Test file**: tests/diary/day-detail.test.tsx, tests/routes/diario-date.test.tsx

**Done when**:

- [ ] Componente: um texto por estado, cor `textMuted`, sem botão; `loading` sem texto
- [ ] Rota: dia agendado sem cargas com `scheduled_dates` que não lista o dia mostra o botão; sem `scheduled_dates` mostra o texto de indisponível sem botão; falha da consulta idem; cargas ilegíveis mostram o texto de cargas
- [ ] Gate (full) e commit atômico, sem push

**Tests**: component, integration
**Gate**: full
**Commit**: `feat(diary): say why removing a schedule is unavailable`
**Status**: Pending

---

### T12: Documentar a regra revista

**What**: Linha do `CLAUDE.md` e nota do AD-005 sobre a nova regra de visibilidade.
**Where**: `CLAUDE.md`, `.specs/STATE.md`
**Depends on**: T11
**Requirement**: DUNS-02, DUNS-03
**Test file**: none (documentação)

**Done when**:

- [ ] `CLAUDE.md` descreve a regra nova em uma linha, sem infraestrutura
- [ ] Gate (full) e commit atômico, sem push

**Tests**: none (documentação)
**Gate**: full
**Commit**: `docs(diary): record the revised removal visibility rule`
**Status**: Pending
