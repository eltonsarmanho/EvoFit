# progression-summary Specification

**Status: aprovada em 2026-12-07** (visual "Com barras" escolhido pelo responsável). Substitui a lista de todas as sessões de DIARY-31 e DIARY-32.

## Problem Statement

A Progressão lista todas as datas de cada exercício, e o aluno precisa fazer a conta para saber se evoluiu.

## Goals

- [ ] O aluno entende num relance se a carga de cada exercício aumentou, quanto e desde quando

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Mostrar as sessões do meio | Pedido do responsável |
| Comparar entre ciclos ou ciclos encerrados | O app só recebe os ciclos ativos |
| Mudar como as sessões são carregadas | DIARY-31, DIARY-33 e DIARY-34 continuam valendo |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| O que comparar | O primeiro e o último registro do exercício no treino do ciclo | Pedido: data inicial e final | y |
| Pirâmide | Vale a maior carga | Regra que a variação já usava | y |
| Carga que caiu | "Sem aumento" com quanto a menos | Dizer a verdade sem esconder a queda | y |
| Peso corporal | Conta como 0 kg na diferença, sem porcentagem | Não há porcentagem sobre zero | y |
| Visual | Duas barras horizontais com data e carga | Comparar comprimentos na mesma base é a leitura mais rápida, e a cor nunca é o único sinal (Material Design 3, WCAG 1.4.1) | y |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Evolução num relance ⭐ MVP

**User Story**: As a aluno, I want ver de quanto para quanto fui em cada exercício so that eu saiba se estou progredindo.

**Acceptance Criteria**:

1. WHEN o aluno abre um treino na Progressão THEN the system SHALL exibir por exercício, na ordem do treino, o nome e somente o primeiro e o último registro, cada um com a data `dd/mm`, a carga em kg e uma barra proporcional à carga, em que a maior ocupa a largura toda.  <!-- PROG-01 -->
2. WHERE a última carga é maior que a primeira the system SHALL exibir "▲ Aumentou <d> kg (+<p>%)", com p = d dividido pela primeira carga, no máximo uma casa decimal e vírgula decimal.  <!-- PROG-02 -->
3. WHERE a última carga é igual à primeira the system SHALL exibir "= Sem aumento" e manter as duas cargas.  <!-- PROG-03 -->
4. WHERE a última carga é menor que a primeira the system SHALL exibir "▼ Sem aumento (<d> kg a menos)".  <!-- PROG-04 -->
5. IF o exercício tem um único registro THEN the system SHALL exibir a data, a carga, a barra e "Primeiro registro".  <!-- PROG-05 -->
6. IF a primeira carga é peso corporal e a última tem kg THEN the system SHALL exibir "▲ Aumentou <d> kg", sem porcentagem, e para o peso corporal SHALL escrever "Peso corporal" sem barra.  <!-- PROG-06 -->
7. IF a primeira ou a última carga está num formato que não é de peso THEN the system SHALL exibir os dois textos como foram registrados, sem barra e sem conclusão.  <!-- PROG-07 -->
8. WHERE há exercício com dois registros comparáveis the system SHALL exibir no topo do treino "<N> de <M> exercícios com aumento", em que M conta os exercícios comparáveis.  <!-- PROG-08 -->
9. IF alguma sessão falha ao carregar THEN the system SHALL exibir também "A comparação pode estar incompleta.".  <!-- PROG-09 -->
10. The system SHALL oferecer cada exercício ao leitor de tela como uma frase só, com as datas, as cargas e a conclusão em palavras.  <!-- PROG-10 -->

**Independent Test**: supino com 40 kg em 02/12 e 45 kg em 23/12 mostra "▲ Aumentou 5 kg (+12,5%)" e duas barras, sem a sessão do meio.

---

## Edge Cases

- IF a carga tem decimal THEN the system SHALL escrevê-la com vírgula.
- WHILE o texto do aparelho está ampliado the system SHALL pôr a barra abaixo da data e da carga.

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | PROG-06, PROG-07 |
| Failure / partial-failure states | PROG-09 |
| Idempotency / retry | N/A because: somente leitura, a repetição continua a de DIARY-33 |
| Auth boundaries | N/A because: mesmas rotas e mesma identidade |
| Concurrency / ordering | PROG-01 ordena por data |
| Data lifecycle | N/A because: nada novo é guardado |
| Observability | N/A because: sem métrica nova |
| External-dependency failure | N/A because: não há serviço externo |
| State-transition integrity | N/A because: sem estado novo |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| PROG-01 | P1: Evolução | Execute | Implementado |
| PROG-02 | P1: Evolução | Execute | Implementado |
| PROG-03 | P1: Evolução | Execute | Implementado |
| PROG-04 | P1: Evolução | Execute | Implementado |
| PROG-05 | P1: Evolução | Execute | Implementado |
| PROG-06 | P1: Evolução | Execute | Implementado |
| PROG-07 | P1: Evolução | Execute | Implementado |
| PROG-08 | P1: Evolução | Execute | Implementado |
| PROG-09 | P1: Evolução | Execute | Implementado |
| PROG-10 | P1: Evolução | Execute | Implementado |

**Coverage:** 10 total, tarefas implícitas, uma por commit

---

## Success Criteria

- [ ] Nenhuma conta é necessária para saber se a carga aumentou
