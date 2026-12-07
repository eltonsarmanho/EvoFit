# ai-reports Specification

**Status: pendente de implementação** (decisão do responsável em 2026-12-07). Não implementar sem um novo pedido.

## Problem Statement

O relatório com inteligência artificial orienta o aluno, mas a interpretação é responsabilidade do personal. Só o personal deve gerar o relatório e enviá-lo ao aluno por e-mail.

## Goals

- [ ] O personal gera o relatório de um aluno e o envia por e-mail
- [ ] O aluno recebe o relatório sem poder gerá-lo por conta própria

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Gerar, listar ou ler relatórios no app do aluno | Regra de negócio: só o personal gera, e a entrega é por e-mail |
| Perfil de personal no app | A gestão de alunos continua no site |
| Envio automático ou agendado | Não pedido |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Quem gera e envia | Somente o personal | Definido pelo responsável | y |
| Entrega | E-mail para o aluno | Definido pelo responsável | y |
| Onde o personal faz isso | No site | O app é do aluno e bloqueia a entrada de personal | n |
| Quem é "personal" | Usuário administrador do site | O servidor não tem hoje outro papel de personal | n |
| Formato do e-mail | Resumo no corpo e relatório completo em PDF anexo | O servidor já gera PDF | n |
| Revisão antes do envio | O personal lê o relatório e confirma o envio | O texto é gerado por inteligência artificial e trata de saúde | n |
| Onde implementar | Backend e site (repositório privado) | O app não muda | n |

**Open questions:** none - all resolved or logged above. As linhas com "n" precisam de confirmação antes de qualquer implementação.

---

## User Stories

### P1: Personal gera e envia o relatório ⭐ MVP

**User Story**: As a personal, I want gerar e revisar o relatório de um aluno so that eu envie uma orientação em que confio.

**Acceptance Criteria**:

1. The system SHALL aceitar a geração e o envio de um relatório somente de um usuário autenticado com papel de personal.  <!-- REPT-01 -->
2. IF um aluno tenta gerar ou enviar um relatório THEN the system SHALL recusar o pedido sem gerar nada.  <!-- REPT-02 -->
3. WHEN o personal pede o relatório de um aluno e um período THEN the system SHALL exibir o texto gerado para revisão antes de qualquer envio.  <!-- REPT-03 -->
4. WHEN o personal confirma o envio THEN the system SHALL enviar o e-mail ao endereço cadastrado do aluno e informar "Relatório enviado." só depois que o serviço de e-mail aceitar a mensagem.  <!-- REPT-04 -->
5. IF a geração ou o envio falha THEN the system SHALL informar a falha, não marcar como enviado e permitir tentar de novo.  <!-- REPT-05 -->
6. WHILE um envio está em andamento the system SHALL impedir um segundo envio do mesmo relatório.  <!-- REPT-06 -->

**Independent Test**: com uma conta de personal, gerar, revisar, enviar e conferir o e-mail. Com uma conta de aluno, ver o pedido recusado.

### P1: O app do aluno não gera relatórios ⭐ MVP

**User Story**: As a personal, I want que o aluno não gere relatórios so that toda orientação passe por mim.

**Acceptance Criteria**:

1. The system SHALL NOT oferecer no app do aluno nenhuma ação de gerar ou ler relatório de inteligência artificial.  <!-- REPT-07 -->

**Independent Test**: percorrer as abas do app e não encontrar a ação.

---

## Edge Cases

- IF o aluno não tem dados no período THEN the system SHALL informar isso ao personal e não gerar o relatório.
- IF o aluno não tem e-mail válido THEN the system SHALL bloquear o envio com o motivo.

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| REPT-01 | P1: Gerar e enviar | - | Pending |
| REPT-02 | P1: Gerar e enviar | - | Pending |
| REPT-03 | P1: Gerar e enviar | - | Pending |
| REPT-04 | P1: Gerar e enviar | - | Pending |
| REPT-05 | P1: Gerar e enviar | - | Pending |
| REPT-06 | P1: Gerar e enviar | - | Pending |
| REPT-07 | P1: App sem relatórios | - | Pending |

**Coverage:** 7 total, 0 mapped to tasks, 7 unmapped

---

## Success Criteria

- [ ] Nenhum relatório chega a um aluno sem a confirmação de um personal
