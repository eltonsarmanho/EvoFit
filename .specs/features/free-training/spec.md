# free-training Specification

**Status: aprovada em 2026-12-08** pelo responsável, com as quatro escolhas da tabela abaixo.

## Problem Statement

O aluno só registra os treinos que o professor prescreveu. Num dia em que quer fazer outra atividade, nada fica registrado e o dia parece sem treino.

## Goals

- [ ] Todo ciclo ativo oferece "Treino Livre", que se agenda e se conclui como um treino do ciclo
- [ ] O registro diz o que foi feito, por quanto tempo e com que esforço, em menos de um minuto

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Tela do professor no site | Resposta do responsável: depois. O site só mostrará o nome "Treino Livre" no calendário |
| Gráficos da Evolução com tempo e esforço | Mudança separada, com regra própria no servidor |
| Aluno criar atividades na lista | Há "Outra atividade" e o campo de texto |
| Importar a atividade do relógio | Fonte diferente, já tratada pela sincronização |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| O que se registra | Atividades, duração, esforço de 0 a 10 e texto opcional | Resposta do responsável. Esforço e duração formam a carga de sessão (Foster et al., J Strength Cond Res, 2001) | y |
| Mesma data de um treino do ciclo | Não pode: o Treino Livre ocupa a data | Resposta do responsável. Para usar o dia, o aluno remove o agendamento antes | y |
| Semana, Início e Diário | Igual ao treino do ciclo: agendado em círculo azul, registrado em verde com ✓ | Resposta do responsável | y |
| Sem ciclo ativo | Não há Treino Livre | O pedido o coloca dentro do ciclo, e agendar exige ciclo ativo | y |
| Grupos da lista | Força, Aeróbico, Flexibilidade, Equilíbrio e coordenação, Esportes | Componentes do ACSM (Garber et al., Med Sci Sports Exerc, 2011). Nomes conforme o 2024 Adult Compendium of Physical Activities (Herrmann et al., J Sport Health Sci, 2024) | y |
| Corrigir depois de concluído | Pode corrigir atividades, duração, esforço e texto. O dia continua concluído | A conclusão é permanente (regra do responsável), e um erro de digitação não deve ficar | y |
| Sem internet | O registro fica no aparelho e é enviado depois | Mesmo comportamento do treino do ciclo | y |

**Lista de atividades:**

- Força: Musculação, Peso do corpo, Treino funcional
- Aeróbico: Caminhada, Corrida, Bicicleta, Natação, Elíptico, Remo, Escada, Pular corda, Dança, Treino intervalado (HIIT)
- Flexibilidade: Alongamento, Mobilidade, Yoga
- Equilíbrio e coordenação: Pilates, Tai chi, Treino de equilíbrio
- Esportes: Futebol, Vôlei, Basquete, Tênis ou beach tennis, Lutas, Outra atividade

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Agendar o Treino Livre ⭐ MVP

**User Story**: As a aluno, I want agendar um Treino Livre so that o dia sem o treino do ciclo ainda conte.

**Acceptance Criteria**:

1. WHERE um ciclo está ativo the system SHALL exibir o cartão "Treino Livre" depois dos treinos do ciclo, mesmo que o ciclo não tenha treinos, sem nível e sem contagem de exercícios.  <!-- FREE-01 -->
2. The system SHALL agendar e remover o Treino Livre com o mesmo seletor de datas, as mesmas marcas de data ocupada e a mesma regra de um treino por data dos treinos do ciclo.  <!-- FREE-02 -->
3. WHEN o Treino Livre está agendado para hoje THEN the system SHALL exibir "Agendado para hoje" no cartão e mostrá-lo na Início como o treino de hoje, e o toque em qualquer um SHALL abrir o registro.  <!-- FREE-03 -->
4. IF o servidor não oferece o Treino Livre THEN the system SHALL NOT exibir o cartão.  <!-- FREE-04 -->

**Independent Test**: agendar o Treino Livre para hoje e ver o círculo azul na Semana e a data ocupada nos outros treinos.

### P1: Registrar o que foi feito ⭐ MVP

**User Story**: As a aluno, I want marcar as atividades que fiz so that o registro seja rápido.

**Acceptance Criteria**:

1. WHEN o aluno abre um Treino Livre agendado THEN the system SHALL exibir a lista de atividades por grupo, com marcação múltipla, e cada opção SHALL dizer ao leitor de tela se está marcada.  <!-- FREE-05 -->
2. The system SHALL pedir a duração em minutos inteiros de 1 a 600 e o esforço de 0 a 10 com uma palavra em cada número, e SHALL aceitar um texto opcional de até 500 caracteres.  <!-- FREE-06 -->
3. IF falta atividade, duração ou esforço, ou um valor está fora do limite THEN the system SHALL desligar "Concluir treino" e dizer o que falta.  <!-- FREE-07 -->
4. WHEN o aluno toca "Concluir treino" THEN the system SHALL pedir confirmação e SHALL NOT gravar antes dela.  <!-- FREE-08 -->
5. WHEN o servidor confirma o registro THEN the system SHALL marcar a data como concluída de forma permanente e exibir "Salvo no servidor".  <!-- FREE-09 -->
6. WHILE o registro não foi confirmado the system SHALL guardá-lo no aparelho, exibir "Pendente de envio" e enviá-lo quando houver internet.  <!-- FREE-10 -->
7. WHEN o aluno corrige um Treino Livre concluído THEN the system SHALL gravar os valores novos e manter a data concluída.  <!-- FREE-11 -->
8. The system SHALL oferecer "Como ler" com o sentido dos grupos e da escala de esforço.  <!-- FREE-12 -->

**Independent Test**: marcar Corrida e Alongamento, 40 minutos, esforço 5, concluir e ver o dia verde com ✓.

### P1: Ver no Diário e na Início ⭐ MVP

**User Story**: As a aluno, I want ver o Treino Livre como os outros treinos so that a minha semana fique completa.

**Acceptance Criteria**:

1. The system SHALL contar o Treino Livre em "N de M treinos" e usar nele os mesmos marcadores de agendado, concluído e perdido.  <!-- FREE-13 -->
2. WHEN o aluno abre no Diário um dia de Treino Livre concluído THEN the system SHALL exibir as atividades, a duração, o esforço em número e palavra e o texto.  <!-- FREE-14 -->
3. IF o Treino Livre já tem registro THEN the system SHALL NOT permitir remover o agendamento, no app e no servidor.  <!-- FREE-15 -->
4. The system SHALL NOT listar o Treino Livre na Progressão, que compara cargas.  <!-- FREE-16 -->

**Independent Test**: abrir o Diário no dia concluído e ver as atividades, sem botão de remover.

---

## Edge Cases

- IF o registro chega para uma data de outro aluno ou sem Treino Livre THEN the system SHALL recusá-lo no servidor.  <!-- FREE-17 -->
- IF o servidor recebe uma atividade fora da lista ou um valor fora do limite THEN the system SHALL recusar o registro inteiro.  <!-- FREE-18 -->
- WHEN o aluno sai com um registro não enviado THEN the system SHALL avisar antes de descartar, como nos outros treinos.  <!-- FREE-19 -->
- WHILE a versão antiga do app está instalada the system SHALL continuar funcionando com o servidor novo.  <!-- FREE-20 -->

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | FREE-06, FREE-07, FREE-18 |
| Failure / partial-failure states | FREE-10 |
| Idempotency / retry | Um registro por agendamento: reenviar grava o mesmo (FREE-10, FREE-11) |
| Auth boundaries | FREE-17 |
| Concurrency / ordering | FREE-02: a regra de um por data é do servidor |
| Data lifecycle | FREE-15, FREE-19 |
| Observability | N/A because: sem métrica nova, e o texto do aluno não vai a registros de log |
| External-dependency failure | N/A because: não há serviço externo |
| State-transition integrity | FREE-08, FREE-09 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| FREE-01 | P1: Agendar | Execute | Implementado |
| FREE-02 | P1: Agendar | Execute | Implementado |
| FREE-03 | P1: Agendar | Execute | Implementado |
| FREE-04 | P1: Agendar | Execute | Implementado |
| FREE-05 | P1: Registrar | Execute | Implementado |
| FREE-06 | P1: Registrar | Execute | Implementado |
| FREE-07 | P1: Registrar | Execute | Implementado |
| FREE-08 | P1: Registrar | Execute | Implementado |
| FREE-09 | P1: Registrar | Execute | Implementado |
| FREE-10 | P1: Registrar | Execute | Implementado |
| FREE-11 | P1: Registrar | Execute | Implementado |
| FREE-12 | P1: Registrar | Execute | Implementado |
| FREE-13 | P1: Ver | Execute | Implementado |
| FREE-14 | P1: Ver | Execute | Implementado |
| FREE-15 | P1: Ver | Execute | Implementado |
| FREE-16 | P1: Ver | Execute | Implementado |
| FREE-17 | Casos de borda | Execute | Implementado |
| FREE-18 | Casos de borda | Execute | Implementado |
| FREE-19 | Casos de borda | Execute | Implementado |
| FREE-20 | Casos de borda | Execute | Implementado |

**Coverage:** 20 total, 7 tarefas

---

## Success Criteria

- [ ] Um dia sem o treino do ciclo pode ficar verde com um registro de menos de um minuto
