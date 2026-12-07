# completed-day-content Validation

**Date:** 2026-12-07
**Verifier:** agente independente (autor diferente do verificador)
**Alvo:** commits `feat(diary): keep the exercises of a completed day` e `fix(diary): store the day lists again after the swap` do backend (repositório privado). O app não mudou
**Verdict: PASS** (rodada 2. A rodada 1 deu FAIL, e as três lacunas foram fechadas)

## Rodada 2

Escopo: só as três lacunas da rodada 1. Suíte do backend: 423 passed, 42 subtests.

| Lacuna | Resultado | Evidência |
| ------ | --------- | --------- |
| 1. Data concluída durante a publicação | Fechada, por leitura do roteiro de publicação (sintaxe conferida, não executado) | A migração roda de novo depois que a API nova está no ar e só preenche o que está vazio. Se essa segunda execução falha, o roteiro avisa e mostra como repetir |
| 2. Exclusão no catálogo | Fechada | A exclusão de um exercício guardado em um dia concluído responde 409. Sem a checagem, o teste novo falha. Um exercício sem uso continua podendo ser excluído (sonda na cópia descartável) |
| 3. Dois testes que faltavam | Fechada | As mutações "peso planejado lido do treino atual" e "confirmar o registro antes de gravar a conclusão" agora morrem |

**Janela que sobra na lacuna 1** (aceitável, não bloqueia): entre a troca da API e a segunda execução passam de segundos a poucos minutos. Um registro novo em uma data afetada não muda sozinho o que será guardado, porque a data já está concluída e a correção de carga é permitida. O resultado só sai errado se o professor também editar aquele treino entre a conclusão do aluno e a segunda execução: um exercício acrescentado ou um planejamento alterado entraria na lista. Um exercício retirado continua nela por causa do registro, mas vai para o fim e sem o planejado. Se a publicação parar antes da segunda execução, repetir a publicação preenche o que faltou.

## Gates da rodada 1

| Gate | Resultado |
| ---- | --------- |
| Testes do backend (SQLite) | 420 passed, 42 subtests |
| Migração em PostgreSQL 16 local descartável, sobre o esquema anterior | Coluna criada, datas concluídas preenchidas, datas incompletas vazias, segunda execução não troca lista guardada |
| Schemas zod do app (`src/services/endpoints/diary.ts:7-29`, `:70-107`, `:169-195`, `:211-218`) | Dia, registros, mês e ciclos de um dia concluído passam, também com um exercício preenchido só pelo registro |

## Critérios

| ID | Resultado | Evidência |
| -- | --------- | --------- |
| DAY-01 | PASS | A lista é gravada junto do momento da conclusão, antes da mesma confirmação. Mutação "não guardar a lista" morta |
| DAY-02 | PASS | Dia, PDF, editor, progressão, relatório e contexto do plano leem a lista guardada. As mutações de cada leitor foram mortas. A progressão do app lê o dia de cada data (`src/features/diary/use-progression.ts:45-53`). O site lê o dia, o PDF e a progressão do servidor. A ressalva da lacuna 2 foi fechada na rodada 2 |
| DAY-03 | PASS | Correção aceita nas duas rotas de escrita, também em PostgreSQL |
| DAY-04 | PASS | Apagar o registro responde 409 com o motivo. Remover, trocar, editar o treino da data, excluir o ciclo e tirar o treino do ciclo já preservavam a data concluída |
| DAY-05 | PASS | Exercício que entrou depois responde 400 e nada muda |
| DAY-06 | PASS | Dia incompleto segue o treino e deixa apagar |
| DAY-07 | PASS (rodada 2) | Lacuna 1 fechada |
| Borda 1 (gravação falha) | PASS por leitura do código | Registro, conclusão e lista saem na mesma confirmação, com reversão no erro. Sem teste direto |
| Borda 2 (sem lista) | PASS | `test_dia_concluido_sem_lista_guardada_mostra_o_treino_atual` |

## Lacunas da rodada 1 (fechadas)

1. **Data concluída durante a publicação fica sem lista** (bloqueia). A migração roda com a API anterior ainda atendendo, e a API anterior grava a conclusão sem a lista. Reproduzido em PostgreSQL com a versão anterior do backend, depois da migração:
   - a data fica concluída e com a lista vazia;
   - quando o professor tira um exercício e põe outro, o dia muda junto;
   - o exercício novo é aceito nesse dia concluído (200) e já não pode ser apagado (409);
   - só a próxima execução da migração guarda a lista, e ela leva o exercício novo para sempre.

   A janela é curta, mas o efeito não se desfaz sozinho. Rodar a migração logo depois que a API nova subir resolve.
2. **Excluir um exercício do catálogo ainda pode tirá-lo de um dia concluído** (baixa). Só para um exercício guardado sem registro na data, o que existe apenas nas datas preenchidas pela migração. Ele precisa estar fora de todos os treinos. Reproduzido: a exclusão respondeu 200 e o dia passou de 3 para 2 exercícios. Com registro, a exclusão é recusada (409).
3. **Sem teste para o peso planejado na lista de registros** (baixa). A mutação que volta a ler o treino atual sobreviveu.

## Sensor da rodada 1

Cópia descartável, suíte inteira a cada mutação.

| Mutação | Resultado |
| ------- | --------- |
| Ignorar a lista guardada | morta |
| Concluir sem guardar a lista | morta |
| Permitir apagar o registro | morta |
| Relatório, progressão, plano, editor ou PDF lendo o treino atual | mortas (5/5) |
| Registro validado contra o treino atual | morta |
| Migração sem os exercícios que só têm registro | morta |
| Migração sobrescrevendo listas guardadas | morta |
| Peso planejado lido do treino atual | **sobreviveu** (lacuna 3) |
| Confirmar o registro antes de gravar a conclusão | **sobreviveu** (nenhum teste força uma falha entre os dois) |

11 de 13 mortas. Na rodada 2 as duas sobreviventes morreram, assim como a retirada da checagem do catálogo (3/3).

## Dias não concluídos

Sem regressão encontrada: continuam lendo o treino atual, com a mesma validação e a exclusão liberada. Duas diferenças pequenas: a progressão, o relatório e o plano fazem uma consulta a mais por data, e um exercício antigo sem ordem passa a vir por último no PostgreSQL nesses três.

## Observações para o responsável

- Um registro de exercício retirado do treino **antes** da conclusão não entra na lista (DAY-01 guarda o treino do momento), mas a migração inclui esse caso nas datas antigas (DAY-07). As duas regras estão na spec e dão resultados diferentes.
- A migração atualiza a data de alteração de cada agendamento concluído que preenche. Sem efeito visível encontrado.
