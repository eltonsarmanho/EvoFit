# free-training Validation

## Validation: free-training - PASS

**Verdict**: PASS (rodada 3 de no máximo 3)
**Data**: 2026-12-08
**Spec**: `.specs/features/free-training/spec.md` (FREE-01..20, FREE-03 reescrito para o que a Início mostra)
**Faixa do diff**: `d850ee1..d93dd18`, mais as entregas da feature no repositório privado do servidor
**Verifier**: sub-agente independente (autor != verificador). Sensor e reproduções em cópias temporárias, sem `git stash` e sem alterar as árvores reais. Nenhum servidor remoto acessado.

Veredito em uma linha: os 20 critérios têm o comportamento esperado, e as duas correções que estavam sem teste agora têm.

**ACs**: 20 de 20.
**Gate**: `npm run typecheck && npm run lint && npm test` verde, 177 suítes, 3036 testes, nenhum pulado. Servidor: 549 testes verdes (rodada 2, sem mudança desde então).
**Sensor**: os dois sobreviventes da rodada 2 (R3 e R5) morrem. Resta só o M15, defensivo.

---

## Rodada 3

| Item | Evidência (arquivo:linha e asserção) | Situação |
| ---- | ------------------------------------ | -------- |
| G3 / R3 (FREE-10) | `tests/integration/free-training.test.tsx:448-450` ao voltar ao Diário, "Pendente de envio" e sem "Nada registrado ainda.". R3 morto | Fechada |
| G5 / R5 | `free-training.test.tsx:468` `/^Dados de /`. R5 morto | Fechada |
| Chave dos rascunhos | `SCHEDULE_DRAFTS_KEY` usada na consulta, no aviso da fila e na remoção, com o mesmo valor de antes. Única mudança de código da rodada, sem mudança de comportamento | Fechada |

Os testes da feature passaram cinco vezes seguidas, sem instabilidade.

## Resíduos aceitos

- Descartar sem internet uma correção recusada, num dia lido antes do primeiro envio, mostra o formulário vazio com "Concluir treino" (rotulado como cópia). Com internet o registro volta.
- Um registro recusado aparece no Diário como "Pendente de envio" (padrão herdado dos exercícios).
- Testado pelo responsável no celular em 2026-12-08, depois da publicação do servidor: a funcionalidade e o salvamento funcionaram. Fonte grande, leitor de tela e modo sem internet não foram relatados.

---

# Rodada 2 (histórico)

Resultado da rodada 2: reprovada só por dois testes ausentes (R3 e R5). 3034 testes, 18 mutantes (15 mortos, 3 sobreviventes).

## Rodada 2: lacunas da rodada 1

| Lacuna | Evidência (arquivo:linha e asserção) | Situação |
| ------ | ------------------------------------ | -------- |
| G1. Remoção oferecida com registro (FREE-15) | `src/features/diary/use-day-removal.ts` trata `detail.free.record` como concluído. `tests/integration/free-training.test.tsx:414` frase de bloqueio com a data fora dos ciclos. R1 morto | Fechada |
| G2. Correção pendente sem aviso no Diário (FREE-10) | O rascunho é recriado a cada gravação. `free-training.test.tsx:352` `concluded_version > saved_version`. Reproduzido: o Diário diz "Pendente de envio" com os valores novos. R2 morto | Fechada |
| G3. "Nada registrado ainda." ao voltar sem internet (FREE-10) | Reproduzido: mostra "Pendente de envio". Sem a linha que invalida os rascunhos em `reload`, o defeito volta e todos os testes passam (R3) | Corrigida, **sem teste** |
| G4. Descarte de correção recusada (FREE-11) | `free-training.test.tsx:383` o dia é lido de novo e o registro do servidor volta. R4 morto | Fechada com internet. Ver resíduo |
| G5. Cópia guardada sem rótulo | "Dados de ..." na tela do registro, visto numa reprodução. Retirar o rótulo não quebra nenhum teste (R5) | Corrigida, **sem teste** |
| FREE-03. Texto na Início | Spec ajustado. `tests/home/today-card.test.tsx:20-29` "Treino de hoje", o nome e a abertura de `training/<hoje>` | Fechada |

Mutantes que sobreviveram na rodada 1: M02 (`tests/free-training/domain.test.ts:62`), M07 (`free-training.test.tsx:366`), M08 (`:202`), M10, M11 (`:389`), M17 (`domain.test.ts:67`), S07 e S08 agora morrem. Os quatro filtros novos do servidor (S09 a S12) também morrem. M15 continua vivo e é defensivo.

---

# Rodada 1 (histórico)

Veredito da rodada 1: FAIL. 3027 testes, 26 mutantes (17 mortos, 9 sobreviventes). FREE-10 e FREE-15 falhavam e o FREE-03 tinha lacuna de precisão. A tabela e as lacunas abaixo descrevem o estado em `eb7e8af`.

## Tarefas

T1 a T7 marcadas como feitas, uma entrega atômica cada.

## Critérios de aceitação

| AC | Resultado esperado | Evidência (arquivo:linha e asserção) | Situação |
| -- | ------------------ | ------------------------------------ | -------- |
| FREE-01 | Cartão depois dos treinos, sem nível nem contagem | `tests/free-training/data.test.ts:25` ordem `['Treino A','Treino Livre']`. `lists.test.tsx:44-45` sem "Nível". `tests/training/training-detail.test.tsx:464` sem "exercício" | PASS |
| FREE-02 | Mesmo seletor, marcas e um por data | `data.test.ts:26` o item entra com `scheduled_dates` nos treinos do ciclo. `training-detail.test.tsx:465` "Agendar". Regra de um por data nos testes do servidor | PASS (nenhum teste do app marca no seletor a data ocupada pelo Treino Livre) |
| FREE-03 | "Agendado para hoje" no cartão e na Início, o toque abre o registro | Cartão: `lists.test.tsx:56` `onExecute`. A Início mostra "Treino de hoje", o nome e "Começar treino", sem o texto "Agendado para hoje" e sem teste do Treino Livre | Lacuna de precisão |
| FREE-04 | Sem oferta, sem cartão | `data.test.ts:31` `toEqual([cycle])`. Cópia antiga relida: `data.test.ts:27` | PASS |
| FREE-05 | Lista por grupo, marcação múltipla, estado lido | `tests/integration/free-training.test.tsx:125-135` cabeçalhos, 25 caixas, `{checked}`. `domain.test.ts:14` códigos | PASS |
| FREE-06 | 1 a 600, esforço 0 a 10 com palavra, texto até 500 | `domain.test.ts:30-31`, `:41`, `:51-52`. `free-training.test.tsx:128` 11 opções. O limite de 500 está no código e no servidor, sem teste no app (M11) | PASS |
| FREE-07 | Botão desligado e o que falta | `free-training.test.tsx:129-130`, `:150-151`. `domain.test.ts:35` | PASS |
| FREE-08 | Confirmação antes de gravar | `free-training.test.tsx:173-175` nada na fila e nenhum envio | PASS |
| FREE-09 | Concluído permanente e "Salvo no servidor" | `free-training.test.tsx:180-182` só depois da resposta. Permanência nos testes do servidor | PASS |
| FREE-10 | Guardar, "Pendente de envio", enviar depois | Tela do treino: `free-training.test.tsx:196-205`. Diário falha em dois fluxos (G2, G3) | FAIL |
| FREE-11 | Valores novos e data concluída | `free-training.test.tsx:240-243`. Correção durante o envio reproduzida: envia 5 e depois 8 | PASS com ressalva (G4) |
| FREE-12 | "Como ler" | `free-training.test.tsx:159-160` | PASS |
| FREE-13 | Mesmos marcadores e contagem | `data.test.ts:82` `done` e `missed` | PASS |
| FREE-14 | Atividades, duração, esforço e texto | `free-training.test.tsx:287-290` | PASS (valores pendentes em G2) |
| FREE-15 | Com registro, não remover, no app e no servidor | `free-training.test.tsx:292`. Servidor recusa. O app oferece o botão quando a data não vem em `cycle-trainings` (G1) | FAIL |
| FREE-16 | Fora da Progressão | `tests/diary/progression-list.test.tsx:277-278` | PASS |
| FREE-17 | Servidor recusa outro aluno ou outro treino | Testes do servidor, mutantes S01 e S02 mortos | PASS |
| FREE-18 | Servidor recusa o registro inteiro | Testes do servidor, mutante S05 morto | PASS |
| FREE-19 | Aviso ao sair | `free-training.test.tsx:198` `{ unsent: 1 }`, o mesmo contador do "Sair" | PASS |
| FREE-20 | App antigo continua funcionando | Só campos novos nas respostas, e os esquemas ignoram o que não conhecem. Um dia de treino do ciclo não traz o campo novo (teste do servidor) | PASS |

## Casos de borda procurados

| Caso | Resultado |
| ---- | --------- |
| Corrigir sem internet depois de um envio confirmado | Fila correta e tela do treino diz "Pendente de envio". Diário não diz (G2) |
| Corrigir enquanto envia | Correto |
| Leitura do dia anterior à confirmação | Correto na tela e no Diário (vence o registro local mais novo) |
| Linhas de outro aluno | Toda leitura e escrita recebe o usuário, e a chave da consulta também |
| Registro recusado | "Tentar de novo" e "Descartar" presentes. Ver G4 e N1 |
| Remover agendamento com registro pendente | Bloqueado no aparelho |
| Cópia antiga de `cycle-trainings` | Relida sem mudança, sem cartão antes da oferta |
| Texto grande e leitor de tela | Opções com 44 pt, quebra de linha, `checkbox` e `radio` com estado, marca além da cor, resultado anunciado. Não testado em aparelho |

## Lacunas (por gravidade)

Reproduzidas com testes temporários.

**G1. Alta, FREE-15. "Remover agendamento" aparece num Treino Livre já registrado.** `removalState` (`src/features/diary/domain/removal.ts:32`) só considera as linhas de exercício, e o Treino Livre não tem nenhuma. Sem a data em `cycle-trainings` (ciclo encerrado) e sem rascunho no aparelho (outro aparelho, ou rascunho confirmado apagado depois de 7 dias), o estado vira `removable`. O servidor recusa e nada se perde, mas a mensagem da recusa fala em "cargas".
Correção: tratar `detail.free.record` como registro em `useDayRemoval` ou `removalState`, com teste de data fora de `cycle-trainings`.

**G2. Alta, FREE-10 e FREE-14. Correção pendente não aparece como pendente no Diário.** Depois de um envio confirmado, a fila recomeça na versão 1 e `saved_version` continua 1, então `src/features/diary/use-day-detail.ts:129` dá `pending = false`. Os valores novos aparecem sem "Pendente de envio". Se o dia é lido de novo com a correção ainda na fila (por exemplo, o envio falhou com 5xx), o Diário mostra os valores antigos, sem aviso.
Correção: derivar a pendência do item da fila, como `readLocal` em `use-free-workout.ts` já faz.

**G3. Média, FREE-10. Voltar ao Diário depois de concluir sem internet mostra "Nada registrado ainda."** Na mesma tela aparece "Este treino já foi registrado". `reload` (`use-free-workout.ts:46`) não invalida `['diary-drafts']`, e sem internet a fila não avisa ninguém. O mesmo padrão já existe nas cargas dos exercícios.
Correção: invalidar `['diary-drafts']` em `reload`.

**G4. Média-baixa, FREE-11. Descartar uma correção recusada esquece o registro confirmado.** Se o dia foi lido antes do primeiro envio, a tela volta vazia com "Concluir treino", embora o servidor tenha o registro. `discard` apaga o rascunho inteiro. Os exercícios tratam esse caso (`discardExercise`).

**G5. Baixa. A cópia guardada não é rotulada na tela do registro.** `src/app/training/[date].tsx:97` retorna antes do "Dados de ..." (regra do projeto: leitura guardada sempre rotulada).

**N1. Nota.** Um registro recusado aparece no Diário como "Pendente de envio" (padrão herdado dos exercícios).

**N2. Texto.** A recusa da remoção diz "cargas registradas" e a confirmação diz "O treino Treino Livre".

## Sensor de discriminação

Profundidade ampliada (integridade de dados). App: suítes de free-training, diário, treino e início. Servidor: suíte inteira.

| # | Mutação | Resultado |
| - | ------- | --------- |
| M01 | Registro livre enviado como execução | Morto |
| M02 | `shownRecord` ignora "ainda na fila" | **Sobreviveu** |
| M03 | Compara a data da leitura ao contrário | Morto |
| M04 | Conclui sem confirmar | Morto |
| M05 | Correção liberada sem mudança | Morto |
| M06 | Descartar mantém o rascunho | Morto |
| M07 | "Tentar de novo" não recoloca na fila | **Sobreviveu** |
| M08 | Rascunho gravado com `concluded_version: 0` | **Sobreviveu** |
| M09 | Diário nunca diz pendente | Morto |
| M10 | Não relê `cycle-trainings` depois de salvo | **Sobreviveu** |
| M11 | Texto sem limite de 500 | **Sobreviveu** |
| M12 | Treino Livre conta como 2 itens | Morto |
| M13 | Progressão lista o Treino Livre | Morto |
| M14 | Fila não é acordada ao salvar | Morto |
| M15 | Descartar sem conferir se foi recusado | **Sobreviveu** (defensivo, o botão só existe quando recusado) |
| M16 | Diário perde a frase própria do Treino Livre | Morto |
| M17 | Registro local vence um servidor mais novo | **Sobreviveu** |
| M18 | Descartar mantém o que foi digitado | Morto |
| S01-S06 | Servidor: dono, tipo do treino, data da conclusão, bloqueio da remoção, limite do esforço, alocação pelo professor | Mortos |
| S07-S08 | Servidor: gestão do Treino Livre pelo professor além de listar e alocar, atividade repetida | **Sobreviveram** |

Testes a acrescentar: concluir pela tela e conferir o Diário e o bloqueio da remoção (M08), registro na fila com leitura mais nova (M02), servidor mais novo que o rascunho confirmado (M17), "Tentar de novo" (M07, o nome do teste em `free-training.test.tsx:208` promete e não exercita), releitura dos ciclos (M10) e limite do texto (M11).

## Qualidade do código

Mudança pequena e no padrão do projeto: reaproveita fila, rascunhos, agendamento e tokens, sem endpoint ou tabela local a mais. Sem escopo extra. Guias seguidos: `CLAUDE.md`. As falhas G1 a G4 vêm de caminhos que dependiam de linhas de exercício ou da versão do rascunho.

## Ideias de UX para depois

- Contador de caracteres na observação.
- Forma de fechar o teclado numérico no iOS ao rolar a tela.
- Testar em aparelho Android e iOS com fonte grande e leitor de tela.

## Rastreabilidade

FREE-01 a FREE-20: verificados.
