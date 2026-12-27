# ux-simplification Specification

**Status: aprovada.** O responsável testou o protótipo navegável em 2026-12-21 e aprovou as novas interfaces e interações (D1 a D10). O pedido de implementação é "somente as mudanças de interface e interação". O protótipo fica em `design/prototipos/simplificacao-ux/`, apenas na máquina do responsável.

## Problem Statement

O app faz o que promete, mas algumas tarefas pedem passos que não ajudam o aluno. O caso mais grave é o dia sem treino: o botão "Ver treinos" do Início abre uma aba onde não dá para começar nem agendar.

## Goals

- [ ] Começar um treino não agendado em 2 toques a partir do Início (hoje 5)
- [ ] Agendar três dias em 6 toques (hoje 12)
- [ ] Um só botão principal por tela no treino, sempre no mesmo lugar
- [ ] A evolução da carga na aba Evolução, útil também para quem não tem relógio

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Servidor, banco, API e site | Tudo usa rotas e dados que o app já lê |
| Upload de vídeo próprio | Adiado pelo responsável |
| Repetir semana, treino sugerido pelo professor, aviso com a tela apagada | Ideias futuras, sem decisão |
| Formulário do Treino Livre, login, conexão dos relógios, edição de medição | Sem mudança proposta |

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Regras antigas alteradas por esta spec | TRAIN-10 (barra de progresso vira as barrinhas de UXS-03), HOME-04, HOME-08 a HOME-12, WATCH-01, WATCH-04, WATCH-12, SCHD-01, SCHD-10 a SCHD-13, DIARY-05 a DIARY-11 (disposição), DIARY-28 (lugar), EVO-01, ECL (formulário novo), SKIP-01, PART-05 (treino completo), PART-06, SETROW-20, SINGLE e TOG (botões do cartão), CONF-05, PROF-01, SHARE (disposição) | Cada uma vale como descrita aqui, o resto de cada feature continua | s |
| Quando "Desfazer" some | Na próxima ação do aluno, sem tempo limite | Um aviso com ação não deve sumir sozinho (Material 3 snackbar, WCAG 2.2.1) | s |
| Barrinhas de progresso com muitos exercícios | Largura dividida, altura `minTouch` | As setas e o resumo são o caminho de 44 pt (WCAG 2.5.8 pede 24 px) | s |
| Contagem de atividades do mês | Fica na legenda do calendário | Não remover informação que o app já mostra | s |
| "Como ler" do calendário | Continua abaixo da legenda | O termo técnico fica a um toque | s |
| Peso rápido igual ao último | Pede o segundo toque só sem outro campo opcional preenchido | O risco é salvar o valor que veio pronto | s |
| Zona do último treino nas listas | Só quando o dia está no mês atual ou no anterior já lidos | Sem leitura nova no servidor | s |
| Cartões do app | Não usam o dado de vídeo próprio | Só YouTube toca no app, como hoje | s |
| "Encerrar" no Treino Livre | Não aparece | O Treino Livre não tem lista de exercícios para resumir | s |
| Textos que saem | "Voltar aos exercícios" do resumo, "Nenhum treino concluído ainda." do Início | As barrinhas, as setas e a linha escondida cobrem o mesmo caminho | s |
| Folha do dia | Também oferece "Ver exercícios do dia" e "Ver detalhes do dia" (dia só com frequência cardíaca) | Mantém o acesso ao dia completo | s |

**Open questions:** none - all resolved or logged above.

## User Stories

### P1: Treinar com uma ação por vez (D3)

**User Story**: Como aluno, quero um botão no rodapé que me leve série por série, para treinar sem procurar o que tocar.

**Acceptance Criteria**:

1. WHEN um exercício normal ou em pirâmide está em tela e há série aberta THEN the system SHALL mostrar no rodapé um só botão principal "Concluir série N de M", que marca a primeira série aberta, e SHALL manter os números das séries tocáveis. <!-- UXS-01 -->
2. WHILE o exercício em tela está concluído, retido ou pulado the system SHALL mostrar no rodapé "Próximo exercício" (leva ao próximo pendente), "Ver resumo" quando não há pendente, ou "Salvar alteração" quando a carga mudou depois de concluir. <!-- UXS-02 -->
3. The system SHALL mostrar ao lado do botão principal as setas "Exercício anterior" e "Exercício seguinte", e no topo uma barrinha tocável por exercício com rótulo "Exercício N: nome" e "feito" quando feito, mais "Exercício N de M" e "K feitos". <!-- UXS-03 -->
4. WHERE o exercício tem vídeo the system SHALL mostrar um botão pequeno "Vídeo" no cartão no lugar da área 16:9, que abre o player no cartão pelas mesmas regras de `video.ts`. <!-- UXS-04 -->
5. The system SHALL mostrar "Anterior: <carga> kg em dd/mm", SHALL mostrar "Vazio é peso corporal." só com o campo vazio, e SHALL mostrar o selo de estado só quando o exercício não está simplesmente "Não concluído". <!-- UXS-05 -->
6. WHEN o aluno toca em "Marcar todas as séries" THEN the system SHALL marcar e concluir o exercício e oferecer "Desfazer", que devolve as séries como estavam. <!-- UXS-06 -->
7. WHERE o exercício tem descanso na prescrição the system SHALL mostrar o interruptor "Contar descanso (N s)", que grava a mesma preferência do Perfil, e WHEN o aluno liga THEN SHALL dizer "Ligado. A contagem começa quando você marcar uma série.". <!-- UXS-07 -->
8. WHILE o descanso conta the system SHALL mostrar "Descanso mm:ss", "+15 s" e "Pular" junto ao botão principal. <!-- UXS-08 -->
9. The system SHALL NOT oferecer "Encerrar" na barra do topo, e WHEN o aluno toca em "Exercício seguinte" no último exercício THEN the system SHALL abrir o resumo. <!-- UXS-09 -->

**Independent Test**: abrir o treino de hoje e concluir um exercício só com o botão do rodapé.

### P1: Terminar o treino (D4, D7)

**User Story**: Como aluno, quero ver o que fiz e encerrar sem perguntas repetidas.

**Acceptance Criteria**:

1. WHEN o resumo abre THEN the system SHALL intitular "Você fez os N exercícios" ou "Você fez K de N exercícios" e listar cada exercício como linha tocável que o abre, com a carga nos feitos e "X de Y séries · conta como não feito" nos pendentes. <!-- UXS-10 -->
2. WHEN todos os exercícios estão feitos THEN the system SHALL mostrar antes do botão "Depois de concluir não dá para desmarcar. As cargas ainda podem ser corrigidas." e concluir com um toque em "Concluir treino", sem alerta. <!-- UXS-11 -->
3. WHERE há pendentes the system SHALL oferecer um motivo opcional para todos (Sem tempo, Aparelho ocupado, Dor, Outro), o link "Motivos diferentes por exercício" quando há mais de um pendente, e o botão "Encerrar com N pendente(s)", que mantém a confirmação e, com série marcada em pendente, diz "As séries já marcadas neles não são guardadas.". <!-- UXS-12 -->
4. WHEN o treino está concluído THEN the system SHALL mostrar "Treino concluído" com o que foi feito, "Compartilhar treino" quando há ao menos um exercício feito, "Voltar ao Início" e "Corrigir cargas". <!-- UXS-13 -->
5. WHERE o exercício é em pirâmide de 3 ou 4 repetições the system SHALL mostrar os campos de carga em duas colunas (3: Repetição 1 e 2 na primeira linha e a 3 centralizada abaixo, com a mesma largura, 4: grade de 2 por 2), SHALL centralizar o valor e o texto "Carga em kg" dentro de cada caixa, e WHILE a fonte está ampliada (`largeText`) SHALL mostrar uma coluna. <!-- UXS-40 -->
6. The system SHALL rotular cada campo de uma pirâmide "Repetição N", pedir "Carga em kg" em todo campo vazio (também no exercício comum), e WHEN uma repetição da pirâmide fica vazia THEN the system SHALL tratá-la como peso corporal (enviada como 0 entre cargas) sem copiar a carga de cima. <!-- UXS-41 -->
7. The system SHALL mostrar, em cada campo de uma pirâmide, "−" e "+" de 44 pt que mudam só aquela repetição em 2,5 kg (de 0 a 999, a partir do "Anterior" da repetição ou de 0 quando vazio), com o campo pequeno o bastante para 3 dígitos e o texto de fundo "kg". <!-- UXS-42 -->
8. The system SHALL centralizar o nome "Repetição N" e o "Anterior" sobre a caixa de cada campo da pirâmide. <!-- UXS-43 -->
9. The system SHALL NOT mostrar o texto "Carga (kg)" acima do campo de um exercício que não é pirâmide, que já traz "Carga em kg" no texto de fundo e o nome "Carga (kg)" para o leitor de tela. <!-- UXS-44 -->
10. The system SHALL NOT destacar nenhum campo de pirâmide ao concluir uma série, porque o destaque que andava de uma repetição para outra (SETLAY-16) fazia parecer que o próximo passo estava marcado sem o aluno pedir; o campo só mostra o erro de carga inválida. <!-- UXS-45 -->

**Independent Test**: encerrar um treino com pendências e outro completo.

### P1: Começar e agendar (D1, D2, D6)

**User Story**: Como aluno, quero começar ou agendar um treino com um toque.

**Acceptance Criteria**:

1. WHEN não há treino hoje e nada foi concluído hoje THEN the system SHALL mostrar no Início "Nenhum treino marcado para hoje", o próximo agendado quando há, e "Treinar hoje". <!-- UXS-14 -->
2. WHEN o aluno toca em "Treinar hoje" THEN the system SHALL abrir por cima a folha "Qual treino você vai fazer?" com os treinos dos ciclos que cobrem hoje, Treino Livre incluído. <!-- UXS-15 -->
3. WHEN o aluno toca num treino dessa folha THEN the system SHALL agendar hoje e abrir a execução só depois da confirmação do servidor, e IF o servidor recusa THEN the system SHALL manter a folha aberta com o motivo. <!-- UXS-16 -->
4. WHILE não há internet the system SHALL desativar toda ação que agenda e dizer "Agendar precisa de internet.". <!-- UXS-17 -->
5. The system SHALL mostrar em cada treino de uma lista "N exercícios · feito há N dias" (ou "ainda não feito"), com "Z3 moderada" só quando a zona daquele dia é conhecida. <!-- UXS-18 -->
6. WHEN o aluno toca num dia do calendário THEN the system SHALL abrir uma folha: dia de hoje ou futuro vazio lista os treinos (um toque agenda), dia agendado oferece "Começar treino" (hoje) ou "Abrir treino" e "Remover agendamento", dia concluído oferece "Ver cargas e detalhes", e dia passado vazio diz "Nenhum treino neste dia.". <!-- UXS-19 -->
7. WHEN um agendamento feito com um toque é confirmado THEN the system SHALL avisar "<treino>: dd/mm." com "Desfazer", pela mesma regra de remoção de AD-005. <!-- UXS-20 -->
8. The system SHALL trocar o mês com setas ao lado do nome, mostrar a legenda "N concluídos" e "N agendados", e WHERE o mês tem zona SHALL manter o chip nos dias e a legenda em palavras só das zonas presentes. <!-- UXS-21 -->
9. WHEN o dia concluído é aberto THEN the system SHALL mostrar no rodapé "Compartilhar treino" como ação principal e "Abrir treino" abaixo. <!-- UXS-22 -->
10. WHERE o detalhe de um treino é de um ciclo que cobre hoje the system SHALL oferecer "Treinar hoje" (dia livre) ou "Começar treino" ou "Continuar treino" (é o de hoje), ou dizer "Você já treinou hoje." ou "Hoje já tem X.". <!-- UXS-23 -->
11. WHEN o aluno toca em "Agendar para outro dia" THEN the system SHALL listar até 7 próximos dias livres do ciclo e um toque SHALL agendar com "Desfazer". <!-- UXS-24 -->

**Independent Test**: num dia sem treino, começar pelo Início. Depois agendar três dias no calendário.

### P1: Quatro abas e evolução da carga (D5, D10)

**Acceptance Criteria**:

1. The system SHALL ter as abas Início, Treinos, Evolução e Perfil, com "Treinos" nas vistas "Calendário" (primeira) e "Meus treinos", e `/diario` e `/treinos` SHALL continuar abrindo a vista correspondente. <!-- UXS-25 -->
2. The system SHALL mostrar em Evolução as vistas "Cargas" (primeira), "Esforço" e "Corpo", e em "Cargas" os treinos como escolha lado a lado, "K de N treinos feitos. Compara o primeiro registro do ciclo com o último." e a progressão por exercício. <!-- UXS-26 -->
3. WHEN "Esforço" abre THEN the system SHALL mostrar primeiro a situação em palavras, depois o gráfico e "Como ler", e SHALL mostrar período, intensidade e semanas só após "Ver intensidade, semanas e período" (com "Mostrar menos"). <!-- UXS-27 --> <!-- Alterado por WUI-11 a WUI-13 (workout-ui-tweaks): o período fica sempre visível, no topo. -->

### P2: Início enxuto (D8)

**Acceptance Criteria**:

1. WHEN o aluno toca num dia da semana do Início THEN the system SHALL abrir a mesma folha do calendário e SHALL dizer "Toque num dia para ver ou agendar.". <!-- UXS-28 -->
2. The system SHALL mostrar só o último treino em uma linha "Último treino: X, dd/mm", escondida quando hoje está concluído. <!-- UXS-29 -->
3. The system SHALL mostrar cada relógio em uma linha com o estado, e "Trocar de relógio" SHALL ficar na tela do relógio. <!-- UXS-30 -->
4. WHEN hoje está concluído THEN the system SHALL mostrar "Concluído hoje", "Compartilhar treino" e "Ver cargas e detalhes", e WHEN hoje está agendado SHALL mostrar "Treino de hoje", o nome, os exercícios e "Começar treino" ou "Continuar treino". <!-- UXS-31 -->

### P2: Peso, Perfil e Compartilhar (D9)

**Acceptance Criteria**:

1. WHEN o aluno abre "Registrar medição" em Evolução > Corpo THEN the system SHALL mostrar por cima o peso primeiro, já com o último valor, com "−" e "+" de 0,1 kg e o botão "Salvar X kg", e os demais campos atrás de "Outra data, gordura, cintura e bioimpedância". <!-- UXS-32 -->
2. IF o peso salvo sem outro campo é igual ao último THEN the system SHALL avisar "É o mesmo peso de dd/mm. Toque de novo para confirmar." e salvar só no segundo toque. <!-- UXS-33 -->
3. The system SHALL mostrar o Perfil como lista: cartão com iniciais, nome, e-mail, altura e peso com "Editar", linha do relógio, "Contar descanso", Aparência, e Trocar senha, Política de privacidade, Sair e Excluir minha conta, sem botão principal. <!-- UXS-34 -->
4. The system SHALL abrir Compartilhar com a arte pronta e "Compartilhar" no rodapé, com "Usar minha foto" e "Personalizar", e todas as escolhas de hoje SHALL continuar dentro deles. <!-- UXS-35 -->

## Edge Cases

- WHEN a série aberta é a última e a carga é inválida THEN the system SHALL marcar a série, não concluir, e mostrar "Concluir exercício" desativado com o erro da carga. <!-- UXS-36 -->
- IF "Desfazer" é recusado (sem internet ou já com carga registrada) THEN the system SHALL dizer o motivo e manter o que está gravado. <!-- UXS-37 -->
- WHEN não há ciclo ativo no dia THEN the system SHALL dizer "Nenhum ciclo ativo neste dia." na folha, sem lista. <!-- UXS-38 -->
- The system SHALL manter alvo mínimo `minTouch`, rótulo de leitor de tela, fonte ampliada (`largeText`) e redução de movimento em todo componente novo. <!-- UXS-39 -->

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| UXS-01 | Treino | Execute | Verified |
| UXS-02 | Treino | Execute | Verified |
| UXS-03 | Treino | Execute | Verified |
| UXS-04 | Treino | Execute | Verified |
| UXS-05 | Treino | Execute | Verified |
| UXS-06 | Treino | Execute | Verified |
| UXS-07 | Treino | Execute | Verified |
| UXS-08 | Treino | Execute | Verified |
| UXS-09 | Treino | Execute | Verified |
| UXS-10 | Fim | Execute | Verified |
| UXS-11 | Fim | Execute | Verified |
| UXS-12 | Fim | Execute | Verified |
| UXS-13 | Fim | Execute | Verified |
| UXS-14 | Começar | Execute | Verified |
| UXS-15 | Começar | Execute | Verified |
| UXS-16 | Começar | Execute | Verified |
| UXS-17 | Começar | Execute | Verified |
| UXS-18 | Começar | Execute | Verified |
| UXS-19 | Começar | Execute | Verified |
| UXS-20 | Começar | Execute | Verified |
| UXS-21 | Começar | Execute | Verified |
| UXS-22 | Começar | Execute | Verified |
| UXS-23 | Começar | Execute | Verified |
| UXS-24 | Começar | Execute | Verified |
| UXS-25 | Abas | Execute | Verified |
| UXS-26 | Abas | Execute | Verified |
| UXS-27 | Abas | Execute | Verified |
| UXS-28 | Início | Execute | Verified |
| UXS-29 | Início | Execute | Verified |
| UXS-30 | Início | Execute | Verified |
| UXS-31 | Início | Execute | Verified |
| UXS-32 | Peso | Execute | Verified |
| UXS-33 | Peso | Execute | Verified |
| UXS-34 | Perfil | Execute | Verified |
| UXS-35 | Compartilhar | Execute | Verified |
| UXS-36 | Edge | Execute | Verified |
| UXS-37 | Edge | Execute | Verified |
| UXS-38 | Edge | Execute | Verified |
| UXS-39 | Edge | Execute | Verified |
| UXS-40 | Treino | Execute | Verified |
| UXS-41 | Treino | Execute | Verified |
| UXS-42 | Treino | Execute | Verified |
| UXS-43 | Treino | Execute | Verified |
| UXS-44 | Treino | Execute | Verified |
| UXS-45 | Treino | Execute | Verified |

## Success Criteria

- [ ] `npm run typecheck`, `npm run lint` e `npm test` passam
- [ ] O responsável percorre os fluxos no Expo Go
