# load-overview Specification

**Status: aprovada em 2026-12-27**, com as cinco escolhas marcadas "n" confirmadas. Protótipo aprovado em 2026-12-27 (versão "só percentual"). Substitui a disposição de `progression-summary` (PROG-01 a PROG-06, PROG-08, PROG-10) e os textos de UXS-26 na vista Cargas.

## Problem Statement

Na vista Cargas, os nomes de todos os treinos empilhados ocupam quase meia tela, e cada exercício gasta quatro linhas com barras e pesos, embora o que o aluno procure seja o percentual.

## Goals

- [ ] O aluno vê pelo menos 6 exercícios com o percentual na primeira tela de um aparelho de 390 por 844 pt com texto no tamanho padrão

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Barras ou gráficos por exercício | O responsável escolheu só o percentual |
| Detalhe ao tocar no exercício (começo, último, data da melhor marca) | Removido a pedido do responsável |
| Melhor marca de ciclos encerrados | O app só recebe os ciclos ativos |
| Mudar como as sessões são carregadas | DIARY-31, DIARY-33 e DIARY-34 continuam valendo |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| O que comparar | Primeiro e último registro do exercício no treino do ciclo, a pirâmide pela maior carga | Regra atual de PROG | y |
| Melhor marca | Maior carga entre as sessões do ciclo, só quando é maior que a última | Protótipo aprovado | y |
| Casas do percentual | Inteiro, e "<1%" quando a mudança arredonda para zero | O inteiro foi aprovado no protótipo, e "+0%" diria que nada mudou | y |
| Primeira carga é peso corporal | Vai para "Subiram" mostrando "+<d> kg" no lugar do percentual, depois dos percentuais | Não há percentual sobre zero | y |
| Carga que não é um peso | Grupo "Sem comparação", com os dois textos registrados | O protótipo não mostra esse caso, e PROG-07 proíbe concluir | y |
| Ordem dentro do grupo | Do maior para o menor percentual, empate pela ordem do treino | Protótipo aprovado | y |
| Datas por exercício | Saem da tela e da frase do leitor de tela, fica o período do ciclo | Removidas a pedido do responsável, e o leitor de tela diz o mesmo que a tela | y |
| Nome do ciclo | Aparece no campo Treino e na lista só quando há mais de um ciclo ativo | Com um ciclo o nome não distingue nada | y |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Escolher o treino num campo só ⭐ MVP

**User Story**: As a aluno, I want escolher o treino sem a lista ocupar a tela so that as cargas apareçam logo.

**Acceptance Criteria**:

1. WHEN o aluno abre Cargas THEN the system SHALL exibir um único campo "Treino" com o nome do treino escolhido, que é o primeiro com alguma carga registrada.  <!-- CRG-01 -->
2. WHEN o aluno toca no campo Treino THEN the system SHALL abrir um painel "Escolha o treino" com todos os treinos dos ciclos ativos, exceto o Treino Livre, com o atual marcado.  <!-- CRG-02 -->
3. WHEN o aluno escolhe um treino no painel THEN the system SHALL fechar o painel e carregar somente as sessões desse treino.  <!-- CRG-03 -->
4. WHERE há um único treino the system SHALL exibir o nome no campo sem abrir o painel e sem a seta.  <!-- CRG-04 -->
5. WHERE há mais de um ciclo ativo the system SHALL exibir o nome do ciclo abaixo do nome de cada treino.  <!-- CRG-05 -->

**Independent Test**: com cinco treinos, a tela mostra um campo e o painel lista os cinco.

### P1: Percentual por exercício em duas linhas ⭐ MVP

**User Story**: As a aluno, I want ver o percentual de cada exercício so that eu saiba de relance quanto evoluí.

**Acceptance Criteria**:

1. WHEN as sessões terminam de carregar THEN the system SHALL exibir por exercício o nome com o percentual ao lado e, na segunda linha, "<primeira> → <última> kg" com vírgula decimal.  <!-- CRG-06 -->
2. WHERE a última carga é maior que a primeira the system SHALL exibir "▲ +<p>%" na cor de sucesso, com p inteiro.  <!-- CRG-07 -->
3. WHERE a última carga é menor que a primeira the system SHALL exibir "▼ -<p>%" na cor de atenção.  <!-- CRG-08 -->
4. WHERE a última carga é igual à primeira the system SHALL exibir "= 0%" e somente uma carga na segunda linha.  <!-- CRG-09 -->
5. IF a mudança arredonda para zero sem as cargas serem iguais THEN the system SHALL exibir "<1%" com a seta do sentido.  <!-- CRG-10 -->
6. IF a primeira carga é peso corporal e a última tem kg THEN the system SHALL exibir "▲ +<d> kg" e "Peso corporal → <d> kg".  <!-- CRG-11 -->
7. IF o exercício tem um único registro THEN the system SHALL exibir "Novo" e a carga registrada.  <!-- CRG-12 -->
8. WHERE a maior carga do ciclo é maior que a última the system SHALL exibir "Melhor: <m> kg" na segunda linha.  <!-- CRG-13 -->
9. The system SHALL oferecer cada exercício ao leitor de tela como uma frase só, com as cargas, o percentual em palavras ("subiu", "caiu", "sem mudança") e a melhor marca quando exibida.  <!-- CRG-14 -->

**Independent Test**: supino de 8 para 10 kg mostra "▲ +25%" e "8 → 10 kg", e mesa flexora de 20 para 25 kg com 45 kg no meio mostra "Melhor: 45 kg".

### P1: Grupos destacados ⭐ MVP

**User Story**: As a aluno, I want ver separado o que subiu e o que caiu so that eu saiba onde prestar atenção.

**Acceptance Criteria**:

1. The system SHALL agrupar os exercícios nesta ordem: "Subiram", "Caíram", "Sem mudança", "Sem comparação", "Primeiro registro".  <!-- CRG-15 -->
2. The system SHALL exibir em cada título um ícone próprio, o nome, a quantidade e um fundo leve na cor do grupo, com contraste de texto de pelo menos 4,5:1 nos temas claro e escuro.  <!-- CRG-16 -->
3. IF um grupo não tem exercício THEN the system SHALL ocultar o título dele.  <!-- CRG-17 -->
4. WHEN há vários exercícios num grupo THEN the system SHALL ordená-los do maior para o menor percentual.  <!-- CRG-18 -->
5. IF a primeira ou a última carga não é um peso THEN the system SHALL listar o exercício em "Sem comparação" com os dois textos como foram registrados.  <!-- CRG-19 -->
6. WHERE há exercício comparável the system SHALL exibir "<N> de <M> exercícios subiram", em que M conta os comparáveis.  <!-- CRG-20 -->
7. The system SHALL exibir abaixo do resumo "Do começo do ciclo até agora · <K> de <A> treinos feitos · dd/mm a dd/mm".  <!-- CRG-21 -->

**Independent Test**: um treino com uma queda mostra "Caíram 1" com o ícone, e sem exercício igual o título "Sem mudança" não aparece.

---

## Edge Cases

- WHILE o texto do aparelho está ampliado the system SHALL pôr o percentual abaixo do nome.
- IF alguma sessão falha ao carregar THEN the system SHALL manter os avisos e o "Tentar de novo" atuais (DIARY-33, PROG-09).
- IF o treino não tem carga registrada THEN the system SHALL exibir "Nenhuma carga registrada neste ciclo ainda." (DIARY-30).

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | CRG-11, CRG-19 |
| Failure / partial-failure states | Edge cases |
| Concurrency / ordering | CRG-03, CRG-18 |
| Demais dimensões | N/A because: somente leitura das mesmas rotas, nada novo é guardado |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| CRG-01 | P1: Campo Treino | Execute | Implementing |
| CRG-02 | P1: Campo Treino | Execute | Implementing |
| CRG-03 | P1: Campo Treino | Execute | Implementing |
| CRG-04 | P1: Campo Treino | Execute | Implementing |
| CRG-05 | P1: Campo Treino | Execute | Implementing |
| CRG-06 | P1: Percentual | Execute | Implementing |
| CRG-07 | P1: Percentual | Execute | Implementing |
| CRG-08 | P1: Percentual | Execute | Implementing |
| CRG-09 | P1: Percentual | Execute | Implementing |
| CRG-10 | P1: Percentual | Execute | Implementing |
| CRG-11 | P1: Percentual | Execute | Implementing |
| CRG-12 | P1: Percentual | Execute | Implementing |
| CRG-13 | P1: Percentual | Execute | Implementing |
| CRG-14 | P1: Percentual | Execute | Implementing |
| CRG-15 | P1: Grupos | Execute | Implementing |
| CRG-16 | P1: Grupos | Execute | Implementing |
| CRG-17 | P1: Grupos | Execute | Implementing |
| CRG-18 | P1: Grupos | Execute | Implementing |
| CRG-19 | P1: Grupos | Execute | Implementing |
| CRG-20 | P1: Grupos | Execute | Implementing |
| CRG-21 | P1: Grupos | Execute | Implementing |

**Coverage:** 21 total, tarefas implícitas, uma por commit

---

## Success Criteria

- [ ] Nenhuma conta e nenhum toque são necessários para saber quanto cada carga mudou
