# health-form-notices Specification

**Status: aprovada em 2026-12-26.** O protótipo navegável em `design/prototipos/app-fidedigno-mobile/` (apenas na máquina do responsável) foi aprovado em 2026-12-26. O responsável autorizou mudanças no backend. Publicar no servidor exige autorização própria.

## Problem Statement

O questionário de saúde só chega por e-mail e é respondido no site. O aluno que usa o app não fica sabendo do pedido do professor nem de um treino alterado.

## Goals

- [ ] O aluno vê no app o pedido do professor e responde sem sair dele
- [ ] A resposta chega à mesma base do site e o professor recebe o e-mail de sempre
- [ ] O aluno sabe que um treino mudou

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Notificação push (app fechado) | Exige configuração nas lojas, fica para outra entrega |
| Aviso de atualização de cargas | A função ainda não existe |
| Responder sem pedido do professor | Regra do responsável |
| Mudar perguntas, validação ou o fluxo por e-mail do site | O app reaproveita o que existe |

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Push | Só a lista no app nesta entrega | Menor mudança que atende o pedido | s |
| Pedido em aberto | O convite válido do servidor (7 dias, uso único). Responder no app invalida o link do e-mail, e vice-versa | É a regra atual | s |
| Perguntas | Vêm do servidor, o app não copia textos nem opções | Uma só fonte, o app não fica velho | s |
| Respostas no aparelho | Ficam só na memória da tela, sem SQLite, cache ou log | Dado de saúde | s |
| Quando há aviso de treino | Ciclo novo (manual, copiado de outro aluno ou gerado pela IA), ciclo renomeado, com datas mudadas, reativado ou excluído, treino adicionado, removido, reordenado ou editado. Salvar sem mudar nada, mexer em treino fora de ciclo aberto, no modelo global ou no catálogo de exercícios não avisa | Pedido do responsável em 2026-12-27: toda criação e modificação no ciclo | s |
| Avisos repetidos | Um aviso não lido por ciclo e um por treino, atualizado na data | Evita uma lista cheia a cada edição | s |
| Histórico | Os 30 avisos mais recentes | Uma lista curta basta | s |

**Open questions:** none - all resolved or logged above.

## User Stories

### P1: Pedido do questionário ⭐ MVP

**User Story**: As a aluno, I want abrir o questionário pedido so that eu responda no app.

**Acceptance Criteria**:

1. The system SHALL mostrar no Perfil a seção "Questionário" com a linha "Formulário Saúde". <!-- HFN-01 -->
2. WHILE há um pedido válido the system SHALL mostrar "Pedido do professor" na linha. <!-- HFN-02 -->
3. WHEN o aluno abre a linha com pedido válido THEN the system SHALL mostrar o formulário em 4 passos com a data de validade. <!-- HFN-03 -->
4. WHEN o aluno abre a linha sem pedido válido THEN the system SHALL mostrar "Sem pedido do professor" e a última resposta somente para leitura, sem o PAR-Q. <!-- HFN-04 -->
5. The system SHALL mostrar as perguntas, opções e condições que o servidor enviar, preenchidas com a última resposta exceto o PAR-Q. <!-- HFN-05 -->
6. IF uma pergunta obrigatória visível está sem resposta THEN the system SHALL impedir o avanço e indicar a pergunta. <!-- HFN-06 -->
7. WHEN o aluno marca um sinal de alerta THEN the system SHALL orientar a procurar um profissional de saúde. <!-- HFN-07 -->
8. WHILE a autorização de uso dos dados de saúde não está marcada the system SHALL manter "Enviar ao professor" desabilitado. <!-- HFN-08 -->
9. WHEN o servidor confirma o envio THEN the system SHALL mostrar "Enviado ao seu professor" e o servidor SHALL gravar a resposta como preenchida pelo aluno e enviar o e-mail ao professor sem dados de saúde. <!-- HFN-09 -->
10. IF o pedido expirou, foi substituído ou já foi respondido THEN the system SHALL avisar que o pedido não está mais disponível, sem gravar nada. <!-- HFN-10 -->
11. IF o envio falha por rede ou erro do servidor THEN the system SHALL manter as respostas na tela e oferecer tentar de novo. <!-- HFN-11 -->
12. IF não há conexão THEN the system SHALL desabilitar o envio e dizer que precisa de internet. <!-- HFN-12 -->
13. WHEN o aluno tenta sair com respostas não enviadas THEN the system SHALL pedir confirmação dizendo que as respostas serão perdidas. <!-- HFN-13 -->
14. The system SHALL entregar e gravar o questionário apenas do aluno identificado pelo token. <!-- HFN-14 -->
15. The system SHALL nunca enviar ao aluno o resultado do PAR-Q nem a orientação profissional das lesões. <!-- HFN-15 -->

**Independent Test**: o professor envia o pedido no site, o aluno responde no app e o professor vê a resposta.

### P1: Central de avisos ⭐ MVP

**User Story**: As a aluno, I want ver os avisos num sino so that eu não perca um pedido ou uma mudança de treino.

**Acceptance Criteria**:

1. The system SHALL mostrar um sino no topo do Início, com o número de avisos não lidos e rótulo falado. <!-- HFN-16 -->
2. WHEN o professor envia o questionário THEN the system SHALL registrar um aviso para o aluno. <!-- HFN-17 -->
3. WHEN o professor cria, altera ou remove um ciclo não encerrado do aluno, um treino dele ou um exercício desse treino THEN the system SHALL registrar um aviso com o nome do ciclo ou do treino. <!-- HFN-18 -->
4. WHEN o aluno toca no sino THEN the system SHALL listar os avisos do mais novo ao mais antigo, dizendo "Lido" ou "Não lido" em texto. <!-- HFN-19 -->
5. WHEN o aluno toca num aviso THEN the system SHALL marcá-lo como lido e abrir o formulário, o treino ou, num aviso de ciclo, a aba Treinos. <!-- HFN-20 -->
6. IF o treino ou o ciclo do aviso não está mais na lista de treinos do aluno THEN the system SHALL apenas marcá-lo como lido, sem abrir tela nem mostrar a seta. <!-- HFN-28 -->
7. IF não há avisos THEN the system SHALL mostrar "Nenhum aviso". <!-- HFN-21 -->
8. IF os avisos não podem ser lidos THEN the system SHALL mostrar o erro com "Tentar de novo" e o sino sem número. <!-- HFN-22 -->
9. IF o servidor não tem os avisos THEN the system SHALL esconder o sino e a seção "Questionário". <!-- HFN-23 -->

**Independent Test**: o professor envia um pedido e altera um treino, e o sino mostra 2.

## Edge Cases

- WHEN o app volta ao primeiro plano THEN the system SHALL ler os avisos de novo. <!-- HFN-24 -->
- WHEN outro aluno entra no aparelho THEN the system SHALL não mostrar avisos nem respostas do anterior. <!-- HFN-25 -->
- IF o mesmo pedido é enviado pelo site e pelo app ao mesmo tempo THEN the system SHALL aceitar só o primeiro. <!-- HFN-26 -->
- WHEN o aluno troca de professor THEN the system SHALL invalidar o pedido do professor anterior. <!-- HFN-27 -->

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| HFN-01 | Questionário | Execute | Verified |
| HFN-02 | Questionário | Execute | Verified |
| HFN-03 | Questionário | Execute | Verified |
| HFN-04 | Questionário | Execute | Verified |
| HFN-05 | Questionário | Execute | Verified |
| HFN-06 | Questionário | Execute | Verified |
| HFN-07 | Questionário | Execute | Verified |
| HFN-08 | Questionário | Execute | Verified |
| HFN-09 | Questionário | Execute | Verified |
| HFN-10 | Questionário | Execute | Verified |
| HFN-11 | Questionário | Execute | Verified |
| HFN-12 | Questionário | Execute | Verified |
| HFN-13 | Questionário | Execute | Verified |
| HFN-14 | Questionário | Execute | Verified |
| HFN-15 | Questionário | Execute | Verified |
| HFN-16 | Avisos | Execute | Verified |
| HFN-17 | Avisos | Execute | Verified |
| HFN-18 | Avisos | Execute | Verified |
| HFN-19 | Avisos | Execute | Verified |
| HFN-20 | Avisos | Execute | Verified |
| HFN-21 | Avisos | Execute | Verified |
| HFN-22 | Avisos | Execute | Verified |
| HFN-23 | Avisos | Execute | Verified |
| HFN-24 | Bordas | Execute | Verified |
| HFN-25 | Bordas | Execute | Verified |
| HFN-26 | Bordas | Execute | Verified |
| HFN-27 | Bordas | Execute | Verified |
| HFN-28 | Avisos | Execute | Verified |

## Success Criteria

- [ ] Uma resposta enviada pelo app aparece para o professor no site
- [ ] Nenhum dado de saúde em log, cache, SQLite ou e-mail
