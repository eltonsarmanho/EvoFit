# exercise-toggle Validation

**Date**: 2026-12-07
**Spec**: `.specs/features/exercise-toggle/spec.md`
**Diff range**: app `8ec56c5..eb79e24` (última correção em `adb78f7..eb79e24`), servidor (repositório privado) `e9df7ecd..4cd1ca40`
**Rodada**: confirmação após a rodada 3, pedida pelo responsável
**Verifier**: sub-agente independente (autor diferente do verificador)

**Verdict: PASS**

Todos os achados das rodadas anteriores foram corrigidos e V10 agora morre. Restam as observações e o risco residual listados abaixo, além do teste em aparelho.

## Task Completion

Não há `tasks.md`. Uma tarefa por commit (`14d034c`, `8be9727`, `ddfe064`), todas entregues.

## Spec-Anchored Acceptance Criteria

| AC | Resultado esperado | Evidência | Resultado |
| -- | ------------------ | --------- | --------- |
| TOG-01 | "Concluir exercício" enquanto não concluído | `tests/training/exercise-card.test.tsx:311` `names()` igual a `['Concluir exercício']` | PASS |
| TOG-02 | "Desmarcar exercício" no lugar | `tests/training/exercise-card.test.tsx:325` `names()` igual a `['Desmarcar exercício']` | PASS |
| TOG-03 | Sai da fila, cargas mantidas, sem internet | `tests/training/draft-store.test.ts:569` `mockDelete` não chamado, item da fila nulo, `loads` `['62']` | PASS |
| TOG-04 | Apaga no servidor e só depois "Não concluído" | `tests/training/draft-store.test.ts:582` e `:593`, `tests/api/diary-endpoints.test.ts:450` | PASS |
| TOG-05 | Sem internet mantém e exibe o texto | `tests/training/draft-store.test.ts:608` motivo `offline`, `tests/training/exercise-card.test.tsx:367` texto exato | PASS |
| TOG-06 | Servidor não confirma, mantém e exibe o texto | mesmos testes, motivo `failed` | PASS |
| TOG-07 | Desabilitado durante o envio | `tests/training/exercise-card.test.tsx:328` `disabled` verdadeiro | PASS |
| TOG-08 | "Salvar alteração" após mudar | `tests/training/exercise-card.test.tsx:339`. A mudança de séries não é exercitada com o store real | PASS |
| TOG-09 | Registro do dia conclui, salvo mudança feita depois da leitura. Leitura mais nova sem registro desmarca | `tests/training/draft-store.test.ts:542`, `:551`, `:720`, `:732`, `:742`, `:755`, `:826`, `:868`, `:915`, `tests/training/use-workout.test.tsx:164`, `tests/training/outbox-engine.test.ts:1038`, `tests/training/read-date.test.ts:8` e `:24`, `tests/training/draft-store.test.ts:844` | PASS |
| TOG-14 | Verde "Concluído", envio abaixo, conta na barra | `tests/training/exercise-card.test.tsx:319`, `tests/training/use-workout.test.tsx:134`. Concluído e alterado não mostra linha de envio (`src/features/training/components/status-badge.tsx:30`) | Spec-precision gap |
| TOG-15 | Cinza "Não concluído" | `tests/training/exercise-card.test.tsx:311` cor `textMuted` | PASS |
| TOG-16 | Permanece no exercício | `tests/routes/training-route.test.tsx:341` "Exercício 1 de 3" | PASS |
| TOG-10 | Pergunta com texto e botões, sem gravar nem enviar | `tests/training/exercise-card.test.tsx:272`, `tests/training/draft-store.test.ts:669`, `:768`, `:776`, `:789` | PASS |
| TOG-11 | Confirma, conclui e envia | `tests/training/draft-store.test.ts:680` item na fila | PASS |
| TOG-12 | "Voltar" ou fechar mantém | `tests/training/exercise-card.test.tsx:291` botão sem ação, `options` com `cancelable` | PASS |
| TOG-13 | Treino concluído não oferece desmarcar | `tests/training/draft-store.test.ts:657`, `tests/training/exercise-card.test.tsx:350` | PASS |

## Edge Cases

| Caso | Evidência | Resultado |
| ---- | --------- | --------- |
| Treino de um exercício pergunta | `tests/training/draft-store.test.ts:690` | PASS |
| Toques ignorados durante a exclusão | `tests/training/draft-store.test.ts:620` | PASS |
| Outro aluno antes da resposta | `tests/training/draft-store.test.ts:635`, `tests/training/outbox-engine.test.ts:1023` | PASS |
| Servidor diz que já foi concluído | `tests/training/draft-store.test.ts:608` motivo `concluded` | PASS |
| Pergunta durante uma exclusão | `tests/training/draft-store.test.ts:776` | PASS |
| Descartar mantém o que o servidor tem | `tests/training/draft-store.test.ts:789` `loads` `['55']`, `:868` pergunta mantida, `:886` nada é salvo antes da leitura, `:915` carga vazia e depois a do servidor | PASS |

## Situação dos achados anteriores (reproduções repetidas)

Os achados B1 a B5 da rodada 1 seguem corrigidos. B6 (botão no mesmo lugar) foi mantido por pedido do responsável.

| Achado da rodada 2 | Situação |
| ------------------ | -------- |
| R1 leitura datada pela chegada | corrigido em `readThrough`, a pergunta volta a aparecer. Aberto em `prefetchToday` (T1) |
| R2 "Descartar" mostrava a última sessão como salva | corrigido na leitura seguinte, resta T2 |
| R3 rascunhos lidos antes da fila | corrigido no código, sem teste que o prove (N19) |
| R4 resposta trocava o texto digitado | confirmado que segue de R1: o que foi digitado depois do pedido vence a resposta |
| Mutantes N3, N5, N8 | N5 e N8 mortos, N3 continua vivo |

## Achados da rodada 3 e situação (reproduções repetidas)

| Achado | Situação | Evidência |
| ------ | -------- | --------- |
| T1 aquecimento datado pela chegada | corrigido, a pergunta aparece | `read-date.test.ts:24` |
| T2 carga vazia gravada depois de "Descartar" | corrigido, o servidor mantém 60 kg | `draft-store.test.ts:886` |
| N3 e N19 sem teste | corrigidos, os mutantes morrem | `draft-store.test.ts:826` e `:844` |

O estado de espera foi conferido com "Desmarcar" (apaga no servidor e libera), desmarcar sem internet (continua esperando), reabertura do app (continua esperando) e registro removido em outro lugar (libera). "Tentar de novo" e "Descartar" não se aplicam, porque não há item na fila.

## Achado desta confirmação

- **U1** (texto de espera ficava na tela e em todos os cards): corrigido e confirmado pelo hook do card, `tests/training/draft-store.test.ts` "says why only on the card that waits".
- Observação: a tela do treino aberto não relê o dia ao voltar a conexão. É preciso sair e entrar de novo para liberar o card.
- O bloqueio e o texto agora estão na spec.
- Risco residual, não reproduzido: um envio que estourou o tempo no app e ainda está sendo processado pode ser gravado depois da exclusão. Encerrar o app entre a exclusão no servidor e a escrita local, com o item ainda na fila, recria o registro.

## Migração local (schema 1 para 2)

`tests/local-store/migrations.test.ts:119` mantém os rascunhos e marca os concluídos como possivelmente enviados. A migração roda em uma transação e é protegida pela versão. Sem achado. Consequência conservadora: um concluído antes da atualização e nunca enviado exige internet para desmarcar.

## Compatibilidade e ordem de publicação

- O app já instalado ignora o campo novo `recorded`. O peso resolvido não mudou.
- O app novo funciona com o servidor antigo, mas não vê registros que não estejam no aparelho, então a pergunta de TOG-10 pode faltar. Publicar o servidor antes do app.
- Com o servidor antigo, depois de "Descartar" a carga fica vazia e nada pode ser salvo, porque nenhuma leitura traz `recorded`. Só "Desmarcar" libera, o que não existe em treino concluído.

## Discrimination Sensor

Cópia descartável, removida depois. O repositório do app ficou igual ao inicial.

V5 e V8 agora morrem. Os demais mortos da confirmação anterior ficam, porque o código deles não mudou. Novos sobre este diff:

| Mutante | Local | Falha injetada | Resultado |
| ------- | ----- | -------------- | --------- |
| V9 | `draft-store.ts:266` | o texto de espera não some | morto |
| V10 | `draft-store.ts:507` | o card volta a ler o erro comum do treino | morto |

V10 passou a morrer com o teste que lê `useExerciseDraft`, em `tests/training/draft-store.test.ts:953`.

**Sensor depth**: P0 (integridade de dados)
**Result**: 33 de 33 mortos - PASS

## Code Quality

Mudanças pequenas e no padrão do repositório (repositórios por usuário, fila única, tokens). Cobertura por camada incompleta para a releitura após desmarcar e para o contrato do campo `recorded` (ver session-load).

## Gate Check

- App: 173 suítes e 2966 testes passaram, com typecheck e lint sem erros (antes da feature 2873, mais 93).
- Servidor em `4cd1ca40` (sem mudança): 436 testes e 42 subtestes, da confirmação anterior.

## Fix Plans

Nenhum.

## UX para registrar

Diferenciar o botão "Desmarcar exercício" (secundário) e conferir em aparelho Android e iOS o foco do leitor de tela depois que o botão tocado troca de lugar.

## Interactive UAT

Não realizado. Falta teste em aparelho: janela de confirmação nos dois sistemas, voltar do Android e desmarcar sem sinal.

## Requirement Traceability

Verificados: TOG-01 a TOG-08 e TOG-11 a TOG-16. TOG-09 e TOG-10 verificados nesta confirmação.
