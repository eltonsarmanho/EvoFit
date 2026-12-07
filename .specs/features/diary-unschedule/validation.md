# diary-unschedule Validation

## Validation: diary-unschedule - PASS (re-verificação, iteração 3 de 3, 2026-12-07: V07, V08 e V12 mortos, 20/20 requisitos com evidência, teste em aparelho não relatado)

**Date**: 2026-12-06
**Diff range**: `2e3d8e1..f40d3fe`; desta feature `5cd183e` (tasks), `39aebac` (T19), `4a9f4ce` (T20), `0037566` (T21). `src`: `use-day-detail.ts`, `use-day-removal.ts`, `domain/removal.ts`, `components/day-detail.tsx` (+36/-10).
**Verifier**: sub-agente independente (autor != verificador), sem confiar nos commits. Sensor e sondas em `git worktree` descartável no scratchpad, removido (`git worktree remove --force` + `prune`); `git status --porcelain` real vazio antes e depois (diff contra o baseline: igual). Nenhum código ou teste alterado.

Veredito em uma linha: G1 está fechado no código e no teste; nenhum caminho investigado mostra o botão sem prova de rede (5 sondas). Sobram lacunas só de teste: o "Tentar de novo" do selo de cópia e do aviso de cargas recarrega `cycle-trainings`, como o spec manda, mas nenhum teste o afirma (V07, V08), e a recarga das execuções que falha com dado antigo não tem teste (V12).

### DUNS-20 (F1): a regra exige rede nas três fontes

| Fonte | Código | Teste | Resultado |
| ----- | ------ | ----- | --------- |
| `cycle-trainings` da cópia | `removal.ts:34` (`cycles.source === 'cache'`) | `tests/routes/diario-date.test.tsx:562-569` | ✅ |
| `cycle-trainings` antigo com recarga falha (F2) | `use-day-removal.ts:208-210` (`isError` com `data` vira `'cache'`) | `diario-date.test.tsx:608-620` - texto `unconfirmed`, `queryByRole(REMOVE)).toBeNull()`; V05 morto | ✅ |
| dia (`exercises`) da cópia | `removal.ts:34` (`daySource`) | `diario-date.test.tsx:571-579`; V13 morto | ✅ |
| execuções da cópia, dia da rede (G1) | `use-day-detail.ts:148` expõe `executionsSource` de `exercise-executions`; `use-day-removal.ts:213` o passa; `removal.ts:34` | `diario-date.test.tsx:581-589` - texto `unconfirmed`, sem botão; `tests/diary/removal.test.ts:130-132`; V01, V03 mortos | ✅ |
| execuções falhas sem dado | `executionsSource: null` (`use-day-detail.ts:148`) -> `removal.ts:36` (`!== 'network'` dá `unknown_loads`) | `diario-date.test.tsx:591-598`; `removal.test.ts:134-136`; V04 morto | ✅ |
| execuções com recarga falha e dado antigo | `loadsFailed = executions.isError` (`use-day-detail.ts:124`) -> `null` e linhas `unknown` | **sem teste** (V12 sobrevive); sonda P1: sem botão, texto de cargas | ⚠️ G1 |
| tudo da rede | `removal.ts:37` | `diario-date.test.tsx:600-606`; `removal.test.ts:126-128` | ✅ |

Caminhos procurados ativamente (sondas no worktree, todas com o resultado correto no código atual):

| Sonda | Cenário | Resultado |
| ----- | ------- | --------- |
| P1 | execuções da rede, recarga falha com 4xx (TanStack mantém o dado antigo) | sem botão, "Não foi possível confirmar as cargas do dia..." ✅ |
| P2 | execuções da rede, recarga falha por rede: `readThrough` devolve a cópia gravada pela 1ª leitura | `unconfirmed`, um só "Tentar de novo"; tocar recarrega `cycle-trainings` (+1 chamada) e o botão volta ✅ |
| P3 | dia da rede, recarga do dia falha por rede (dia vira cópia) | `unconfirmed`, um só "Tentar de novo" (o do selo); tocar recarrega `cycle-trainings` (+1) ✅ |
| P4 | troca de `date` na mesma tela (`router.setParams`) depois de "Agendamento removido." | a mensagem antiga continua visível na nova data ⚠️ R4 (Cosmetic: o app não usa `setParams`, a navegação abre outra tela) |
| - | execuções de outro `schedule_id` | impossível: chave `['executions', scheduleId]` (`src/features/diary/queries.ts:45`), sem `placeholderData`; troca de `schedule_id` volta a `loading` (`use-day-detail.ts:121`) ✅ |
| - | `isStale`/refetch em voo com dado de rede da sessão | o dado é de rede (não é cópia): fora de DUNS-20; o hook reconsulta o aparelho antes do `DELETE` e o servidor devolve 409 com cargas. Risco aceito R5 (Minor) |
| - | troca de usuário | `resetQueryCache()` limpa o TanStack no fim da sessão (`src/services/query/query-client.ts:10-13`); `readThrough` lê só a cópia do usuário atual ✅ |
| - | ordem dos efeitos | a regra é calculada no render; o único efeito (`use-day-removal.ts:178-180`) só guarda `refetch` ✅ |

### F3: um só "Tentar de novo", sem laço

`day-detail.tsx:82-85` (`retry` = `detail.refetch()` + `onRetry()` se `unconfirmed`), usado no selo (`:89`), no aviso de cargas (`:96`) e no botão próprio (`:123`, só com `!stale && !loadsFailed`). Combinações: selo + cargas -> só o do selo; cargas sem selo -> só o das cargas; `unconfirmed` puro -> só o próprio; `error` do dia tem o seu (`:63`), sem bloco de remoção. Contagem afirmada em `tests/diary/day-detail.test.tsx:205-223` e `diario-date.test.tsx:622-652`; V09, V10, V14 mortos. `onRetry` (`use-day-removal.ts:215`) só chama `cycles.refetch()` ao toque: sem efeito, sem laço. **Lacuna**: `day-detail.test.tsx:216-223` conta os botões com selo e com aviso de cargas mas não toca neles; V07 (selo com `detail.refetch`) e V08 (cargas com `detail.refetch`) sobrevivem. A sonda P3 prova que o código atual recarrega `cycle-trainings` pelo selo.

### Discrimination Sensor (iteração 2)

Testes: `tests/diary`, `tests/routes/diario-date.test.tsx` (+ testes do player; 528 no total).

| # | Arquivo | Mutação | Resultado |
| - | ------- | ------- | --------- |
| V01 | `use-day-detail.ts:148` | `executionsSource` sempre `'network'` | ✅ Killed |
| V02 | `use-day-detail.ts:148` | ignora `loadsFailed` na origem | ➖ Equivalente: com `loadsFailed` toda linha sem carga vira `unknown` (`:138`) e dá `unknown_loads`; com todas registradas dá `concluded` |
| V03 | `removal.ts:34` | ignora execuções da cópia | ✅ Killed |
| V04 | `removal.ts:36` | ignora `executionsSource` nulo | ✅ Killed |
| V05 | `use-day-removal.ts:209` | ignora `isError` com dado antigo | ✅ Killed |
| V06 | `use-day-removal.ts:215` | `onRetry` não recarrega `cycle-trainings` | ✅ Killed |
| V07 | `day-detail.tsx:89` | selo chama só `detail.refetch` | ❌ Survived |
| V08 | `day-detail.tsx:96` | aviso de cargas chama só `detail.refetch` | ❌ Survived |
| V09 | `day-detail.tsx:123` | botão próprio também com selo (duplicado) | ✅ Killed |
| V10 | `day-detail.tsx:123` | botão próprio também com aviso de cargas (duplicado) | ✅ Killed |
| V11 | `day-detail.tsx:83` | `retry` não recarrega o dia | ✅ Killed |
| V12 | `use-day-detail.ts:124` | `loadsFailed` falso quando há dado antigo | ❌ Survived (o código atual está certo: sonda P1) |
| V13 | `removal.ts:34` | ignora o dia da cópia | ✅ Killed |
| V14 | `day-detail.tsx:123` | sem o botão próprio | ✅ Killed |

**Sensor depth**: P0 (manual). **Result**: 10/13 não equivalentes mortos; 3 sobreviventes, todos lacunas de teste sobre comportamento correto.

### Gate Check (iteração 2)

- `npm run typecheck` 0 erros; `npm run lint` 0 avisos; `npx expo-doctor` 20/20.
- `npm test` 3 rodadas: cada uma 109 suítes, 1798 passed, 0 failed, 0 skipped, sem aviso de worker; `ps` antes e depois: 0 processos jest órfãos.
- Contagem: 1764 -> 1798 (+34), nenhuma suíte removida.
- **Result**: gates verdes.

### Lacunas remanescentes (ranqueadas)

1. **G1 (Minor, teste)** V07/V08: em `tests/diary/day-detail.test.tsx:216-223` tocar o "Tentar de novo" do selo e o do aviso de cargas e afirmar `refetch` e `onRetry` 1x cada. Done when: V07 e V08 mortos.
2. **G2 (Minor, teste)** V12: teste de rota "execuções carregadas da rede, recarga falha com 4xx -> sem botão e texto de cargas" (a sonda P1 serve de modelo). Done when: V12 morto.
3. **R4 (Cosmetic)** `message` de `useDayRemoval` sobrevive à troca de `date` na mesma tela; inalcançável hoje (nenhum `setParams`).
4. **R5 (Minor, aceito)** dado de rede da sessão, antigo, não é tratado como cópia; protegido pela reconsulta do aparelho e pelo 409 do servidor.

### Requirement Traceability Update

| Requirement | Previous Status | New Status |
| ----------- | --------------- | ---------- |
| DUNS-01..19 | ✅ Verified | ✅ Verified (evidência da iteração 1 abaixo; linhas de `diario-date.test.tsx` a partir de 579 deslocadas +73, p. ex. "carregando" agora `:663`, DUNS-19 `:673`, rascunho concluído `:695`) |
| DUNS-20 | ❌ Needs Fix | ✅ Verified no comportamento; ⚠️ G1/G2 de teste |

**Overall (iteração 2)**: PASS-WITH-GAPS. Sem caminho que apague cargas ou mostre o botão sem prova de rede; as lacunas são de asserção e podem virar tasks de teste (sem mudar código).
**validate_state.py**: `diary-unschedule` -> 0 erros depois deste relatório.

---

## Iteração 1 (arquivada) - reprovada: 19/20 requisitos fixados no resultado do spec; DUNS-20 implementado só pela metade (execuções lidas da cópia não chegam à regra); 20/20 mutantes mortos

**Date**: 2026-12-06
**Spec**: `.specs/features/diary-unschedule/spec.md` (DUNS-01..20)
**Diff range**: `aa908e2..d1556de` (20 commits: T6..T18 e docs; 36 arquivos, +1158/-325; `src` e `tests`: 23 arquivos, +647/-283). Os commits do player (`faa7295`, `f29264e`, `3589079`) estão na faixa mas são verificados em `training-adjustments/validation.md`.
**Verifier**: sub-agente independente (autor != verificador). Sensor e sonda em `git worktree` descartável no scratchpad, removido no fim; `git status --porcelain` real vazio antes e depois. Nenhum código ou teste do repositório alterado.

Veredito em uma linha: a regra nova está correta, discriminada (20/20) e o servidor de produção protege as cargas, mas o app não cumpre DUNS-20 quando o dia vem da rede e as execuções do dia vêm da cópia guardada: o botão aparece (provado por sonda). É a única lacuna que reprova; as demais são menores.

---

## Task Completion

| Task | Status | Notes |
| ---- | ------ | ----- |
| T1..T5 | ✅ Done | verificados na iteração anterior |
| T6 calendário sem a marca | ✅ Done | `e7d7b66` |
| T7 data repetida | ✅ Done | `782484b` |
| T8 logs DUNS-18 | ✅ Done | `5da1ffa` |
| T9 borda só no destructive | ✅ Done | `770b56e` |
| T10..T12 motivos e regra revista | ✅ Done | `86f3d82`, `feafca2`, `6612a1f`, `5a95cb8` |
| T13..T18 correções menores | ⚠️ Partial | T15 (`3e62f95`) cobre `cycle-trainings` e o dia (`exercises`) da cópia, não as execuções da cópia (ver G1) |

---

## Spec-Anchored Acceptance Criteria

| Req | Resultado definido no spec | `file:line` + asserção | Result |
| --- | -------------------------- | ---------------------- | ------ |
| DUNS-01 | Função pura com 6 estados, precedência `concluded`, `loading`, `unconfirmed`, `unsupported`, `unknown_loads`, `removable` | impl. `src/features/diary/domain/removal.ts:31-36`; `tests/diary/removal.test.ts:64-68` (`unsupported`/`loading` vencem `unknown_loads`), `:99-101`, `:128-134` (`concluded` vence cópia, `loading` vence `unconfirmed`); U10, U11, U12 mortos | ✅ PASS |
| DUNS-02 | Botão abaixo de "Abrir treino" quando a regra existe (data não precisa constar), sem execuções, sem carga, nada concluído, tudo da rede | `tests/routes/diario-date.test.tsx:399-400` - `indexOf('Remover agendamento')).toBe(indexOf('Abrir treino') + 1)`; `:543-551` (data fora da lista, lista vazia); `:553-560` (cenário relatado); `tests/diary/removal.test.ts:35-46` | ✅ PASS |
| DUNS-03 | Sem `scheduled_dates` ou consulta falha: sem botão e "Remover agendamento ainda não está disponível." em `textMuted`; carregando: nada | `tests/routes/diario-date.test.tsx:529-541` - texto exato, botão `toBeNull()`; `:590-598` (carregando sem botão nem texto); cor `tests/diary/day-detail.test.tsx:185` - `toBe(colors.textMuted)` | ✅ PASS |
| DUNS-04 | "Treino concluído. Não pode ser desagendado." em `textMuted`, sem botão, para `has_executions` (qualquer entrada), `registered`, `pending`, concluído no aparelho | `tests/routes/diario-date.test.tsx:610-620`, `:622-638`; `tests/diary/removal.test.ts:70-89` (inclui data repetida, U16 morto); cor `tests/diary/day-detail.test.tsx:217-221` | ✅ PASS |
| DUNS-05 | `destructive` transparente, borda e texto `colors.danger`; `primary` igual, sem borda e mesmo tamanho | `tests/ui/button.test.tsx:70-74`; `:77-91` - `flat('Abrir').borderWidth ?? 0).toBe(0)`, `outer(Remover)).toEqual(outer(Abrir))`; U14 morto | ✅ PASS |
| DUNS-06 | Alerta com título, texto exato, "Cancelar"(cancel), "Remover"(destructive), `cancelable` | `tests/routes/diario-date.test.tsx:401-409` - `toHaveBeenCalledWith('Remover agendamento?', 'O treino Treino A de quarta-feira, 2 de dezembro de 2026 deixa de estar agendado. ...', [...], { cancelable: true })` | ✅ PASS |
| DUNS-07 | Cancelar não chama a API | `tests/routes/diario-date.test.tsx:416` - `unschedule).not.toHaveBeenCalled()` | ✅ PASS |
| DUNS-08 | Uma chamada para a data | `tests/routes/diario-date.test.tsx:430-431` - `toHaveBeenCalledTimes(1)`, `toHaveBeenCalledWith(DATE)` | ✅ PASS |
| DUNS-09 | `loading` e toques repetidos ignorados | `tests/routes/diario-date.test.tsx:491-493` - `{ busy: true, disabled: true }`, `toHaveBeenCalledTimes(2)`; `tests/diary/day-detail.test.tsx:229-231` | ✅ PASS |
| DUNS-10 | Offline: desabilitado e "Remover precisa de internet." sem tocar | `tests/routes/diario-date.test.tsx:518-527` | ✅ PASS |
| DUNS-11 | Fica na tela, "Agendamento removido." (alert, `success`), "Nenhum treino agendado..."; mantida junto do erro se a recarga falhar | `tests/routes/diario-date.test.tsx:432-433`; `:262-272` - erro do dia e `getByText('Agendamento removido.')`; cor `tests/diary/day-detail.test.tsx:260` - `toBe(colors.success)`; contraste `tests/ui/theme.test.ts:37-40` - `toBeGreaterThanOrEqual(4.5)`; U08, U09, U15 mortos | ✅ PASS |
| DUNS-12 | 409: mensagem exata, recarrega dia e ciclos, aviso de concluído sem botão | `tests/routes/diario-date.test.tsx:439-452`; ciclos `tests/training/use-unschedule.test.tsx` (UNSCH-10) | ✅ PASS |
| DUNS-13 | 404: "Este dia já não tem treino agendado." e recarga | `tests/routes/diario-date.test.tsx:454-464` | ✅ PASS |
| DUNS-14 | Rede/5xx: mensagem genérica (alert, `danger`), botão mantido | `tests/routes/diario-date.test.tsx:466-477`, `:479-484` (rede); cor `tests/diary/day-detail.test.tsx:267` | ✅ PASS (timeout coberto pelo mesmo ramo `error`) |
| DUNS-15 | Nova remoção apaga a mensagem anterior | `tests/routes/diario-date.test.tsx:490` - `queryByText('Não foi possível remover...')).toBeNull()` | ✅ PASS |
| DUNS-16 | Recarrega só o mês da data; apaga só `calendar:YYYY-MM` do usuário | `tests/training/use-unschedule.test.tsx:260-292`; U13 e U20 mortos | ✅ PASS |
| DUNS-17 | No calendário a data fica sem `day-dot` e o rótulo sem o nome do treino | `tests/routes/diario-date.test.tsx:226-248` - `accessibilityLabel).not.toContain('Treino A')`, `queryAllByTestId('day-dot')).toHaveLength(0)` (antes `toHaveLength(1)`) | ✅ PASS (fechado desde a iteração anterior) |
| DUNS-18 | Sem token, carga ou senha em logs, chaves, params, URLs | `tests/routes/diario-date.test.tsx:497-516` - console de sucesso/409/404/500 `not.toMatch(/40-45|a\.b\.c|corpo-do-erro|88kg|77kg/)`; chaves `:436` | ✅ PASS (fechado desde a iteração anterior) |
| DUNS-19 | Carga `unknown` (sem `concluded`/`unconfirmed`/`unsupported`): sem botão e "Não foi possível confirmar as cargas do dia. Tente de novo mais tarde." em `textMuted` | `tests/routes/diario-date.test.tsx:600-608`; cor `tests/diary/day-detail.test.tsx:193`; U07, U17 mortos | ✅ PASS |
| DUNS-20 | `cycle-trainings` **ou as execuções do dia** da cópia: sem botão e "Não foi possível confirmar agora. Tente de novo mais tarde." | `cycle-trainings` da cópia: `tests/routes/diario-date.test.tsx:562-569`; dia (`exercises`) da cópia: `:571-579`; domínio `tests/diary/removal.test.ts:108-135`. **Execuções da cópia com o dia da rede: sem teste e sem implementação** (`use-day-removal.ts:58` passa `detail.source`, que é a origem de `exercises/{date}`, `use-day-detail.ts:145`; a origem de `exercise-executions` nunca é exposta). Sonda: botão presente | ❌ GAP |

**Status**: ❌ 19/20; DUNS-20 parcial.

**Spec-precision gaps**:

- DUNS-01 chama a entrada de "origem das execuções do dia", mas `DayDetail.source` é a origem do treino (`exercises/{date}`). O spec e o código usam o mesmo nome para coisas diferentes; isso escondeu G1.

---

## Segurança de dados (AD-005): análise adversarial da regra nova

Conceito novo: "o servidor tem a regra quando algum treino traz `scheduled_dates`; a data não precisa constar". A data fora da lista deixa de consultar `has_executions` daquela data, então a prova de "sem cargas" passa a depender só de `exercise-executions` (rede), do aparelho e do 409 do servidor.

| Cenário | Proteção | Evidência | Situação |
| ------- | -------- | --------- | -------- |
| Backend antigo (nenhum treino com `scheduled_dates`) | `unsupported` (`removal.ts:34`) | `diario-date.test.tsx:529-541`; U01 morto | ✅ |
| Ciclo vazio (lista vazia) | `unsupported`: a regra não pode ser confirmada | `removal.test.ts:50`; U01 | ✅ |
| `scheduled_dates: null` vindo do servidor | o esquema é `.optional()` (`src/services/endpoints/diary.ts:71`), `null` falha o Zod: a consulta falha e vira `unsupported` | inspeção | ✅ |
| `cycle-trainings` da cópia | `unconfirmed` (`removal.ts:33`) | `diario-date.test.tsx:562-569`; U05, U19 mortos | ✅ |
| Dia (`exercises`) da cópia | `unconfirmed` | `diario-date.test.tsx:571-579`; U06 morto | ✅ |
| **Execuções da cópia, dia da rede** (rede falha só em `exercise-executions`, ou 5xx) | **nenhuma no app**: `readThrough` devolve a cópia com `source: 'cache'`, `loadsFailed` fica falso, as linhas viram `none`, estado `removable` | sonda no worktree (cópia `executions:10` = `[]`, `getExecutions` rejeita com `network`): `findByRole('button', 'Remover agendamento')` encontrado | ❌ G1 (Major) |
| Execução registrada em outro aparelho depois da cópia | só o 409 do servidor (G1) | - | ⚠️ |
| Carga `unknown` | `unknown_loads` | U07, U17 | ✅ |
| Carga `pending` / rascunho concluído | `concluded`; o hook reconsulta o aparelho antes do `DELETE` (`use-unschedule.ts:64-67`) | U03, U04 | ✅ |
| Data repetida (qualquer entrada com execuções) | `entries.some` (`removal.ts:31`) | `removal.test.ts:82-89`; U16 | ✅ |
| `cycle-trainings` com refetch 4xx e dado antigo mantido pelo TanStack | `use-day-removal.ts:55` usa `cycles.data` (antigo, `source: 'network'`) mesmo com `isError` | inspeção | ⚠️ R2 (Minor): dado antigo da sessão, as cargas ainda vêm da rede e o servidor recusa com 409 |
| Troca de usuário | `userId` capturado antes do `DELETE`; limpeza escopada | iteração anterior (`use-unschedule.test.tsx:276`) | ✅ |
| Corrida (dados mudam com o alerta aberto) e toque duplo | reconsulta do aparelho + `inFlight` + 409 | U-iteração anterior M15/M24; `diario-date.test.tsx:479-495` | ✅ |
| Ambiente sem a regra 409 mas com `scheduled_dates` | não detectável pelo app; o contrato manda publicar T1 e T2 do backend juntos (`training-adjustments/design.md`, G3 anterior). Com G1 aberto, nesse ambiente uma cópia velha de execuções poderia levar a um `DELETE` em cascata | - | ⚠️ depende de G1 e do deploy conjunto |

Conclusão: em produção (regra 409 presente) nenhum caminho apaga cargas; o app, porém, oferece a remoção sem a prova de rede que DUNS-20 exige em um caso.

---

## Discrimination Sensor

Profundidade P0 (ação destrutiva): 20 mutações manuais sobre o código novo. Testes: `tests/diary`, `tests/routes/diario-date.test.tsx`, `tests/training/use-unschedule.test.tsx`, `tests/ui` (368 testes verdes no baseline).

| # | Arquivo | Mutação | Resultado |
| - | ------- | ------- | --------- |
| U01 | `removal.ts:34` | visível sem `scheduled_dates` | ✅ Killed |
| U02 | `removal.ts:31` | ignora `has_executions` | ✅ Killed |
| U03 | `removal.ts:30` | ignora `pending` | ✅ Killed |
| U04 | `removal.ts:31` | ignora concluído no aparelho | ✅ Killed |
| U05 | `removal.ts:33` | cópia tratada como rede (linha removida) | ✅ Killed |
| U06 | `removal.ts:33` | só o dia da cópia tratado como rede | ✅ Killed |
| U07 | `removal.ts:35` | `unknown` com botão | ✅ Killed |
| U08 | `day-detail.tsx:60` | mensagem some no `error` (componente) | ✅ Killed |
| U09 | `use-day-removal.ts:54` | mensagem some no `error` (hook) | ✅ Killed |
| U10 | `removal.ts:31-32` | `loading` antes de `concluded` | ✅ Killed |
| U11 | `removal.ts:34-35` | `unknown_loads` antes de `unsupported` | ✅ Killed |
| U12 | `removal.ts:33-34` | `unsupported` antes de `unconfirmed` | ✅ Killed |
| U13 | `use-unschedule.ts:95` | mês não recarregado | ✅ Killed |
| U14 | `button.tsx:20` | `primary` com borda | ✅ Killed |
| U15 | `src/theme/tokens.ts:14` | `success` claro volta a `#16A34A` (3,15:1) | ✅ Killed |
| U16 | `removal.ts:31` | só a primeira entrada da data (R1) | ✅ Killed |
| U17 | `day-detail.tsx:98` | botão também em `unknown_loads` | ✅ Killed |
| U18 | `day-detail.tsx:34` | `unconfirmed` sem texto | ✅ Killed |
| U19 | `removal.ts:33` | `cycle-trainings` da cópia tratado como rede | ✅ Killed |
| U20 | `use-unschedule.ts:88` | cópia do mês não apagada | ✅ Killed |

**Sensor depth**: P0-full (manual)
**Result**: 20/20 killed. Os mutantes discriminam o que foi implementado; G1 não é um mutante sobrevivente, é comportamento ausente (não há código a mutar), provado pela sonda.

---

## UX e acessibilidade

| Item | Situação |
| ---- | -------- |
| Textos dos motivos | ✅ curtos, sem culpa do aluno, "Tente de novo mais tarde." onde há ação possível; `unsupported` não pede ação (correto: depende do servidor) |
| `unconfirmed` vs `unknown_loads` | ⚠️ Cosmetic: duas frases quase iguais ("Não foi possível confirmar agora." / "...confirmar as cargas do dia.") para causas diferentes; aceitável |
| `unconfirmed` com o selo "Atualizado há" | ✅ o selo já oferece "Tentar de novo" quando o dia é da cópia; quando só `cycle-trainings` é da cópia não há botão de nova tentativa na tela (Minor, R3: o aluno volta e reabre) |
| Leitor de tela | ⚠️ Minor: os motivos são `Text` sem papel; aparecem com a tela (não precisam de `alert`), coerente com o resto do app |
| Contraste (WCAG 2.x) | `success` claro `#15803D`: 4,79:1 em `background` `#F8FAFC`, 5,02:1 em `surface`, 4,58:1 em `surfaceMuted` (AA texto normal ✅). Escuro `#22C55E`: 8,22 / 7,61 / 6,87 ✅. `danger` claro 4,62:1, escuro 4,98:1 ✅; `textMuted` claro 4,55:1 (no limite), escuro 7,30:1 ✅. Antes: 3,15:1 |
| Botão destrutivo desabilitado (offline) | `opacity: 0.6` baixa o contraste do texto; WCAG isenta controles desabilitados e o motivo está em texto ao lado ✅ |
| Altura dos botões | ✅ `primary` sem borda; `destructive` compensa a borda no padding (mesmo tamanho) |

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code | ✅ |
| Surgical changes | ✅ |
| No scope creep | ✅ |
| Matches patterns | ✅ domínio puro + hook + tokens |
| Spec-anchored outcome check | ❌ DUNS-20 parcial |
| Per-layer Coverage Expectation | ⚠️ domínio 1:1 com `daySource` abstrato; a ligação rota -> origem das execuções não tem teste |
| Every test maps to a spec requirement | ✅ |
| Documented guidelines followed: `CLAUDE.md`, `tasks.md` | ✅ (o `CLAUDE.md` ainda não cita `unconfirmed` na linha "Removal in the Diário"; Doc, G4) |

---

## Edge Cases

- [x] Dia `none`/`error`/`loading`: sem botão nem aviso; `error` mantém a mensagem (`diario-date.test.tsx:262-272`).
- [x] `cycle-trainings` carregando: nada; falho: `unsupported`.
- [x] Sem ciclo ativo: `unsupported`.
- [x] Data fora de `scheduled_dates` com a regra: botão (`diario-date.test.tsx:543-560`).
- [x] Mensagem de sucesso mantida em `none` e em `error`.
- [ ] Dia ou `cycle-trainings` da cópia: coberto; **execuções da cópia: não** (G1).

---

## Gate Check

- **Gate command**: `npm run typecheck`, `npm run lint`, `npm test` (3 rodadas), `npx expo-doctor`
- **typecheck**: 0 erros; **lint**: 0 avisos; **expo-doctor**: 20/20
- **Result**: 3 rodadas, cada uma 109 suítes, 1764 passed, 0 failed, 0 skipped, 0 avisos de worker; nenhum processo jest órfão (`ps` antes das rodadas)
- **Test count before (iteração anterior)**: 1716 em 110 suítes
- **Test count after**: 1764 em 109 suítes (+48; a suíte `tests/training/webview-mock.test.tsx` foi removida pelo player novo, `faa7295`, fora desta feature)
- **Failures**: nenhuma

---

## Fix Plans

### Fix 1 (Major, DUNS-20): execuções lidas da cópia não chegam à regra
- **Root cause**: `useDayDetail` expõe só `workout.source` (`use-day-detail.ts:145`); `useDayRemoval` o passa como `daySource` (`use-day-removal.ts:58`). `executions.data.source` é descartado.
- **Fix task**: expor a origem das execuções (por exemplo `loadsSource: executions.data?.source`) ou combinar as duas em `source` só para a regra (`'cache'` se qualquer uma for `'cache'`), sem mudar o selo "Atualizado há" do dia. Teste de rota: cópia `executions:10` = `[]`, `getExecutions` rejeita com `network`, dia e `cycle-trainings` da rede -> "Não foi possível confirmar agora. Tente de novo mais tarde." e sem botão; e o mesmo com a cópia trazendo uma carga -> "Treino concluído...".
- **Done when**: o teste falha no código atual e passa com o fix; renomear `daySource` no spec DUNS-01 para "origem do treino e das execuções do dia".

### Fix 2 (Minor, R2): `cycle-trainings` com erro e dado antigo
- **Fix task**: em `use-day-removal.ts:55`, tratar `cycles.isError` como `error` mesmo com `cycles.data` (ou como `unconfirmed`); teste com refetch 4xx depois de um sucesso.

### Fix 3 (Minor, R3): `unconfirmed` só por `cycle-trainings` sem como tentar de novo
- **Fix task**: decidir no spec se o motivo `unconfirmed` ganha "Tentar de novo" (refetch de `cycle-trainings` e do dia).

### Fix 4 (Doc): `CLAUDE.md` sem o estado `unconfirmed`
- **Fix task**: acrescentar "não foi possível confirmar agora" e "só dados da rede" à linha "Removal in the Diário".

---

## Requirement Traceability Update

| Requirement | Previous Status | New Status |
| ----------- | --------------- | ---------- |
| DUNS-01..19 | Implementing | ✅ Verified |
| DUNS-20 | Implementing | ❌ Needs Fix (Fix 1) |

---

## Summary

**Overall**: ❌ FAIL (iteração 1 de 3). Uma lacuna Major (G1/Fix 1); o servidor de produção protege as cargas, então não há perda de dados hoje.

**Spec-anchored check**: 19/20; 1 spec-precision gap (nome `daySource`)
**Sensor**: 20/20 killed
**Gate**: 1764 passed (3 rodadas), typecheck, lint e expo-doctor verdes

**What works**: os seis estados e a precedência, os textos dos motivos, a regra "a data não precisa constar", a proteção de cópia para `cycle-trainings` e para o dia, a data repetida, DUNS-17 e DUNS-18 de ponta a ponta, a mensagem no `error`, o contraste e a borda do `Button`.

**Next steps**: Fix 1 (obrigatório), Fix 2-4 a critério do responsável; nova re-verificação (iteração 2).

**validate_state.py**: `diary-unschedule` -> "verdict is FAIL", exit 1 (esperado até o Fix 1).

---

## Histórico

- **Iteração 0** (`97c9110..4ee548a`, 2026-12-06): PASS-WITH-GAPS, 18 requisitos, 29/29 mutantes mortos. Lacunas: DUNS-17 sem ponta a ponta, R1 (`.find` de uma entrada), R2 (cópia guardada), DUNS-18 em logs, mensagem perdida no `error`, borda de 1 px no `primary`, contraste 3,15:1 do `success`. Todas fechadas nesta faixa (T6..T18), exceto a parte "execuções da cópia" de R2 (agora G1).
- **Iteração 1** (`aa908e2..d1556de`): reprovada, DUNS-20 sem a origem das execuções (G1 Major), R2 e R3 Minor; 20/20 mutantes mortos.
- **Iteração 2** (`2e3d8e1..f40d3fe`, T19..T21): PASS-WITH-GAPS. G1, R2 (F2) e R3 (F3) fechados no código; 5 sondas; 10/13 mutantes não equivalentes mortos (V07, V08, V12 sobrevivem: lacunas de teste); 1798 testes x3. Lição L-015.

---

## Re-verificação independente, iteração 3 (2026-12-07)

**Verifier**: sub-agente independente (autor != verificador), re-verificação restrita às lacunas abertas. HEAD `be1395b`. Gate na árvore real: typecheck 0, lint 0, 149 suítes e 2545 testes passaram, nenhum pulado. Mutantes em `git worktree` descartável, removido no fim. Nenhum código ou teste alterado.

| Lacuna da iteração 2 | Evidência agora | Mutante | Situação |
| -------------------- | --------------- | ------- | -------- |
| G1 (V07, selo de cópia) | `tests/diary/day-detail.test.tsx` "the "Tentar de novo" of the copy label reloads the day and cycle-trainings too" | morto | Fechada |
| G1 (V08, aviso de cargas) | mesmo bloco, caso do aviso de cargas | morto | Fechada |
| G2 (V12, recarga falha com dado antigo) | `tests/routes/diario-date.test.tsx` "executions read from the network whose reload then fails" | morto | Fechada |
| R4 (mensagem sobrevive à troca de `date`) | `grep setParams src` sem ocorrência | - | Inalcançável, mantida como Cosmetic |
| R5 (dado de rede antigo na sessão) | reconsulta do aparelho e 409 do servidor | - | Risco aceito |

**Mudanças novas sem regressão**: `d6fc9be` (botão com 44 pt) mantém DUNS-05 (mesmo tamanho, `tests/ui/button.test.tsx`). `be1395b` muda só o bloco de frequência cardíaca em `day-detail.tsx`, fora da regra de remoção.

**Precisão do spec (baixa)**: DUNS-01 cita só a origem das execuções, e DUNS-20 exige também a origem do dia. Vale o DUNS-20, que o código segue.

**Sensor**: 3 de 3 mortos (V02 segue equivalente). **Aparelho**: a remoção no Diário não tem relato de teste. **Rastreabilidade**: DUNS-01 a DUNS-20 marcados como `Verified` em `spec.md`.
