# app-settings Specification

**Status: aprovada em 2026-12-07.** Muda o app, o servidor (repositório privado) e o banco. Torna opcional o timer de descanso (TRAIN-44 a TRAIN-51).

## Problem Statement

O aluno não escolhe a aparência do app, que segue a do aparelho. E o timer de descanso aparece para todos, mesmo para quem não o quer.

## Goals

- [ ] O aluno escolhe o modo escuro ou claro
- [ ] O timer entre séries só aparece para quem o ligar

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Configurações no site | O pedido é sobre o app |
| Mudar a duração do descanso | Continua vindo das orientações do treino, definidas pelo professor |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| "Tabela de configuração" | Tabela no banco do servidor, uma linha por aluno, com cópia no aparelho | Decisão do responsável em 2026-12-07 | y |
| Opções de aparência | "Automático", "Claro" e "Escuro", começando em "Automático" | "Automático" mantém o que o app faz hoje. É o conjunto que o [Material Design](https://developer.android.com/develop/ui/views/theming/darktheme) recomenda | y |
| Onde ficam | Seção "Configurações" na aba Perfil | É onde ficam as escolhas da conta e dos relógios | y |
| Alcance | Valem para o aluno, em qualquer aparelho. Sem login, o app segue o aparelho | Consequência da tabela por aluno | y |
| Timer desligado por padrão | Vale também para quem já usa o app | Pedido do responsável em 2026-12-07 | y |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Aparência ⭐ MVP

**User Story**: As a aluno, I want escolher o modo escuro so that o app fique confortável para mim.

**Acceptance Criteria**:

1. WHEN o aluno abre o Perfil THEN the system SHALL exibir em "Configurações" a escolha "Aparência" com "Automático", "Claro" e "Escuro", marcando a atual.  <!-- CONF-01 -->
2. WHILE nenhuma escolha foi feita the system SHALL seguir a aparência do aparelho.  <!-- CONF-02 -->
3. WHEN o aluno escolhe "Claro" ou "Escuro" THEN the system SHALL aplicar a escolha na hora em todas as telas.  <!-- CONF-03 -->
4. WHEN o app é reaberto com a sessão ativa THEN the system SHALL abrir com a aparência escolhida.  <!-- CONF-04 -->

**Independent Test**: escolher "Escuro" com o aparelho no modo claro, fechar e abrir o app.

### P1: Tempo entre séries ⭐ MVP

**User Story**: As a aluno, I want ligar o tempo entre séries só se eu quiser so that a tela do treino fique simples.

**Acceptance Criteria**:

1. WHEN o aluno abre o Perfil THEN the system SHALL exibir em "Configurações" a chave "Tempo entre séries" com o texto "Conta o descanso quando você marca uma série.".  <!-- CONF-05 -->
2. WHILE o aluno não ligou a chave the system SHALL NOT contar o descanso, avisar o fim dele ou manter a tela acesa. A vibração curta do próprio toque na série (TRAIN-09) continua.  <!-- CONF-06 -->
3. WHILE a chave está ligada the system SHALL contar o descanso como hoje (TRAIN-44 a TRAIN-51).  <!-- CONF-07 -->

**Independent Test**: marcar uma série sem ligar a chave, ligar e marcar a próxima.

---

### P1: Configurações por aluno ⭐ MVP

**User Story**: As a aluno, I want que minhas escolhas me acompanhem so that eu não as refaça em outro celular.

**Acceptance Criteria**:

1. WHEN o aluno muda uma escolha THEN the system SHALL aplicá-la na hora e gravar no servidor somente o campo mudado.  <!-- CONF-08 -->
2. IF o envio de uma escolha falha THEN the system SHALL mantê-la no aparelho e reenviá-la quando o app voltar a ser aberto. "Sair" antes disso a descarta.  <!-- CONF-09 -->
3. WHEN o aluno entra no app THEN the system SHALL usar as escolhas gravadas para ele no servidor, salvo uma ainda não enviada.  <!-- CONF-10 -->
4. WHEN o aluno sai THEN the system SHALL voltar a seguir a aparência do aparelho.  <!-- CONF-11 -->

**Independent Test**: escolher "Escuro", sair, entrar de novo e ver o app escuro.

---

## Edge Cases

- IF não há escolha guardada e a leitura falha THEN the system SHALL usar "Automático" e o timer desligado.
- IF a gravação no aparelho falha THEN the system SHALL aplicar a escolha até o app fechar e exibir "Não foi possível guardar a escolha.".
- IF outro aluno entra antes da resposta THEN the system SHALL descartar o resultado.
- IF o treino não informa o tempo de descanso THEN the system SHALL NOT exibir o timer, mesmo com a chave ligada.

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | Primeiro caso de borda, um valor guardado desconhecido conta como falha de leitura |
| Failure / partial-failure states | Primeiro e segundo casos de borda |
| Idempotency / retry | CONF-09, gravar o mesmo valor de novo não muda nada |
| Auth boundaries | O servidor lê e grava só a linha de quem está autenticado |
| Concurrency / ordering | A última escolha vale, terceiro caso de borda |
| Data lifecycle | A linha do aluno é apagada junto com a conta |
| Observability | N/A because: o app não tem coleta de métricas |
| External-dependency failure | N/A because: não há serviço externo |
| State-transition integrity | CONF-06, CONF-07 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| CONF-01 | P1: Aparência | Execute | Implementado |
| CONF-02 | P1: Aparência | Execute | Implementado |
| CONF-03 | P1: Aparência | Execute | Implementado |
| CONF-04 | P1: Aparência | Execute | Implementado |
| CONF-05 | P1: Tempo | Execute | Implementado |
| CONF-06 | P1: Tempo | Execute | Implementado |
| CONF-07 | P1: Tempo | Execute | Implementado |
| CONF-08 | P1: Por aluno | Execute | Implementado |
| CONF-09 | P1: Por aluno | Execute | Implementado |
| CONF-10 | P1: Por aluno | Execute | Implementado |
| CONF-11 | P1: Por aluno | Execute | Implementado |

**Coverage:** 11 total, tarefas implícitas, uma por commit

---

## Success Criteria

- [ ] Quem não ligar o timer nunca o vê
- [ ] A aparência escolhida permanece depois de reabrir o app
