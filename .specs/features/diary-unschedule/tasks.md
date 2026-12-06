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

### Fase 4: Correções menores

```
T12 → T13 → T14 → T15 → T16 → T17 → T18 → T19 → T20 → T21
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

- [x] Tabela de domínio vermelha antes: data fora da lista com servidor novo é `removable`; sem o campo, falha e lista vazia são `unsupported`; carregando é `loading`; `unknown` é `unknown_loads`; `has_executions` (em qualquer entrada), carga registrada ou pendente e concluído no aparelho são `concluded`
- [x] Testes de rota que afirmavam "data fora da lista, sem botão" atualizados ao spec novo (não é enfraquecer: o spec mudou)
- [x] Gate (full) e commit atômico, sem push

**Tests**: unit, integration
**Gate**: full
**Commit**: `fix(diary): decide removing a schedule by the server rule`
**Status**: Done

---

### T11: Dizer o motivo na tela do dia

**What**: `DayDetail` mostra "Remover agendamento ainda não está disponível." (`unsupported`) e "Não foi possível confirmar as cargas do dia. Tente de novo mais tarde." (`unknown_loads`) em `textMuted`, sem botão; `loading` não mostra nada.
**Where**: `src/features/diary/components/day-detail.tsx`
**Depends on**: T10
**Requirement**: DUNS-03, DUNS-19
**Test file**: tests/diary/day-detail.test.tsx, tests/routes/diario-date.test.tsx

**Done when**:

- [x] Componente: um texto por estado, cor `textMuted`, sem botão; `loading` sem texto
- [x] Rota: dia agendado sem cargas com `scheduled_dates` que não lista o dia mostra o botão; sem `scheduled_dates` mostra o texto de indisponível sem botão; falha da consulta idem; cargas ilegíveis mostram o texto de cargas
- [x] Gate (full) e commit atômico, sem push

**Tests**: component, integration
**Gate**: full
**Commit**: `feat(diary): say why removing a schedule is unavailable`
**Status**: Done

---

### T12: Documentar a regra revista

**What**: Linha do `CLAUDE.md` e nota do AD-005 sobre a nova regra de visibilidade.
**Where**: `CLAUDE.md`, `.specs/STATE.md`
**Depends on**: T11
**Requirement**: DUNS-02, DUNS-03
**Test file**: none (documentação)

**Done when**:

- [x] `CLAUDE.md` descreve a regra nova em uma linha, sem infraestrutura
- [x] Gate (full) e commit atômico, sem push

**Tests**: none (documentação)
**Gate**: full
**Commit**: `docs(diary): record the revised removal visibility rule`
**Status**: Done

---

## Correções menores

Lacunas Minor da validação, com decisões do responsável. Onde o spec era omisso: o selo "Atualizado há" some enquanto carrega; `topLoad` segue o formato conhecido de `diary-history` (pirâmide `n-n[-n]` ou valor único, com ou sem `kg`), logo `"1-2"` vale 2 e `"10x"` e `"40kg 3x"` não são carga.

---

### T13: Selo "Atualizado há" oculto enquanto carrega

**What**: Teste que prova que `StaleLabel` não aparece com `loading` verdadeiro, mesmo com a cópia guardada.
**Where**: `tests/diary/progression-list.test.tsx`
**Depends on**: T12
**Requirement**: DIARY-36
**Test file**: tests/diary/progression-list.test.tsx

**Done when**:

- [x] Teste falha se a condição `&& !loading` for removida de `progression-list.tsx` (mutação)
- [x] Gate (full) e commit atômico, sem push

**Tests**: component
**Gate**: full
**Commit**: `test(diary): cover hiding the stale label while loading`
**Status**: Done

---

### T14: Tabela de testes de `topLoad`

**What**: Acrescentar `"10x"` e `"40kg 3x"` (sem carga) e `"1-2"` (pirâmide de dois valores, vale 2) à tabela.
**Where**: `tests/diary/loads.test.ts`
**Depends on**: T13
**Requirement**: DIARY-32
**Test file**: tests/diary/loads.test.ts

**Done when**:

- [x] `"1-2"` -> 2; `"10x"` e `"40kg 3x"` -> `null`
- [x] Gate (full) e commit atômico, sem push

**Tests**: unit
**Gate**: full
**Commit**: `test(diary): extend the topLoad format table`
**Status**: Done

---

### T15: Remover só com dados vindos da rede (risco R2)

**What**: `removalState` ganha o estado `unconfirmed` (função pura): `removable` só quando `cycle-trainings` e as execuções do dia vieram da rede; se algum veio da cópia guardada, o dia diz "Não foi possível confirmar agora. Tente de novo mais tarde." em `textMuted`, sem botão. `concluded` continua valendo com cópia (fato estável). DUNS-02, DUNS-19 e a tabela de testes revistos.
**Where**: `src/features/diary/domain/removal.ts`, `src/features/diary/use-day-removal.ts`, `src/features/diary/components/day-detail.tsx`, spec
**Depends on**: T14
**Requirement**: DUNS-02, DUNS-03, DUNS-20
**Test file**: tests/diary/removal.test.ts, tests/diary/day-detail.test.tsx, tests/routes/diario-date.test.tsx

**Done when**:

- [x] Tabela vermelha antes: cópia de `cycle-trainings` -> `unconfirmed`; cópia das execuções -> `unconfirmed`; os dois da rede -> `removable`; `concluded` com cópia continua `concluded`
- [x] Texto na tela do dia, sem botão (componente e rota)
- [x] Mutação: tratar cópia como rede faz o teste cair
- [x] Gate (full) e commit atômico, sem push

**Tests**: unit, component, integration
**Gate**: full
**Commit**: `fix(diary): remove a schedule only on data confirmed by the network`
**Status**: Done

---

### T16: Mensagem do resultado visível no estado `error`

**What**: `DayDetail` renderiza `message` também quando a recarga do dia falha e a tela passa a `error`.
**Where**: `src/features/diary/components/day-detail.tsx`
**Depends on**: T15
**Requirement**: DUNS-11
**Test file**: tests/routes/diario-date.test.tsx

**Done when**:

- [x] Teste de rota: remoção com sucesso e recarga do dia falhando mantém "Agendamento removido." visível
- [x] Mutação: sem renderizar `message` no `error` o teste cai
- [x] Gate (full) e commit atômico, sem push

**Tests**: integration
**Gate**: full
**Commit**: `fix(diary): keep the removal result visible when the day reload fails`
**Status**: Done

---

### T17: Contraste do token `colors.success` no tema claro

**What**: Escurecer `success` do tema claro para razão WCAG >= 4,5:1 sobre `background` (e `surface`); tema escuro como está se já passa; teste calcula a razão.
**Where**: `src/theme/tokens.ts`, `tests/ui/theme.test.ts`
**Depends on**: T16
**Requirement**: DUNS-11
**Test file**: tests/ui/theme.test.ts

**Done when**:

- [x] Teste calcula a razão de contraste de `success` sobre `background` e `surface` nos dois temas e afirma >= 4,5
- [x] Nenhuma cor fixa em componentes
- [x] Gate (full) e commit atômico, sem push

**Tests**: unit
**Gate**: full
**Commit**: `fix(theme): darken the light success color for contrast`
**Status**: Done

---

### T18: Registrar as correções menores

**What**: Spec (DUNS-02, DUNS-19, novo DUNS-20, bordas e tabela de testes), linha de remoção do `CLAUDE.md` e nota do AD-005 se couber.
**Where**: `CLAUDE.md`, `.specs/features/diary-unschedule/spec.md`
**Depends on**: T17
**Requirement**: DUNS-02, DUNS-20
**Test file**: none (documentação)

**Done when**:

- [x] `CLAUDE.md` descreve em uma linha a regra revista, sem infraestrutura
- [x] Gate (full) e commit atômico, sem push

**Tests**: none (documentação)
**Gate**: full
**Commit**: `docs(diary): record the minor corrections`
**Status**: Done

---

## Correções da re-verificação (iteração de fix 1)

### T19: A origem das execuções entra na regra de remoção (DUNS-20)

**What**: `useDayDetail` expõe `executionsSource` (`network`, `cache`, ou `null` quando a consulta falhou ou não há dado); `removalState` recebe essa origem e só devolve `removable` com `cycle-trainings`, dia e execuções vindos da rede; `cache` dá `unconfirmed`, `null` nunca dá `removable`.
**Where**: `src/features/diary/domain/removal.ts`, `src/features/diary/use-day-detail.ts`, `src/features/diary/use-day-removal.ts`, `tests/diary/removal.test.ts`, `tests/routes/diario-date.test.tsx`, `spec.md`
**Depends on**: T18
**Requirement**: DUNS-01, DUNS-20
**Test file**: tests/diary/removal.test.ts, tests/routes/diario-date.test.tsx

**Done when**:

- [ ] Domínio e rota (vermelhos antes): treino da rede + execuções da cópia, sem botão e com o texto de não confirmado; treino da rede + execuções falhas sem cópia, sem botão; tudo da rede, com botão
- [ ] Mutação: voltar a ignorar a origem das execuções derruba testes
- [ ] Gate (full) e commit atômico, sem push

**Tests**: unit, integration
**Gate**: full
**Commit**: `fix(diary): require network proof of the executions to remove`
**Status**: Pending

---

### T20: `cycle-trainings` com erro de recarga não é confirmado

**What**: Dado antigo do TanStack com erro de recarga (`isError` com `data`) entra na regra como não vindo da rede.
**Where**: `src/features/diary/use-day-removal.ts`, `tests/routes/diario-date.test.tsx`
**Depends on**: T19
**Requirement**: DUNS-20
**Test file**: tests/routes/diario-date.test.tsx

**Done when**:

- [ ] Teste de rota: `cycle-trainings` carregou, a recarga falha (4xx), sem botão e com o texto de não confirmado
- [ ] Mutação: ignorar `isError` com dado antigo derruba o teste
- [ ] Gate (full) e commit atômico, sem push

**Tests**: integration
**Gate**: full
**Commit**: `fix(diary): treat a failed cycles reload as unconfirmed`
**Status**: Pending

---

### T21: "Tentar de novo" no estado `unconfirmed`

**What**: Com `unconfirmed` o dia oferece "Tentar de novo", que recarrega `cycle-trainings` e o dia; um só botão na tela (o do selo de cópia e o das cargas passam a recarregar também `cycle-trainings` nesse estado). Spec (DUNS-20) e linha "Removal in the Diário" do `CLAUDE.md`.
**Where**: `src/features/diary/components/day-detail.tsx`, `src/features/diary/use-day-removal.ts`, `tests/routes/diario-date.test.tsx`, `spec.md`, `CLAUDE.md`
**Depends on**: T20
**Requirement**: DUNS-20
**Test file**: tests/routes/diario-date.test.tsx

**Done when**:

- [ ] Teste: motivo só `cycle-trainings` da cópia mostra um único "Tentar de novo"; ao tocar, recarrega e o botão de remover aparece
- [ ] Teste: dia da cópia mostra um único "Tentar de novo" (o do selo)
- [ ] Spec e `CLAUDE.md` citam `unconfirmed`
- [ ] Gate (full) e commit atômico, sem push

**Tests**: integration
**Gate**: full
**Commit**: `feat(diary): offer a retry when the removal is unconfirmed`
**Status**: Pending
