# exercise-toggle Validation

**Date**: 2026-12-07
**Spec**: `.specs/features/exercise-toggle/spec.md`
**Diff range**: app `8ec56c5..9928881` (correções da rodada 3 em `9c2d8a5..9928881`), servidor (repositório privado) `e9df7ecd..4cd1ca40`
**Rodada**: 3 de 3
**Verifier**: sub-agente independente (autor diferente do verificador)

**Verdict: FAIL**

Os achados da rodada 2 foram corrigidos nas leituras feitas pela tela. Resta o mesmo erro de data no aquecimento do treino de hoje (T1), um caso estreito depois de "Descartar" (T2) e 2 mutantes. Esta foi a última das 3 rodadas, então a decisão de corrigir ou aceitar passa ao responsável.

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
| TOG-09 | Registro do dia conclui, salvo mudança feita depois da leitura. Leitura mais nova sem registro desmarca | `tests/training/draft-store.test.ts:542`, `:551`, `:720`, `:732`, `:742`, `:755`, `:826`, `:838`, `:856`, `tests/training/use-workout.test.tsx:164`, `tests/training/outbox-engine.test.ts:1038`, `tests/training/read-date.test.ts:8`. O aquecimento do treino de hoje ainda data a leitura pela chegada (T1) | Bug |
| TOG-14 | Verde "Concluído", envio abaixo, conta na barra | `tests/training/exercise-card.test.tsx:319`, `tests/training/use-workout.test.tsx:134`. Concluído e alterado não mostra linha de envio (`src/features/training/components/status-badge.tsx:30`) | Spec-precision gap |
| TOG-15 | Cinza "Não concluído" | `tests/training/exercise-card.test.tsx:311` cor `textMuted` | PASS |
| TOG-16 | Permanece no exercício | `tests/routes/training-route.test.tsx:341` "Exercício 1 de 3" | PASS |
| TOG-10 | Pergunta com texto e botões, sem gravar nem enviar | `tests/training/exercise-card.test.tsx:272`, `tests/training/draft-store.test.ts:669`, `:768`, `:776`, `:789` | PASS, ver T1 |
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
| Descartar mantém o que o servidor tem | `tests/training/draft-store.test.ts:789` `loads` `['55']`, `:838` pergunta mantida, `:856` carga vazia e depois a do servidor | PASS, ver T2 |

## Situação dos achados anteriores (reproduções repetidas)

Os achados B1 a B5 da rodada 1 seguem corrigidos. B6 (botão no mesmo lugar) foi mantido por pedido do responsável.

| Achado da rodada 2 | Situação |
| ------------------ | -------- |
| R1 leitura datada pela chegada | corrigido em `readThrough`, a pergunta volta a aparecer. Aberto em `prefetchToday` (T1) |
| R2 "Descartar" mostrava a última sessão como salva | corrigido na leitura seguinte, resta T2 |
| R3 rascunhos lidos antes da fila | corrigido no código, sem teste que o prove (N19) |
| R4 resposta trocava o texto digitado | confirmado que segue de R1: o que foi digitado depois do pedido vence a resposta |
| Mutantes N3, N5, N8 | N5 e N8 mortos, N3 continua vivo |

## Achados da rodada 3 (reproduzidos em cópia descartável)

- **T1, média.** `src/features/training/queries.ts:170`: `prefetchToday` guarda a cópia com a hora em que a resposta chegou. Cenário: o app abre com sinal fraco e pede o treino de hoje. O aluno conclui A, o envio é confirmado e só depois chega a resposta calculada antes do envio. Mais tarde, sem sinal, o treino abre pela cópia e A aparece "Não concluído". Ao concluir B, o último outro, não há pergunta, e o servidor conclui para sempre quando recebe B. Exige respostas fora de ordem. Correção: guardar a hora antes do pedido, com teste.
- **T2, baixa.** `draft-store.ts:416` a `:429`: depois de "Descartar", o card fica "Salvo no servidor" com a carga vazia (ou a de uma leitura anterior ao envio) até chegar uma leitura mais nova. Se o aluno marcar uma série ou digitar antes disso, a espera é perdida, as leituras seguintes são ignoradas e "Salvar alteração" grava a carga vazia por cima dos 60 kg do servidor. Exige alteração recusada, descarte e toque antes da releitura.
- A cópia guardada antiga não desmarca depois do descarte (`updated_at` negado), e "Desmarcar" depois do descarte continua apagando no servidor.
- Risco residual, não reproduzido: um envio que estourou o tempo no app e ainda está sendo processado pode ser gravado depois da exclusão. Encerrar o app entre a exclusão no servidor e a escrita local, com o item ainda na fila, recria o registro.

## Migração local (schema 1 para 2)

`tests/local-store/migrations.test.ts:119` mantém os rascunhos e marca os concluídos como possivelmente enviados. A migração roda em uma transação e é protegida pela versão. Sem achado. Consequência conservadora: um concluído antes da atualização e nunca enviado exige internet para desmarcar.

## Compatibilidade e ordem de publicação

- O app já instalado ignora o campo novo `recorded`. O peso resolvido não mudou.
- O app novo funciona com o servidor antigo, mas não vê registros que não estejam no aparelho, então a pergunta de TOG-10 pode faltar. Publicar o servidor antes do app.
- Com o servidor antigo, depois de "Descartar" a carga fica vazia, porque não há `recorded` para preenchê-la.

## Discrimination Sensor

Cópia descartável. `git status --porcelain` dos dois repositórios igual ao inicial depois da limpeza.

Os mutantes M6, M11, M15, M20, M25, S7, N1 e N4 a N10 morrem. Novos desta rodada, sobre as correções:

| Mutante | Local | Falha injetada | Resultado |
| ------- | ----- | -------------- | --------- |
| N3 | `draft-store.ts:163` | leitura desmarca item ainda na fila | **sobreviveu** |
| N15 | `queries.ts:78` | leitura volta a ser datada pela chegada | morto |
| N16 a N18 | `draft-store.ts:100`, `:117`, `:167` | espera por leitura após descartar | mortos |
| N19 | `draft-store.ts:151` | volta a ler os rascunhos antes da fila | **sobreviveu** |
| N20 a N22, N28 | `draft-store.ts:420` a `:429` | valores e estado gravados pelo descarte | mortos |
| N23 | `exercise-card.tsx:55` | o descarte não pede a releitura | morto |

N3 não é equivalente: o teste de `draft-store.test.ts:826` só olha o estado enquanto o item está na fila. Com a falha, depois do envio o exercício vira "Não concluído" e o seguinte conclui o treino sem perguntar. N19 também não é: uma confirmação entre as duas leituras desmarca o registro enviado. N2 (`<=` por `<`) e N24 (relê também quando o descarte falha) sobreviveram e foram contados como equivalentes.

**Sensor depth**: P0 (integridade de dados)
**Result**: 23 de 25 mortos - FAIL

## Code Quality

Mudanças pequenas e no padrão do repositório (repositórios por usuário, fila única, tokens). Cobertura por camada incompleta para a releitura após desmarcar e para o contrato do campo `recorded` (ver session-load).

## Gate Check

- App: `npm run typecheck && npm run lint && npm test`, 173 suítes e 2958 testes passaram (antes da feature 2873, mais 85).
- Servidor (sem mudança nesta rodada): pytest da suíte completa, 436 testes e 42 subtestes passaram (antes 423, mais 13).
- Nenhum teste pulado.

## Fix Plans

1. T1: datar a cópia do aquecimento pelo início do pedido, com teste de resposta atrasada.
2. N3: no teste do item na fila, enviar a fila depois da leitura mais nova e conferir que segue concluído.
3. N19: teste com a confirmação entre as duas leituras locais.
4. T2: manter a espera enquanto o aluno não digitar a carga, ou não oferecer "Salvar alteração" antes da releitura.

## UX para registrar

Diferenciar o botão "Desmarcar exercício" (secundário) e conferir em aparelho Android e iOS o foco do leitor de tela depois que o botão tocado troca de lugar.

## Interactive UAT

Não realizado. Falta teste em aparelho: janela de confirmação nos dois sistemas, voltar do Android e desmarcar sem sinal.

## Requirement Traceability

Verificados: TOG-01 a TOG-08 e TOG-11 a TOG-16. Precisa de correção: TOG-09 (e com ele a garantia de TOG-10).
