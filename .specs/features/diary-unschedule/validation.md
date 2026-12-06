# diary-unschedule Validation

## Validation: diary-unschedule - PASS-WITH-GAPS (18/18 requisitos com evidência; 16 fixados no resultado exato do spec, 2 parciais; 29/29 mutantes mortos)

**Date**: 2026-12-06
**Spec**: `.specs/features/diary-unschedule/spec.md` (DUNS-01..18)
**Diff range**: `97c9110..4ee548a` (7 commits: spec, T1..T5, docs; 15 arquivos, +882/-24)
**Verifier**: sub-agente independente (autor != verificador). Sensor em `git worktree` descartável no scratchpad (removido, `git worktree prune`). `git status --porcelain` real igual antes e depois (só `.specs/LESSONS.md` e `.specs/lessons.json`, fora do escopo, não tocados). Nenhum código ou teste alterado.

Veredito em uma linha: a regra que protege as cargas (AD-005) está correta e discriminada em domínio, hook e rota; os gates estão verdes. As lacunas são de cobertura de ponta a ponta (DUNS-17 não volta ao calendário no teste; edge case `source: 'cache'` sem teste), um endurecimento barato no domínio (`.find` pega só a primeira entrada da data) e itens de UX menores.

---

## Task Completion

| Task | Status | Notes |
| ---- | ------ | ----- |
| T1 Button `destructive` | ✅ Done | `436140b` |
| T2 `removalState` | ✅ Done | `57ef563` |
| T3 mês recarregado e cópia apagada | ✅ Done | `abf4931` |
| T4 bloco no `DayDetail` | ✅ Done | `0f69cbb` |
| T5 fluxo na rota | ✅ Done | `7a5503a`; docs `4ee548a` |

---

## Spec-Anchored Acceptance Criteria

| Req | Resultado definido no spec | `file:line` + asserção | Result |
| --- | -------------------------- | ---------------------- | ------ |
| DUNS-01 | Função pura devolve `removable`/`concluded`/`hidden` | `tests/diary/removal.test.ts:27` - `toBe('removable')`; `:37` `toBe('hidden')`; `:50` `toBe('concluded')` (impl. `src/features/diary/domain/removal.ts:12-26`) | ✅ PASS |
| DUNS-02 | Botão "Remover agendamento" logo abaixo de "Abrir treino" quando agendado, sem execuções, sem carga, nada concluído no aparelho | `tests/routes/diario-date.test.tsx:338` - `labels.indexOf('Remover agendamento')).toBe(labels.indexOf('Abrir treino') + 1)`; `tests/diary/day-detail.test.tsx:167` | ✅ PASS |
| DUNS-03 | Sem botão nem aviso: sem `scheduled_dates`, data fora da lista, cargas `unknown` (e ciclos falhos) | `tests/routes/diario-date.test.tsx:446-458` - `queryByRole('button', REMOVE)).toBeNull()` + aviso `toBeNull()`; `:461-467` (unknown); `tests/diary/removal.test.ts:30-42` | ✅ PASS |
| DUNS-04 | "Treino concluído. Não pode ser desagendado." em `textMuted`, sem botão, para `has_executions`, `registered`, `pending`, concluído no aparelho | `tests/routes/diario-date.test.tsx:470-479`, `:482-497`; cor: `tests/diary/day-detail.test.tsx:190` - `colorOf(...)).toBe(colors.textMuted)`; `pending` só no domínio `tests/diary/removal.test.ts:47` | ✅ PASS |
| DUNS-05 | `destructive`: fundo transparente, borda e texto `colors.danger`, mesma acessibilidade; `primary` igual | `tests/ui/button.test.tsx:70-74` - `backgroundColor).toBe('transparent')`, `borderColor).toBe(colors.danger)`, texto `toBe(colors.danger)`, primary `toBe(colors.primary)`; `:78-83` busy/disabled | ✅ PASS |
| DUNS-06 | Alerta "Remover agendamento?", texto exato, "Cancelar"(cancel) e "Remover"(destructive) nessa ordem, `cancelable` | `tests/routes/diario-date.test.tsx:339-347` - `toHaveBeenCalledWith('Remover agendamento?', 'O treino Treino A de quarta-feira, 2 de dezembro de 2026 deixa de estar agendado. Você pode agendar de novo depois.', [cancel, destructive], { cancelable: true })` | ✅ PASS |
| DUNS-07 | Cancelar não chama a API | `tests/routes/diario-date.test.tsx:354` - `expect(unschedule).not.toHaveBeenCalled()` (o mock do Alert não toca em nada, equivalente a cancelar) | ✅ PASS |
| DUNS-08 | Uma única chamada para a data | `tests/routes/diario-date.test.tsx:368-369` - `toHaveBeenCalledTimes(1)`, `toHaveBeenCalledWith(DATE)` | ✅ PASS |
| DUNS-09 | Botão em `loading`, toques repetidos ignorados | `tests/routes/diario-date.test.tsx:429-431` - `accessibilityState` `{ busy: true, disabled: true }`, `toHaveBeenCalledTimes(2)` após confirmação repetida; `tests/diary/day-detail.test.tsx:198-200` | ✅ PASS |
| DUNS-10 | Offline: desabilitado + "Remover precisa de internet." sem tocar | `tests/routes/diario-date.test.tsx:440-443` - texto, `{ disabled: true }`, `alertSpy).not.toHaveBeenCalled()` | ✅ PASS |
| DUNS-11 | Permanece na tela, "Agendamento removido." (alert, `success`), "Nenhum treino agendado para este dia." | `tests/routes/diario-date.test.tsx:370-372` - `findByText('Nenhum treino...')`, `getByRole('alert')).toHaveTextContent('Agendamento removido.')`; cor `tests/diary/day-detail.test.tsx:229` - `toBe(colors.success)` | ✅ PASS |
| DUNS-12 | 409: mensagem exata, recarrega dia e ciclos, aviso de concluído sem botão | `tests/routes/diario-date.test.tsx:386-389` - texto exato, aviso, botão `toBeNull()`, `getDay` chamado de novo; ciclos `tests/training/use-unschedule.test.tsx:148` - `getCycles).toHaveBeenCalledTimes(2)` | ✅ PASS |
| DUNS-13 | 404: "Este dia já não tem treino agendado." e recarrega dia e ciclos | `tests/routes/diario-date.test.tsx:400-401` (o dia só vira "Nenhum treino" se for recarregado); ciclos `tests/training/use-unschedule.test.tsx:160` | ✅ PASS |
| DUNS-14 | Rede/timeout/5xx: mensagem genérica (alert, `danger`), botão mantido | `tests/routes/diario-date.test.tsx:412-414` (5xx); rede em `:418-422`; cor `tests/diary/day-detail.test.tsx:236` - `toBe(colors.danger)`. Timeout não exercitado na rota (mesmo ramo `error` do hook) | ✅ PASS |
| DUNS-15 | Nova remoção apaga a mensagem anterior | `tests/routes/diario-date.test.tsx:428` - `queryByText('Não foi possível...')).toBeNull()` | ✅ PASS |
| DUNS-16 | Recarrega só o mês da data, apaga só `calendar:YYYY-MM` desse usuário | `tests/training/use-unschedule.test.tsx:271-276` - `invalidate` com `['calendar', 2026, 12]`, não `11`; cópia do usuário 7 `toBeNull()`, mês 11 e usuário 8 mantidos; `:292` ordem apagar-antes-de-recarregar | ✅ PASS |
| DUNS-17 | Ao voltar ao calendário a data aparece sem a marca | Só indireto: `tests/routes/diario-date.test.tsx:373` - `getMonth.mock.calls.length).toBeGreaterThanOrEqual(2)`. Nenhum teste volta ao calendário nem confere a ausência da marca | ⚠️ Parcial |
| DUNS-18 | Sem token/carga/senha em logs, chaves de query, params ou URLs | `tests/routes/diario-date.test.tsx:374` - chaves sem `a.b.c` ou `40-45`. Logs: o código novo não loga (inspeção); não há asserção de console | ⚠️ Parcial |

**Status**: ⚠️ 16/18 fixados no resultado do spec; DUNS-17 e DUNS-18 parciais.

**Spec-precision gaps**:

- DUNS-17 não diz qual é a "marca" (o `scheduled_training` do mês). A implementação depende da recarga do mês (M13 morto), mas falta a verificação de ponta a ponta.
- DUNS-14 cita "tempo esgotado" e o spec não diz qual `AppApiError.kind` corresponde (o hook trata todo não-409/404 como genérico, o que é aceitável).
- O spec não define o que fazer se duas entradas de `scheduled_dates` tiverem a mesma data com `has_executions` diferente (ver risco R1).
- O spec não define a regra quando `cycle-trainings` ou `exercise-executions` vêm da cópia guardada com o servidor alcançável (ver R2).

---

## Segurança de dados (AD-005): análise adversarial

| Cenário | Proteção | Evidência | Situação |
| ------- | -------- | --------- | -------- |
| Backend antigo sem `scheduled_dates` | `removal.ts:20-22` -> `hidden` | `tests/routes/diario-date.test.tsx:447`; M01 morto | ✅ |
| Data fora da lista (ciclo encerrado) | `.find` sem entrada -> `hidden` | `tests/routes/diario-date.test.tsx:448`; `tests/diary/removal.test.ts:34` | ✅ |
| Ciclos carregando ou falhos | `cycles.data` indefinido -> `hidden` | `tests/routes/diario-date.test.tsx:449`; `tests/diary/removal.test.ts:31-32` | ✅ |
| Cargas `unknown` | `removal.ts:25` -> `hidden` | `tests/routes/diario-date.test.tsx:461`; M05 morto | ✅ |
| Carga registrada/pendente | `removal.ts:23-24` -> `concluded` | `tests/routes/diario-date.test.tsx:470-479`; M02/M03 mortos | ✅ |
| Rascunho concluído no aparelho | `localConcluded` na tela **e** `concludedOnDevice` reconsultado antes do `DELETE` (`use-unschedule.ts:65`) | `tests/routes/diario-date.test.tsx:482`; M04 e M24 mortos | ✅ |
| Concluído em outro aparelho | `executions` da rede -> `registered`; se o `DELETE` ainda sair, 409 do servidor, recarga, aviso | `tests/routes/diario-date.test.tsx:377-389` | ✅ (servidor é a garantia) |
| Corrida toque -> recarga | O hook reconsulta o aparelho no momento da confirmação; o servidor recusa com 409 | M24 morto; UNSCH-10 | ✅ |
| Toque duplo | `inFlight` no hook + `loading` no botão; um 2º alerta confirmado depois do 1º cai em 404 (inofensivo) | `tests/routes/diario-date.test.tsx:417-431`; M15a/M15b/M25 mortos | ✅ |
| Troca de usuário durante a chamada | `userId` capturado antes do `DELETE`; limpeza escopada nesse usuário; cópia de outro usuário intacta | `tests/training/use-unschedule.test.tsx:276` (usuário 8 mantido) | ✅ |
| Data inválida na rota | `useDayDetail` -> `invalid` -> `useDayRemoval` devolve `undefined` (`use-day-removal.ts:54`) | inspeção + testes DIARY-14 existentes | ✅ |
| DELETE com data errada | `unschedule(date)` com a data da rota | M16 morto | ✅ |

Riscos residuais (nenhum Blocker; nenhum caminho em que o app peça o `DELETE` de um dia com carga **conhecida** pelo app):

- **R1 (Minor)** `removal.ts:21` usa `.find`: se a mesma data aparecer em duas entradas (dois treinos, ou dois ciclos sobrepostos) e a primeira tiver `has_executions` falso, a segunda (verdadeira) é ignorada e o botão aparece. O 409 do servidor continua protegendo, mas o app deveria ser conservador: `concluded` se **alguma** entrada da data tiver `has_executions`.
- **R2 (Minor)** Com o servidor alcançável mas `cycle-trainings` e `exercise-executions` caindo para a cópia guardada (5xx), cópias antigas podem dizer "sem execuções" e o botão aparece (o `useIsOnline` só olha a rede do aparelho). A garantia é o 409 do backend novo (a presença de `scheduled_dates` prova que é o backend novo). O spec manda aplicar as mesmas regras com `source: 'cache'`; não há teste desse edge case.

---

## Discrimination Sensor

Profundidade P0 (ação destrutiva sobre dados do aluno): 29 mutações manuais. Testes alvo: `tests/diary`, `tests/routes/diario-date.test.tsx`, `tests/training/use-unschedule.test.tsx`, `tests/ui/button.test.tsx` (312 testes verdes no baseline).

| # | Arquivo | Mutação | Resultado |
| - | ------- | ------- | --------- |
| M01 | `src/features/diary/domain/removal.ts:22` | removível sem `scheduled_dates` | ✅ Killed |
| M02 | `removal.ts:24` | ignora `has_executions` | ✅ Killed |
| M03 | `removal.ts:23` | ignora carga `pending` | ✅ Killed (domínio) |
| M04 | `removal.ts:24` | ignora concluído no aparelho | ✅ Killed (domínio) |
| M05 | `removal.ts:25` | ignora `unknown` | ✅ Killed |
| M06 | `src/features/diary/components/day-detail.tsx:95` | offline não desabilita | ✅ Killed |
| M07 | `src/features/diary/use-day-removal.ts:45-47` | ordem dos botões do Alert invertida | ✅ Killed |
| M08 | `use-day-removal.ts:44` | texto da confirmação | ✅ Killed |
| M09 | `use-day-removal.ts:36` | 409 sem recarregar o dia | ✅ Killed |
| M10 | `use-day-removal.ts:36` | 404 sem recarregar o dia | ✅ Killed |
| M11 | `use-day-removal.ts:33` | mensagem de sucesso sem ponto | ✅ Killed |
| M12 | `src/features/training/use-unschedule.ts:88` | não apaga `calendar:YYYY-MM` | ✅ Killed |
| M13 | `use-unschedule.ts:95` | não recarrega o mês | ✅ Killed |
| M14a | `src/components/ui/button.tsx:19` | texto destrutivo com hex fixo | ✅ Killed |
| M14b | `button.tsx:32` | borda com cor nomeada `'red'` | ✅ Killed |
| M15a | `day-detail.tsx:94` | `busy` não vira `loading` | ✅ Killed |
| M15b | `use-unschedule.ts:56` | sem trava `inFlight` | ✅ Killed |
| M16 | `use-day-removal.ts:32` | `DELETE` com a data errada | ✅ Killed |
| M17 | `use-day-removal.ts:31` | mensagem anterior não some | ✅ Killed |
| M18 | `use-unschedule.ts:61` | mês off-by-one | ✅ Killed |
| M19 | `day-detail.tsx:103` | aviso com `colors.text` | ✅ Killed |
| M20 | `day-detail.tsx:51` | mensagem sem papel `alert` | ✅ Killed |
| M21 | `day-detail.tsx:51` | cores sucesso/erro trocadas | ✅ Killed |
| M22 | `button.tsx:31` | destrutivo com fundo preenchido | ✅ Killed |
| M23 | `day-detail.tsx:60` | mensagem some no estado `none` | ✅ Killed |
| M24 | `use-unschedule.ts:65` | sem reconsulta do aparelho antes do `DELETE` | ✅ Killed |
| M25 | `use-day-removal.ts:57` | `busy` sempre falso | ✅ Killed |
| M26 | `day-detail.tsx:88` | botão também em `concluded` | ✅ Killed |
| M27 | `use-unschedule.ts:96` | não invalida `diary-drafts` | ✅ Killed |
| M28 | `use-unschedule.ts:94` | não recarrega `cycle-trainings` no sucesso | ✅ Killed (UNSCH-07) |

**Sensor depth**: P0-full (manual)
**Result**: 29/29 killed

Nota sobre M03/M04 só com o teste de rota: cada um sobrevive isolado na rota (cada condição cobre a outra no cenário "rascunho concluído não enviado"). Isso é esperado: `pending` exige `concluded_version > 0` (`src/features/diary/use-day-detail.ts:56`), e `concludedDraftDates` lista justamente as datas com `concluded_version > 0` (`src/services/local-store/drafts-repo.ts:102`), então na rota `pending` implica concluído no aparelho. A checagem de `pending` só faz diferença na janela em que `useLocalConcludedDates` ainda carrega (`NO_DATES`), e mesmo aí o hook reconsulta o aparelho antes do `DELETE` (M24 morto). O teste de domínio 1:1 (`tests/diary/removal.test.ts:47`) é a camada certa e basta.

---

## UX

| Item | Situação |
| ---- | -------- |
| Textos exatos (botão, alerta, aviso, offline, mensagens) | ✅ iguais ao spec, mensagens reaproveitadas de `REMOVE_MESSAGES` |
| Ordem do Alert e `cancelable` | ✅ |
| Offline visível sem tocar | ✅ |
| Carregando | ✅ `loading` + `busy` para leitor de tela |
| Acessibilidade | ✅ `accessibilityRole="button"` com rótulo; mensagem com `alert`; alvo de toque igual ao `Button` primário (`spacing.md` vertical) |
| Tokens | ✅ só tokens; `'transparent'` é palavra-chave, não cor de marca |
| Contraste | ⚠️ `colors.success` claro `#16A34A` sobre `#F8FAFC` = 3.15:1 (< 4.5:1 AA para texto normal) em "Agendamento removido."; é um token preexistente, não desta feature. `danger` 4.62:1 e `textMuted` 4.55:1 passam no limite |
| Depois do sucesso | ✅ fica na tela, mensagem + "Nenhum treino agendado"; mês recarregado e cópia apagada |
| Mensagem e estado `error` | ⚠️ Se a recarga do dia após o sucesso falhar (rede caiu), a rota mostra o corpo de erro e a mensagem "Agendamento removido." some (`src/app/(tabs)/diario/[date].tsx` só passa `removal` ao `DayDetail`). Minor |
| Regressão `Button` | ⚠️ Cosmetic: o `primary` ganhou `borderWidth: 1` na cor do fundo (`button.tsx:32-33`), +2 px de altura em todos os botões do app. Sem regressão de comportamento (todos os testes do `Button` e UNSCH-* verdes) |
| Regressão UNSCH-* (Treinos) | ✅ `tests/training/use-unschedule.test.tsx` e `tests/training/training-detail.test.tsx` verdes; a limpeza agora isola cada passo (um erro não pula o seguinte) |

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code | ✅ |
| Surgical changes | ✅ (só `use-unschedule.ts` fora da pasta do Diário, exigido por DUNS-16) |
| No scope creep | ✅ |
| Matches patterns | ✅ hooks + domínio puro + tokens; nenhum `axios` fora de services |
| Spec-anchored outcome check | ⚠️ DUNS-17, DUNS-18 parciais |
| Per-layer Coverage Expectation | ✅ domínio 1:1; rota com sucesso, 409, 404, erro, offline, ocupado |
| Every test maps to a spec requirement | ✅ |
| Documented guidelines followed: `CLAUDE.md`, `tasks.md` | ✅ |

---

## Edge Cases

- [x] Dia `none`/`error`/`loading`: sem botão nem aviso (`use-day-removal.ts:54-56`; `tests/diary/day-detail.test.tsx:224`).
- [x] `cycle-trainings` carregando ou falho = sem `scheduled_dates` (`tests/routes/diario-date.test.tsx:449`).
- [x] Mensagem de sucesso mantida quando o dia vira "Nenhum treino" (`tests/routes/diario-date.test.tsx:370-371`).
- [ ] Dia da cópia guardada (`source: 'cache'`) com as mesmas regras: implementado (a regra não olha `source`), **sem teste** (ver R2).

---

## Gate Check

- **Gate command**: `npm run typecheck && npm run lint && npm test` e `npx expo-doctor`
- **typecheck**: ok; **lint**: ok (0 avisos); **expo-doctor**: 20/20
- **Result**: 3 rodadas de `npm test`, cada uma 110 suítes, 1716 passed, 0 failed, 0 skipped, 0 avisos de worker
- **Test count before feature**: 1673 (testes de `97c9110` sobre o código atual: 1687, menos os 14 de `tests/diary/removal.test.ts`, que não existia)
- **Test count after feature**: 1716
- **Delta**: +43 (removal 14, day-detail 9, rota 15, hook 3, button 2); nenhum teste removido ou enfraquecido

---

## Fix Plans

### Fix 1 (Major de cobertura): DUNS-17 sem verificação de ponta a ponta
- **Root cause**: o teste de rota só conta chamadas a `getCalendarMonth`.
- **Fix task**: em `tests/routes/diario-date.test.tsx`, após o sucesso, trocar o mock do mês para `scheduled_training: null` na data, voltar ao calendário (`router.back()`) e afirmar que a célula da data não tem a marca de treino agendado (pelo rótulo de acessibilidade da célula).
- **Done when**: o teste falha se a invalidação de `diaryKeys.calendar` for removida.

### Fix 2 (Minor, dados): `has_executions` de qualquer entrada da data
- **Root cause**: `removal.ts:21` usa `.find`.
- **Fix task**: filtrar todas as entradas da data; `hidden` se nenhuma; `concluded` se **alguma** tiver `has_executions`. Teste de tabela com duas entradas (falso, verdadeiro) -> `concluded`.

### Fix 3 (Minor): edge case `source: 'cache'` sem teste
- **Fix task**: teste de rota em que `exercises` e `cycle-trainings` vêm da cópia (fetch rejeita com rede) e a cópia tem carga registrada -> aviso de concluído, sem botão. Registrar no spec a decisão sobre R2 (aceitar o 409 como garantia ou esconder o botão quando `cycle-trainings` vier da cópia).

### Fix 4 (Minor): DUNS-18 em logs
- **Fix task**: no teste de sucesso, espiar `console.log/warn/error` e afirmar que nenhuma chamada contém `40-45`, `Bearer` ou a senha de teste.

### Fix 5 (Minor, UX): mensagem perdida se a recarga após o sucesso falhar
- **Fix task**: decidir no spec; se for para manter, passar a mensagem também ao corpo de erro da rota.

### Fix 6 (Cosmetic): borda de 1 px no `Button` primário
- **Fix task**: `borderWidth: destructive ? 1 : 0` (ou compensar o padding) para não mudar a altura dos botões existentes.

---

## Requirement Traceability Update

| Requirement | Previous Status | New Status |
| ----------- | --------------- | ---------- |
| DUNS-01..16 | Implementing | ✅ Verified |
| DUNS-17 | Implementing | ⚠️ Verified (parcial, Fix 1) |
| DUNS-18 | Implementing | ⚠️ Verified (parcial, Fix 4) |

---

## Summary

**Overall**: PASS-WITH-GAPS (pronto para a verificação manual no aparelho; a ação só aparece depois do deploy de `training-adjustments` no backend).

**Spec-anchored check**: 16/18 fixados no resultado do spec; 2 parciais; 4 spec-precision gaps
**Sensor**: 29/29 killed
**Gate**: 1716 passed (3 rodadas), typecheck, lint e expo-doctor verdes

**What works**: a regra de visibilidade (AD-005) em domínio, componente e rota; dupla checagem do aparelho antes do `DELETE`; mensagens, alerta e estados exatos; limpeza escopada por usuário e mês.

**Issues found**: DUNS-17 sem ponta a ponta (Fix 1); `.find` de uma só entrada (Fix 2); edge case de cópia guardada sem teste (Fix 3); logs sem asserção (Fix 4); UX menores (Fix 5, Fix 6).

**Next steps**: rotear Fix 1-4 como tasks; Fix 5-6 a critério do responsável; re-verificação depois.
