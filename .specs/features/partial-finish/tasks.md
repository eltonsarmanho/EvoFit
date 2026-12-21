# partial-finish Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, adequacy review, Verifier, discrimination sensor).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

**Sem commit.** O responsável pediu para não commitar ao implementar. Cada tarefa termina com o gate verde e a marcação aqui. O Verifier trabalha em cópia dos arquivos.

**Servidor.** As fases 1 e 2 editam o repositório `../DashboardMonitoramentoTreinos` e só começam com o aval explícito do responsável. Migração e publicação pedem outro aval.

---

**Design**: `.specs/features/partial-finish/design.md`
**Status**: Implementadas (T1 a T27), sem commit. Verificação independente: PASS na terceira rodada (`validation.md`).

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec - confirm before Execute. Guidelines found: `CLAUDE.md` do app e do servidor, `jest.config.js`.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Domínio e store do app | unit | Todos os ramos, um para um com os critérios e casos de borda | `tests/{training,diary,share}/*.test.ts` | `npm test` |
| Componentes do app | unit | Caminho feliz, bordas e acessibilidade | `tests/{training,diary}/*.test.tsx` | `npm test` |
| Rotas e banco local | integration | Caminho feliz, bordas e falhas | `tests/{routes,local-store,diary}/*` | `npm test` |
| Schema do servidor | unit | Valores aceitos e recusados | `tests/exercise_history/*.py` | `DATABASE_URL=sqlite:// venv/bin/pytest -q` |
| Rotas, serviços e migração do servidor | integration | Caminho feliz, bordas e falhas | `tests/{exercise_history,plan_generation}/*.py` | `DATABASE_URL=sqlite:// venv/bin/pytest -q` |
| Modelo e documentação | none | Só o gate | - | gate |

## Gate Check Commands

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| quick | Tarefas do app com testes | `npm test` |
| build | Fim de fase do app | `npm run typecheck && npm run lint && npm test` |
| server | Tarefas do servidor | `DATABASE_URL=sqlite:// venv/bin/pytest -q -p no:warnings` (na pasta do servidor) |

---

## Execution Plan

### Phase 1: Servidor, dados e rotas

```
T1 → T2 → T3 → T4 → T5
```

### Phase 2: Servidor, leitores

```
T6 → T7 → T8 → T9
```

### Phase 3: App, dados

```
T10 → T11 → T12 → T13 → T14 → T15 → T16 → T17
```

### Phase 4: App, tela de treino

```
T18 → T19 → T20 → T21 → T22 → T23
```

### Phase 5: App, Diário, Progressão e compartilhar

```
T24 → T25 → T26
```

### Phase 6: Documentação

```
T27
```

---

## Task Breakdown

### T1: Colunas do pulado no modelo

**What**: Colunas `status` e `skip_reason` em `ExerciseExecution`
**Where**: `../DashboardMonitoramentoTreinos/db/models.py`
**Depends on**: None
**Reuses**: Modelo atual
**Requirement**: SRV-01

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Registro criado sem os campos fica `done` e sem motivo
- [x] Gate check passes, sem testes removidos

**Tests**: none
**Gate**: server

---

### T2: Script de migração

**What**: Acrescentar as duas colunas sem tocar nos dados, podendo rodar de novo
**Where**: `../DashboardMonitoramentoTreinos/Script/add_execution_status_migration.py`
**Depends on**: T1
**Reuses**: `Script/add_free_training_migration.py`
**Requirement**: SRV-08

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Banco antigo migrado tem todos os registros `done` e o resto igual
- [x] Rodar duas vezes não falha
- [x] Gate check passes, sem testes removidos

**Tests**: integration
**Gate**: server

---

### T3: Schema com status e motivo

**What**: Campos opcionais, validador do motivo e campos na resposta
**Where**: `../DashboardMonitoramentoTreinos/api/schemas/diary.py`
**Depends on**: T2
**Reuses**: `IndividualizedExerciseBase`
**Requirement**: SRV-01, SRV-04

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Motivo com `done`, sem status ou com código desconhecido dá 422
- [x] Gate check passes, sem testes removidos

**Tests**: unit
**Gate**: server

---

### T4: Upsert do pulado

**What**: `POST` e `PUT` de execuções gravam e revertem o pulado, sem registrar o motivo em log
**Where**: `../DashboardMonitoramentoTreinos/api/routes/diary.py`
**Depends on**: T3
**Reuses**: Upsert e `record_completion` atuais
**Requirement**: SRV-02, SRV-03, SRV-05, SRV-06

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Pulado fica com 0 séries e sem carga mesmo com outros valores no corpo
- [x] Último registro pulado conclui o dia
- [x] Reenvio não cria outra linha
- [x] Envio sem `status` sobre um pulado vira `done` sem motivo
- [x] `PUT` com carga sobre um pulado vira `done`
- [x] Gate check passes, sem testes removidos

**Tests**: integration
**Gate**: server

---

### T5: Leituras do dia e das execuções

**What**: `status`, `skip_reason`, `can_skip` e `last_session_weight` sem pulados
**Where**: `../DashboardMonitoramentoTreinos/api/routes/diary.py`
**Depends on**: T4
**Reuses**: `exercises/{date}` atual
**Requirement**: SRV-07, SRV-10

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] As duas rotas devolvem os campos
- [x] O dia traz `can_skip: true`
- [x] A última sessão ignora o pulado
- [x] Gate check passes, sem testes removidos

**Tests**: integration
**Gate**: server

---

### T6: Relatórios ignoram o pulado

**What**: Pulado fora de realizados, séries, volume, carga e frequência, listado como não feito com motivo
**Where**: `../DashboardMonitoramentoTreinos/api/routes/reports.py`
**Depends on**: None
**Reuses**: `_build_strength_item`
**Requirement**: SRV-09

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Dia só com um pulado tem 0 realizado, 0 série e 0 volume para ele
- [x] A carga planejada não entra no histórico
- [x] O item sai como não feito com o motivo
- [x] Gate check passes, sem testes removidos

**Tests**: integration
**Gate**: server

---

### T7: Progressão dos ciclos sem pulado

**What**: Não acrescentar ponto para o pulado, nem cair na carga padrão
**Where**: `../DashboardMonitoramentoTreinos/api/routes/training_cycles.py`
**Depends on**: T6
**Reuses**: `tests/exercise_history/test_cycle_progression.py`
**Requirement**: SRV-10

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Série do exercício sem ponto na data pulada
- [x] Dia todo pulado não conta como treino executado
- [x] Gate check passes, sem testes removidos

**Tests**: integration
**Gate**: server

---

### T8: Plano sem carga do pulado

**What**: O contexto do plano não usa o pulado como ponto de carga
**Where**: `../DashboardMonitoramentoTreinos/api/services/plan_generation/context_builder.py`
**Depends on**: T7
**Reuses**: `weights_map` atual
**Requirement**: SRV-11

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Progressão do contexto igual com ou sem a data pulada
- [x] Gate check passes, sem testes removidos

**Tests**: integration
**Gate**: server

---

### T9: Plano conta os pulados (P2)

**What**: Vezes pulado e motivos por exercício no contexto
**Where**: `../DashboardMonitoramentoTreinos/api/services/plan_generation/context_builder.py`
**Depends on**: T8
**Reuses**: Contexto atual
**Requirement**: SRV-12, SRV-13

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] 2 pulados por dor aparecem como 2 e dor
- [x] Sem pulados o contexto é igual ao de hoje
- [x] Gate check passes, sem testes removidos

**Tests**: integration
**Gate**: server

---

### T10: Cliente da API

**What**: `can_skip`, `status` e `skip_reason` nos schemas e no `postExecution`
**Where**: `src/services/endpoints/diary.ts`
**Depends on**: None
**Reuses**: Schemas Zod atuais
**Requirement**: SHOW-06

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Resposta sem os campos continua válida
- [x] Corpo de um feito é igual ao de hoje
- [x] Gate check passes, sem testes removidos

**Tests**: unit
**Gate**: quick

---

### T11: Domínio do pulado

**What**: Códigos, rótulos e corpo do registro pulado
**Where**: `src/features/training/domain/skip.ts`
**Depends on**: T10
**Reuses**: `domain/payload.ts`
**Requirement**: SKIP-01, SKIP-03

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Quatro códigos com os rótulos da spec
- [x] Corpo com 0 séries, carga vazia, `status` e motivo ou `null`
- [x] Gate check passes, sem testes removidos

**Tests**: unit
**Gate**: quick

---

### T12: Próximo pendente

**What**: Função que acha o próximo pendente dando a volta
**Where**: `src/features/training/domain/next-pending.ts`
**Depends on**: T11
**Reuses**: Nenhum
**Requirement**: NEXT-02, NEXT-03

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Exercício 1 com o 2 concluído leva ao 3
- [x] Do último volta ao primeiro pendente
- [x] Sem pendente devolve `null`
- [x] Gate check passes, sem testes removidos

**Tests**: unit
**Gate**: quick

---

### T13: Coluna local do motivo

**What**: Migração que acrescenta `drafts.skip_reason`
**Where**: `src/services/local-store/migrations.ts`
**Depends on**: T12
**Reuses**: Migração de `tried`
**Requirement**: PART-11

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Banco da versão anterior migra sem perder rascunhos
- [x] Gate check passes, sem testes removidos

**Tests**: integration
**Gate**: quick

---

### T14: Rascunho guarda o motivo

**What**: `upsertDraft` e `DraftRow` com `skip_reason`
**Where**: `src/services/local-store/drafts-repo.ts`
**Depends on**: T13
**Reuses**: `upsertDraft`
**Requirement**: PART-11

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Gravar e ler devolve o motivo
- [x] Rascunho comum fica com `NULL`
- [x] Gate check passes, sem testes removidos

**Tests**: integration
**Gate**: quick

---

### T15: Estado pulado no rascunho

**What**: Restaurar o pulado do servidor e do aparelho e expor `selectSkipped`
**Where**: `src/features/training/draft-store.ts`
**Depends on**: T14
**Reuses**: `restoredItem`, `recordedItem`
**Requirement**: PART-10, SHOW-02

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Registro `skipped` lido do servidor aparece como pulado com o motivo
- [x] Pulado ainda na fila continua pulado ao reabrir
- [x] Gate check passes, sem testes removidos

**Tests**: unit
**Gate**: quick

---

### T16: Encerrar o treino

**What**: Conclusão retida e `finishWorkout` numa transação
**Where**: `src/features/training/draft-store.ts`
**Depends on**: T15
**Reuses**: `concludeExercise`
**Requirement**: PART-06, PART-07, PART-09, PART-11, SKIP-02, SKIP-04

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Conclusão que fecharia o treino não grava nada
- [x] `finishWorkout` enfileira a retida e um pulado por pendente
- [x] Falha no meio não deixa nada na fila
- [x] Sem chamar `finishWorkout` nada é gravado, nem o motivo
- [x] Gate check passes, sem testes removidos

**Tests**: unit
**Gate**: quick

---

### T17: Dados do resumo no hook

**What**: Feitos sem contar pulados, pendentes, pulados e `canSkip`
**Where**: `src/features/training/use-workout.ts`
**Depends on**: T16
**Reuses**: `useWorkout`
**Requirement**: PART-02, SHOW-06

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Treino 3 feitos e 2 pulados mostra 3 de 5
- [x] `canSkip` falso sem o campo na resposta
- [x] Gate check passes, sem testes removidos

**Tests**: unit
**Gate**: quick

---

### T18: Selo "Não feito"

**What**: Selo do pulado com o motivo em texto
**Where**: `src/features/training/components/status-badge.tsx`
**Depends on**: None
**Reuses**: `StatusBadge`
**Requirement**: PART-10

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] "Não feito · Dor" e "Não feito" sem motivo
- [x] Gate check passes, sem testes removidos

**Tests**: unit
**Gate**: quick

---

### T19: Séries e carga desligáveis

**What**: `disabled` em `SetTable`, repassado aos dois formatos
**Where**: `src/features/training/components/set-table.tsx`
**Depends on**: T18
**Reuses**: `SingleLoad`, `PyramidSets`
**Requirement**: PART-10

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Desligado, nenhum toque ou texto muda o rascunho
- [x] Leitor de tela anuncia o estado desativado
- [x] Gate check passes, sem testes removidos

**Tests**: unit
**Gate**: quick

---

### T20: Cartão conclui na última série

**What**: Concluir na última série, `onConcluded`, sem alerta, e pulado somente leitura
**Where**: `src/features/training/components/exercise-card.tsx`
**Depends on**: T19
**Reuses**: `conclude` do cartão
**Requirement**: NEXT-01, NEXT-07, PART-09, PART-10

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Marcar a última série conclui e chama `onConcluded`
- [x] Exercício já concluído não chama
- [x] Carga inválida não conclui
- [x] Pulado sem "Concluir", "Salvar" ou "Desmarcar"
- [x] Gate check passes, sem testes removidos

**Tests**: unit
**Gate**: quick

---

### T21: Resumo do treino

**What**: Contadores, listas, motivos, botão em destaque e confirmação
**Where**: `src/features/training/components/workout-summary.tsx`
**Depends on**: T20
**Reuses**: `Button`, `Alert`, `minTouch`
**Requirement**: PART-02, PART-03, PART-04, PART-05, PART-07, PART-08, PART-12, SKIP-01, SKIP-02, SKIP-05, SHOW-06

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Textos iguais aos da spec, no singular e no plural
- [x] Retorno de fim de treino com e sem pendentes (PART-12)
- [x] No máximo um motivo por exercício, com "✓"
- [x] Servidor antigo: botão desativado com a frase
- [x] Sem pendentes, "Concluir treino" e a confirmação atual
- [x] Todos pulados permite encerrar com "0 de N feitos"
- [x] Gate check passes, sem testes removidos

**Tests**: unit
**Gate**: quick

---

### T22: Aviso com Desfazer (removido em 2026-12-21)

**What**: Barra de 6 segundos anunciada ao leitor de tela
**Where**: `src/features/training/components/undo-bar.tsx`
**Depends on**: T21
**Reuses**: `useAnnounce`
**Requirement**: NEXT-04

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Some após 6 segundos
- [x] Texto anunciado
- [x] Gate check passes, sem testes removidos

**Tests**: unit
**Gate**: quick

---

### T23: Tela de treino

**What**: Resumo no paginador, rolagem ao pendente, Desfazer e tela de concluído
**Where**: `src/app/training/[date].tsx`
**Depends on**: T22
**Reuses**: `goTo`, `useReduceMotion`
**Requirement**: PART-01, PART-03, PART-06, PART-11, NEXT-02, NEXT-03, NEXT-04, NEXT-05, NEXT-06, NEXT-08, NEXT-09, SHOW-07

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Resumo é a página depois do último cartão
- [x] Rola após 0,45 s, e não rola se o aluno arrastou
- [x] "Desfazer" volta ao cartão com a última série desmarcada
- [x] Offline, "Treino concluído" com "Pendente de envio"
- [x] Treino Livre sem resumo
- [x] Gate check passes, sem testes removidos

**Tests**: integration
**Gate**: quick

---

### T24: Diário mostra o pulado

**What**: `DayLoad` `skipped` e a linha "Não feito" com motivo
**Where**: `src/features/diary/use-day-detail.ts`
**Depends on**: None
**Reuses**: `ExerciseLoadRow` e `isDone`
**Requirement**: SHOW-01, SHOW-02, SHOW-03

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Linha sem carga e sem séries
- [x] Data com `completed` e pulados marcada como concluída
- [x] Pulado pendente de envio conta para concluir no aparelho
- [x] Gate check passes, sem testes removidos

**Tests**: integration
**Gate**: quick

---

### T25: Progressão sem pulado

**What**: Filtrar registros `skipped`
**Where**: `src/features/diary/use-progression.ts`
**Depends on**: T24
**Reuses**: `loadSession`
**Requirement**: SHOW-04

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Data pulada não vira primeiro nem último registro
- [x] Gate check passes, sem testes removidos

**Tests**: unit
**Gate**: quick

---

### T26: Arte só com os feitos

**What**: `dayShare` ignora os pulados e recusa dia todo pulado
**Where**: `src/features/share/domain/day-share.ts`
**Depends on**: T25
**Reuses**: `dayConclusion`
**Requirement**: SHOW-05, SHOW-08

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Quantidade, grupos, séries e cargas só dos feitos
- [x] Todos pulados não oferece compartilhar
- [x] A arte não cita pulado nem motivo
- [x] Gate check passes, sem testes removidos

**Tests**: unit
**Gate**: quick

---

### T27: Regras no CLAUDE.md

**What**: Registrar o pulado, o resumo e a nova regra de dia concluído
**Where**: `CLAUDE.md`
**Depends on**: None
**Reuses**: Seções atuais
**Requirement**: SHOW-01

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] DIARY-40, conclusão e compartilhar descritos como ficaram
- [x] Gate check passes, sem testes removidos

**Tests**: none
**Gate**: build

---

## Diagram-Definition Cross-Check

| Task | Depends On (task body) | Diagram Shows | Status |
| ---- | ---------------------- | ------------- | ------ |
| T1 | None | None | ✅ Match |
| T2 | T1 | T1 | ✅ Match |
| T3 | T2 | T2 | ✅ Match |
| T4 | T3 | T3 | ✅ Match |
| T5 | T4 | T4 | ✅ Match |
| T6 | None | None | ✅ Match |
| T7 | T6 | T6 | ✅ Match |
| T8 | T7 | T7 | ✅ Match |
| T9 | T8 | T8 | ✅ Match |
| T10 | None | None | ✅ Match |
| T11 | T10 | T10 | ✅ Match |
| T12 | T11 | T11 | ✅ Match |
| T13 | T12 | T12 | ✅ Match |
| T14 | T13 | T13 | ✅ Match |
| T15 | T14 | T14 | ✅ Match |
| T16 | T15 | T15 | ✅ Match |
| T17 | T16 | T16 | ✅ Match |
| T18 | None | None | ✅ Match |
| T19 | T18 | T18 | ✅ Match |
| T20 | T19 | T19 | ✅ Match |
| T21 | T20 | T20 | ✅ Match |
| T22 | T21 | T21 | ✅ Match |
| T23 | T22 | T22 | ✅ Match |
| T24 | None | None | ✅ Match |
| T25 | T24 | T24 | ✅ Match |
| T26 | T25 | T25 | ✅ Match |
| T27 | None | None | ✅ Match |

## Test Co-location Validation

| Task | Code Layer Created/Modified | Matrix Requires | Task Says | Status |
| ---- | --------------------------- | --------------- | --------- | ------ |
| T1 | Colunas do pulado no modelo | none | none | ✅ OK |
| T2 | Script de migração | integration | integration | ✅ OK |
| T3 | Schema com status e motivo | unit | unit | ✅ OK |
| T4 | Upsert do pulado | integration | integration | ✅ OK |
| T5 | Leituras do dia e das execuções | integration | integration | ✅ OK |
| T6 | Relatórios ignoram o pulado | integration | integration | ✅ OK |
| T7 | Progressão dos ciclos sem pulado | integration | integration | ✅ OK |
| T8 | Plano sem carga do pulado | integration | integration | ✅ OK |
| T9 | Plano conta os pulados (P2) | integration | integration | ✅ OK |
| T10 | Cliente da API | unit | unit | ✅ OK |
| T11 | Domínio do pulado | unit | unit | ✅ OK |
| T12 | Próximo pendente | unit | unit | ✅ OK |
| T13 | Coluna local do motivo | integration | integration | ✅ OK |
| T14 | Rascunho guarda o motivo | integration | integration | ✅ OK |
| T15 | Estado pulado no rascunho | unit | unit | ✅ OK |
| T16 | Encerrar o treino | unit | unit | ✅ OK |
| T17 | Dados do resumo no hook | unit | unit | ✅ OK |
| T18 | Selo "Não feito" | unit | unit | ✅ OK |
| T19 | Séries e carga desligáveis | unit | unit | ✅ OK |
| T20 | Cartão conclui na última série | unit | unit | ✅ OK |
| T21 | Resumo do treino | unit | unit | ✅ OK |
| T22 | Aviso com Desfazer | unit | unit | ✅ OK |
| T23 | Tela de treino | integration | integration | ✅ OK |
| T24 | Diário mostra o pulado | integration | integration | ✅ OK |
| T25 | Progressão sem pulado | unit | unit | ✅ OK |
| T26 | Arte só com os feitos | unit | unit | ✅ OK |
| T27 | Regras no CLAUDE.md | none | none | ✅ OK |

## Registro da execução (2026-12-20)

- Correções das verificações 1 e 2 (FAIL): servidor 1164 passed, app 206 suítes e 3707 testes.
- T1 a T9 (servidor): 1159 passed, 1 skipped, 42 subtests. Base anterior 1140. Migração não rodada em banco real.
- T10 a T27 (app): typecheck e lint limpos, 206 suítes e 3684 testes. Base anterior 204 e 3611.
- Testes existentes alterados por mudança aprovada de comportamento: `recorded` com `status` e `skip_reason` (SRV-07), versão do esquema local 3, confirmação "Concluir o treino?" movida do cartão para o resumo (PART-08), tela que anda ao próximo pendente (NEXT-02) e uma página a mais no paginador (PART-01).
- Além das tarefas: `Doc/TDD/TDD_Relatorio.tex` e `Doc/Teoria/Main.tex` no repositório privado, exigidos pelo CLAUDE.md de lá.
