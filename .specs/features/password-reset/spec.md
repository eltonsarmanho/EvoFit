# password-reset Specification

**Status: aprovada em 2026-12-16** (protótipo aprovado pelo responsável). Muda só o app. O login ganha "Esqueci minha senha": o app pede o e-mail e o servidor envia o link que já existe na web. O aluno cria a nova senha no site e volta ao app para entrar. Substitui o texto de ajuda do login de `mobile-auth` (AUTH-03).

## Problem Statement

O login do app só diz para criar a senha no site, sem atalho. A web tem "Esqueceu a senha?" e o servidor já oferece `POST /auth/forgot-password`, aberto, que responde igual exista ou não a conta.

## Goals

- [ ] "Esqueci minha senha" no login, com a tela de pedir o link
- [ ] Resposta que não revela se a conta existe, e reenvio com espera

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Criar a nova senha dentro do app | Exige link que abre o app e rota nova no servidor. O link do e-mail abre o site, como hoje |
| Limite de pedidos no servidor | O servidor não limita `/auth/forgot-password`. Mudança no servidor exige autorização |
| Recuperar senha de treinador | O login do app recusa treinador. O pedido segue igual e o servidor decide |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Onde o link do e-mail abre | No site (`FRONTEND_URL`), onde o aluno define a senha | Decisão do responsável: manter o fluxo pelo site | y |
| Espera para reenviar | 60 s depois de cada pedido aceito, só no app | O servidor não limita pedidos. A espera reduz repetição por engano | y |
| Texto de sucesso | Fixo e igual para qualquer e-mail | Evita enumeração de contas, como o servidor | y |
| E-mail na rota | Vai como parâmetro `email` só para preencher o campo | Não é segredo. A senha nunca passa por aqui | y |
| Validade do link | "O link vale por 1 hora" | O servidor expira o token em 1 hora | y |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Pedir o link de nova senha ⭐ MVP

**User Story**: As a aluno, I want pedir um link de nova senha pelo app so that eu volte a entrar sem procurar o site.

**Acceptance Criteria**:

1. The system SHALL mostrar no login, abaixo de "Entrar", o link "Esqueci minha senha" (papel de link, alvo de ao menos `minTouch`) no lugar do texto "Esqueceu a senha? Crie uma nova no site…", e ele SHALL abrir `/forgot-password` com o e-mail digitado.  <!-- PWRESET-01 -->
2. The system SHALL oferecer a rota `/forgot-password` no grupo de login, com a barra nativa "Redefinir senha" (volta para o login sem pilha anterior), o título "Esqueceu a senha?", o texto "Informe o e-mail da sua conta. Vamos enviar um link para criar uma nova senha.", o campo "E-mail" (preenchido com o do login) e o botão "Enviar link".  <!-- PWRESET-02 -->
3. IF o e-mail é inválido (mesma regra do login) THEN the system SHALL mostrar "Informe um e-mail válido.", destacar o campo e SHALL NOT chamar o servidor.  <!-- PWRESET-03 -->
4. WHEN o aluno toca em "Enviar link" com e-mail válido THEN the system SHALL enviar `POST /auth/forgot-password` com o e-mail sem espaços nas pontas, com o botão em carregamento, e SHALL NOT enviar outro pedido enquanto um está em andamento.  <!-- PWRESET-04 -->
5. WHEN o servidor responde 2xx THEN the system SHALL mostrar "Verifique seu e-mail", "Se houver uma conta com este e-mail, enviamos um link para criar uma nova senha. O link vale por 1 hora.", os passos "Abra o e-mail e toque no link.", "Crie a nova senha no site." e "Volte ao app e entre.", e o botão "Voltar para o login". O texto SHALL NOT dizer se a conta existe.  <!-- PWRESET-05 -->
6. WHILE passam menos de 60 s do último pedido aceito THEN the system SHALL mostrar "Reenviar em m:ss" desativado, contando por segundo, e depois "Reenviar link", que repete o pedido para o mesmo e-mail.  <!-- PWRESET-06 -->
7. IF o pedido falha THEN the system SHALL mostrar, sem detalhe do servidor, "Sem conexão com o servidor. Verifique sua internet e tente novamente." (rede), "Muitas tentativas. Tente novamente em m:ss." (429, com `Retry-After`) ou "Não foi possível enviar o link. Tente novamente." (demais), mantendo o e-mail digitado.  <!-- PWRESET-07 -->
8. WHILE o aparelho está sem internet THEN the system SHALL desativar "Enviar link" e mostrar "Precisa de internet.".  <!-- PWRESET-08 -->
9. The system SHALL anunciar o resultado e os erros ao leitor de tela, passar o foco ao título do resultado, manter alvos de ao menos `minTouch`, empilhar sem cortar texto com a fonte em `largeText` e SHALL NOT registrar o e-mail em log, cache de consultas ou SQLite.  <!-- PWRESET-09 -->

**Independent Test**: no login, tocar em "Esqueci minha senha", enviar o link e ver "Verifique seu e-mail" e a contagem para reenviar.

---

## Edge Cases

- WHEN o login foi aberto sem e-mail digitado THEN the system SHALL abrir o campo vazio.
- WHEN o aluno volta ao login e abre a tela de novo THEN the system SHALL começar sem contagem, porque a espera vale só enquanto a tela está aberta.
- WHEN o aluno edita o e-mail depois do envio THEN the system SHALL voltar ao formulário só se tocar em "Enviar link" de novo (a tela de resultado mostra o e-mail usado e "Usar outro e-mail").
- WHEN o aluno volta ao formulário com a espera em curso (ou depois de um 429) THEN the system SHALL mostrar "Reenviar em m:ss" desativado no lugar de "Enviar link", mesmo para outro e-mail.
- WHILE o aparelho está sem internet na tela de resultado THEN the system SHALL mostrar "Precisa de internet." e desativar "Reenviar link".

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | PWRESET-03 |
| Failure / partial-failure states | PWRESET-07, PWRESET-08 |
| Idempotency / retry | PWRESET-04 e PWRESET-06: um pedido por vez e espera. Cada pedido novo invalida o anterior no servidor |
| Auth boundaries | A rota é aberta no servidor e não leva Bearer, pois não há sessão. Nenhuma senha nem token passa pelo app |
| Concurrency / ordering | PWRESET-04 |
| Data lifecycle | Nada é guardado no aparelho |
| Observability | N/A because: o app não tem coleta de métricas e nada vai a log (PWRESET-09) |
| External-dependency failure | PWRESET-07. O servidor responde 2xx mesmo se o envio do e-mail falhar, e o texto de PWRESET-05 é honesto com isso ("Se houver…") |
| State-transition integrity | Formulário, enviado e falha derivam do último pedido |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| PWRESET-01 | P1: Pedir o link de nova senha | Execute | Implemented |
| PWRESET-02 | P1: Pedir o link de nova senha | Execute | Implemented |
| PWRESET-03 | P1: Pedir o link de nova senha | Execute | Implemented |
| PWRESET-04 | P1: Pedir o link de nova senha | Execute | Implemented |
| PWRESET-05 | P1: Pedir o link de nova senha | Execute | Implemented |
| PWRESET-06 | P1: Pedir o link de nova senha | Execute | Implemented |
| PWRESET-07 | P1: Pedir o link de nova senha | Execute | Implemented |
| PWRESET-08 | P1: Pedir o link de nova senha | Execute | Implemented |
| PWRESET-09 | P1: Pedir o link de nova senha | Execute | Implemented |
