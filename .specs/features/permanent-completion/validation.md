# permanent-completion Validation

**Date:** 2026-12-07 (rodadas 1 e 2)
**Verifier:** agente independente (autor diferente do verificador)
**Alvo:** app `2c2085f` e o backend correspondente (repositório privado)
**Verdict: PASS** (rodada 2, restrita às lacunas 1, 2 e 4)

A rodada 1 (`817e6c7`) reprovou. As lacunas 1, 2 e 4 estão fechadas. As lacunas 3 e 5 ficam com o responsável. As seções depois de "Rodada 2" são o registro da rodada 1, com a tabela de critérios atualizada.

## Rodada 2

| Gate | Resultado |
| ---- | --------- |
| Testes do backend (SQLite) | 411 passed, 42 subtests |
| `npm test` | 2873/2873, uma execução |
| `npm run typecheck`, `npm run lint` | sem erros |

| Lacuna | Situação | Evidência |
| ------ | -------- | --------- |
| 1. Janela de publicação | Fechada na operação, segundo o autor: a API anterior ficou parada durante a migração. Não verificado | declaração do autor |
| 2. DONE-02 no app | Fechada | `drafts-repo.ts:112-121` só conta datas com envio na fila e fora de `attention`. `use-local-concluded-dates.ts:46-57` relê `cycle-trainings` quando a data sai da fila. Testes `tests/diary/use-done-dates.test.tsx:123`, `tests/local-store/drafts-repo.test.ts:186` |
| 4. Testes | Fechada | Testes novos do backend (trocar o treino, tirar o treino do ciclo, momento preservado), `tests/routes/diario-index.test.tsx:251`, `tests/api/diary-calendar-endpoints.test.ts:76` |

Sondas com a fila real e SQLite em memória (cópia descartável):

| Situação | Observado |
| -------- | --------- |
| Envio confirmado | `cycle-trainings` é relido e a conclusão do servidor assume. A marca some por um instante entre as duas leituras |
| Leitura iniciada antes do envio e respondida depois | A tela fica certa, mas a resposta antiga regrava a cópia guardada (`queries.ts:137` não passa `signal`) |
| Sem internet logo depois do envio | A cópia anterior ao envio é lida: a data volta a aparecer não concluída até uma nova leitura dar certo |
| Todos os registros recusados | Não conclui. O aparelho continua vendo os registros |
| Um recusado e outro esperando | Conclui enquanto o outro espera, porque o rascunho recusado entra na contagem |
| Progressão, remoção e Início depois do envio | Continuam vendo os registros enviados (`progression-list.tsx:57`, `use-day-removal.ts:21`, `use-home.ts:39`) |
| Concluir sem internet com a tela já montada | A marca não atualiza, pois a leitura local só é refeita em eventos da fila (`use-local-concluded-dates.ts:35`). Anterior a esta correção |

Sensor da rodada 2:

| Mutação | Resultado |
| ------- | --------- |
| Sobreviventes da rodada 1: trocar treino sem recusa, tirar do ciclo apaga concluída, momento sobrescrito, grade do Diário sem calendário, schema sem `completed` | morta (5/5) |
| Contagem ignora a fila, recusado conta como esperando, remoção e Início só veem o não enviado | morta (3/3) |
| Fila de outro usuário conta | sobreviveu (sem efeito prático: o agendamento é de um só aluno) |
| Sem reler `cycle-trainings` depois do envio (`use-local-concluded-dates.ts:54`) | **sobreviveu** |
| Progressão só vê o não enviado (`progression-list.tsx:57`) | **sobreviveu** (o mock do teste dá as mesmas datas aos dois hooks) |

8 de 11 mortas. A mutação do bloqueio de linha não foi repetida (o SQLite ignora, conferido na rodada 1).

Pendências, nenhuma reprova:

- **Sem internet depois do envio** (média): o aluno vê como não concluído o treino que acabou de enviar. É o efeito da regra pedida na rodada 1.
- **Testes** (baixa): a releitura depois do envio e a Progressão com registros já enviados não têm teste que discrimine.
- **Teste com data fixa** (baixa): o teste de tirar o treino do ciclo deixa de discriminar depois de 2027-01-05.
- **Menores** (baixa): marca piscando no envio, cópia regravada por resposta antiga, recusado contado enquanto outro espera e marca sem atualizar ao concluir sem internet.

## Gates (rodada 1)

| Gate | Resultado |
| ---- | --------- |
| Testes do backend (SQLite) | 408 passed, 42 subtests |
| `npm test` | 2869/2869 em duas execuções. Na primeira falhou 1 (`tests/routes/diario-date.test.tsx:495`, "404: gone message"), que passa isolado: instável |
| `npm run typecheck`, `npm run lint` | sem erros |
| Migração em PostgreSQL 18 local descartável | ver abaixo |

## Critérios de aceitação

| ID | Resultado | Evidência |
| -- | --------- | --------- |
| DONE-01 | OK | (backend), (backend). Teste (backend). Em PostgreSQL, dois "últimos exercícios" simultâneos concluem com o bloqueio de linha e não concluem sem ele |
| DONE-02 | OK (rodada 2) | Servidor OK ((backend)). No app, `done-dates.ts:14` só usa a contagem do aparelho, que `drafts-repo.ts:112-121` limita a datas com envio pendente |
| DONE-03 | OK | Nada grava `completed_at` de volta para nulo. Teste (backend) |
| DONE-04 | OK | (backend), (backend). Caminho da troca de treino testado na rodada 2. O site mostra o motivo ao remover |
| DONE-05 | OK | (backend) e a desvinculação logo depois. Remover um treino do ciclo preserva a data (testado na rodada 2) |
| DONE-06 | OK | `use-home.ts:64`, `diario/index.tsx:64`. Grade do Diário e schema testados na rodada 2 |
| DONE-07 | OK com ressalva | Teste (backend) e PostgreSQL. Ressalva: a janela de publicação |

Casos de borda: treino sem exercícios não conclui ((backend)) e a falha na gravação desfaz tudo na mesma transação. Ambos conferidos por leitura.

## Caminhos que apagam, movem, reescrevem ou escondem

| Caminho | Situação |
| ------- | -------- |
| Remover agendamento, editor de treinos (criar, mudar, apagar), trocar o treino da data | Recusam data concluída |
| Excluir ciclo, remover treino do ciclo | Preservam |
| Excluir treino (global ou personalizado) | Recusado quando há agendamento |
| Excluir exercício do catálogo | Falha pela referência obrigatória dos registros e dos treinos |
| Excluir aluno | Apaga tudo, fora do escopo por decisão |
| Editar um treino no lugar ((backend)) | **Esconde**: o dia concluído lista só os exercícios atuais ((backend), (backend)), então a carga de um exercício retirado some da tela e um exercício novo aparece como pendente |
| `DELETE` e `PUT /exercise-executions/{id}` ((backend)) e o reenvio do registro | **Apagam ou reescrevem** registros de data concluída. A conclusão fica |

## Migração e ordem de publicação

- Em PostgreSQL: coluna `timestamp without time zone`, só a data completa marcada com o último `executed_at`, segunda execução sem efeito. Coluna e passado na mesma transação.
- Código antigo com a coluna nova: lê e grava normalmente.
- Código novo sem a coluna: falha (`UndefinedColumn`). A publicação migra antes de trocar o serviço e para se a migração falhar, o que é a ordem certa.
- **Janela:** entre a migração e a troca do serviço, o código antigo ainda grava registros e não marca a conclusão. Reproduzido: a data completa nessa janela fica `completed = false`, e reenviar o registro não conclui (só um registro novo chama `record_completion`). Para o aluno, um treino que aparecia concluído deixa de aparecer. O mesmo vale para uma volta ao código antigo, pois a migração não repete o passado.
- Sem limite de espera pelo bloqueio da tabela: uma transação presa faria a publicação e as leituras esperarem. Risco baixo.

## App sem ciclo ativo

- Marca no Diário e no Início: OK.
- O Início passa a mostrar como "não realizado" um dia passado com registro parcial (`week.ts:59`), porque `done` deixa de ser nulo e `started` vem só dos ciclos. O cartão de hoje diz para começar, não continuar.
- "Últimos treinos" usa o nome genérico "Treino" e só enxerga os meses da semana atual.

## Sensor de discriminação da rodada 1 (cópias descartáveis)

| Mutação | Resultado |
| ------- | --------- |
| Backend: sem recusa em remover, editor (criar, mudar, apagar) | morta (4/4) |
| Backend: excluir ciclo apaga concluídas | morta |
| Backend: qualquer registro conclui, calendário sempre falso, ciclos com "tem registro", migração marca parciais | morta (4/4) |
| Backend: sem recusa ao trocar o treino pelo agendamento | **sobreviveu** |
| Backend: remover treino do ciclo apaga concluída | **sobreviveu** |
| Backend: momento da conclusão sobrescrito | **sobreviveu** |
| Backend: sem bloqueio de linha | sobreviveu (SQLite ignora, conferido à mão em PostgreSQL) |
| App: remoção ignora `completed`, calendário ignorado, backend antigo lido como conhecido, Início ignora o calendário | morta (4/4) |
| App: grade do Diário ignora o calendário | **sobreviveu** |
| App: schema descarta `completed` | **sobreviveu** |

13 de 19 mortas.

## Lacunas da rodada 1 (1, 2 e 4 fechadas)

1. **Janela de publicação** (alta, antes de publicar): parar o serviço antigo antes de migrar, ou repetir a marcação uma vez depois da troca, limitada aos registros gravados desde a migração.
2. **DONE-02 no app** (alta): a contagem do aparelho só deve concluir enquanto houver envio pendente da data.
3. **Passado editável** (decisão do responsável): edição de treino esconde cargas e os registros de data concluída ainda podem ser apagados ou alterados. Os critérios não proíbem, o objetivo "Nenhuma mudança posterior altera o passado" sim.
4. **Testes**: trocar o treino de data concluída com um treino do mesmo ciclo, remover treino do ciclo, momento preservado, grade do Diário e schema com `completed`.
5. **Início sem ciclo** (baixa): dia parcial mostrado como não realizado.
6. **Teste instável** (baixa): `tests/routes/diario-date.test.tsx:495`.
