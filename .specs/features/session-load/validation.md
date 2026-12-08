# session-load Validation

**Date**: 2026-12-07
**Spec**: `.specs/features/session-load/spec.md`
**Diff range**: app `8ec56c5..adb78f7` (correções após a rodada 3 em `663f4b0..adb78f7`), servidor (repositório privado) `e9df7ecd..4cd1ca40`
**Rodada**: confirmação após a rodada 3, pedida pelo responsável
**Verifier**: sub-agente independente (autor diferente do verificador)

**Verdict: PASS**

As correções da rodada 3 não mudam a origem da carga na abertura do card. Restam itens baixos, listados abaixo.

## Task Completion

Não há `tasks.md`. Commit `8485e8a` no app e um no servidor, entregues.

## Spec-Anchored Acceptance Criteria

| AC | Resultado esperado | Evidência | Resultado |
| -- | ------------------ | --------- | --------- |
| LOAD-01 | "Última sessão" com peso e data, mesmo após o registro do dia | Servidor: `test_load01_ultima_sessao_continua_depois_do_registro_do_dia`. App: `tests/training/exercise-card.test.tsx:94` texto exato. Nenhum teste do app junta `recorded` com a última sessão | PASS |
| LOAD-02 | Sem peso no ciclo atual não exibe, registros antigos ficam | `tests/training/exercise-card.test.tsx:104`. Servidor: testes de histórico por ciclo e treino (mutante S8 morto). O código só lê | PASS |
| LOAD-03 | Registro do dia, senão última sessão, senão vazio | `tests/training/loads.test.ts:103` a `:119`, `tests/training/draft-store.test.ts:99` `loads` igual a `['']`. `tests/api/diary-endpoints.test.ts:478` mantém `recorded` e a sua ausência | PASS |

## Edge Cases

- Registro do dia sem carga deixa o campo vazio: `tests/training/loads.test.ts:115`. PASS.
- Servidor sem o registro do dia mantém o preenchimento antigo: `tests/training/loads.test.ts:119`. PASS.

## Achados

- **G1** (contrato de `recorded` sem teste): corrigido.
- **G2, baixa, aberto.** Um rascunho nunca concluído criado pela versão anterior guarda o peso do professor. Com uma leitura do dia mais nova sem registro, o valor digitado ou preenchido é mantido.
- **G3** (rascunho vence o registro feito em outro lugar): corrigido para rascunho não concluído. Um rascunho já concluído mantém a própria carga mesmo que o site a corrija depois.
- **G4, baixa, tratada em exercise-toggle.** "Descartar" já não mostra a carga da última sessão como salva: mostra o registro lido ou vazio, e nada é salvo até a releitura (T2 corrigido, em `.specs/features/exercise-toggle/validation.md`).
- **Observação.** O diário do site passa a mostrar "última sessão" também depois do registro do dia.

## Compatibilidade e ordem de publicação

O app já instalado ignora `recorded` e o peso resolvido não mudou (mutante S5 morto). O app novo tolera o servidor antigo (campo opcional). Publicar o servidor antes do app.

## Discrimination Sensor

Cópia descartável. `git status --porcelain` dos dois repositórios igual ao inicial depois da limpeza.

| Mutante | Local | Falha injetada | Resultado |
| ------- | ----- | -------------- | --------- |
| M9, L1, L2, L4 | `domain/loads.ts`, `draft-store.ts` | origem da carga (rodada 1) | mortos |
| L5 | `endpoints/diary.ts:16` | remove `recorded` do schema | morto |
| S1, S2, S5, S8 | servidor | registro, última sessão, compatibilidade, ciclo (rodada 1) | mortos |
| L3 | `exercise-card.tsx:109` (código anterior ao diff) | esconde a última sessão após o registro | sobreviveu, fora do código novo |

Nesta confirmação, N20 e N21 (valores do card após descartar) foram repetidos e morrem. Os demais ficam como na rodada 2, porque o código deles não mudou.

**Sensor depth**: ampliado
**Result**: 9 de 9 mutantes do código novo mortos - PASS

## Code Quality

Mudança mínima, regra em uma função pura, sem recalcular regra do servidor.

## Gate Check

- App: `npm run typecheck && npm run lint && npm test`, 173 suítes e 2963 testes passaram (antes da feature 2873, mais 90).
- Servidor em `4cd1ca40` (sem mudança): pytest da suíte completa em cópia descartável, 436 testes e 42 subtestes passaram. Há trabalho posterior e alheio a estas features no repositório do servidor, não verificado aqui.
- Nenhum teste pulado.

## Fix Plans

1. Opcional (L3): teste do card com registro do dia e última sessão juntos.
2. Opcional (G2): recalcular rascunho nunca concluído e sem edição de carga.

## Interactive UAT

Não realizado.

## Requirement Traceability

Verificados: LOAD-01, LOAD-02, LOAD-03.
