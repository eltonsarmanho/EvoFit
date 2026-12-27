# app-update-notice Specification

**Status: aprovada em 2026-12-27**, com a publicação na Play Store confirmada. Para a versão 1.0.8.

## Problem Statement

O aluno com a atualização automática desligada continua numa versão antiga e não sabe que há uma nova. O app não tem como avisar.

## Goals

- [ ] A partir da 1.0.8, o aluno vê no Início que há uma versão mais nova e chega à loja com um toque

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Obrigar a atualizar ou bloquear o app | O pedido é avisar, e bloquear impediria o treino na academia |
| Notificação com o app fechado (push) | Fica para uma versão própria |
| Atualização sem passar pela loja (EAS Update) | Fica para depois |
| Aviso no sino | O sino é do que o professor faz pelo aluno |
| Aviso para quem está na 1.0.7 ou antes | Essas versões não têm como perguntar |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| De onde vem a versão mais nova | Uma rota do nosso backend, com um valor por plataforma na configuração do servidor | A Play Store não oferece consulta pública, e a Apple e o Google aprovam em momentos diferentes | y |
| Quem muda o valor | A equipe, depois que a loja aprova a versão, com autorização para mexer no servidor | Avisar antes mandaria o aluno para uma loja sem a novidade | y |
| Onde aparece | Um cartão no topo do Início | É a primeira tela, e não interrompe o treino | y |
| "Agora não" | Esconde o cartão até sair uma versão ainda mais nova, por aluno, e continua valendo depois de "Sair" | Não insistir, como as outras escolhas do aparelho (WUI-16) | y |
| Endereço na App Store | `https://apps.apple.com/br/app/id6844738273` | Número informado, conferido na loja do Brasil com a versão 1.0.7 | y |
| Endereço na Play Store | `https://play.google.com/store/apps/details?id=com.eltonsarmanho.evofit` | É o identificador do app no projeto. Publicação confirmada em 2026-12-27 | y |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Saber que há versão nova ⭐ MVP

**User Story**: As a aluno, I want ser avisado de uma versão nova so that eu use o app atualizado.

**Acceptance Criteria**:

1. WHEN o Início ganha foco ou o app volta à frente THEN the system SHALL consultar a versão publicada para a plataforma do aparelho.  <!-- UPD-01 -->
2. WHERE a versão publicada é maior que a instalada, comparada número a número, the system SHALL exibir no Início o cartão "Nova versão disponível" com "Versão <x> do EvoFit na loja.", o botão "Atualizar" e a ação "Agora não".  <!-- UPD-02 -->
3. WHEN o aluno toca em "Atualizar" THEN the system SHALL abrir a página do app na App Store no iPhone e na Play Store no Android.  <!-- UPD-03 -->
4. WHEN o aluno toca em "Agora não" THEN the system SHALL esconder o cartão para essa versão.  <!-- UPD-04 -->
5. WHEN é publicada uma versão maior que a recusada THEN the system SHALL exibir o cartão de novo.  <!-- UPD-05 -->
6. IF a versão publicada é igual ou menor que a instalada THEN the system SHALL NOT exibir o cartão.  <!-- UPD-06 -->
7. IF a consulta falha, a rota não existe, a plataforma não tem valor ou o valor não é uma versão THEN the system SHALL NOT exibir cartão nem erro.  <!-- UPD-07 -->
8. IF a loja não abre THEN the system SHALL exibir "Não foi possível abrir a loja. Procure por EvoFit na loja do seu aparelho.".  <!-- UPD-08 -->

**Independent Test**: com 1.0.9 configurada no servidor, um app 1.0.8 mostra o cartão, e um app 1.0.9 não mostra.

### P1: A equipe informa a versão ⭐ MVP

**User Story**: As a equipe, I want informar a versão de cada loja sem publicar código so that o aviso apareça quando a loja aprovar.

**Acceptance Criteria**:

1. WHEN o app autenticado pede `GET /app/version` THEN the backend SHALL responder `{"ios": <versão ou null>, "android": <versão ou null>}` com os valores configurados.  <!-- UPD-09 -->
2. IF um valor não está configurado ou não tem o formato `n.n.n` THEN the backend SHALL responder `null` para ele.  <!-- UPD-10 -->
3. IF o pedido não tem token THEN the backend SHALL responder 401.  <!-- UPD-11 -->

**Independent Test**: sem configuração a resposta traz os dois `null`.

---

## Edge Cases

- IF a versão tem partes com mais de um dígito THEN the system SHALL comparar como número, de modo que 1.0.10 é maior que 1.0.9.
- WHILE o texto do aparelho está ampliado the system SHALL manter o botão e a ação inteiros, um abaixo do outro.
- The system SHALL guardar no aparelho somente a versão recusada.

---

## Publicação

A configuração do servidor precisa entregar `APP_LATEST_IOS` e `APP_LATEST_ANDROID` ao backend, não só tê-las no arquivo de ambiente. Sem isso a rota responde `null` e ninguém vê o cartão.

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | UPD-07, UPD-10 |
| Failure / partial-failure states | UPD-07, UPD-08 |
| Auth boundaries & rate limits | UPD-11 |
| Data lifecycle / expiry | Edge cases, UPD-05 |
| External-dependency failure | UPD-08 |
| Demais dimensões | N/A because: somente leitura, sem dado do aluno no servidor |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| UPD-01 | P1: Aviso | Execute | Needs Fix |
| UPD-02 | P1: Aviso | Execute | Needs Fix |
| UPD-03 | P1: Aviso | Execute | Verified |
| UPD-04 | P1: Aviso | Execute | Verified |
| UPD-05 | P1: Aviso | Execute | Verified |
| UPD-06 | P1: Aviso | Execute | Verified |
| UPD-07 | P1: Aviso | Execute | Needs Fix |
| UPD-08 | P1: Aviso | Execute | Verified |
| UPD-09 | P1: Equipe | Execute | Verified |
| UPD-10 | P1: Equipe | Execute | Verified |
| UPD-11 | P1: Equipe | Execute | Verified |

**Coverage:** 11 total, tarefas implícitas, uma por commit

---

## Success Criteria

- [ ] Publicada a 1.0.9 e informada no servidor, um aluno na 1.0.8 vê o cartão ao abrir o app
