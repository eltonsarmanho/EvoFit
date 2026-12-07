# profile-devices Specification

## Problem Statement

O app não tem a aba Perfil prevista no plano. O aluno não vê nem corrige os próprios dados, não troca a senha, não sincroniza o relógio Polar, e o botão "Sair" está provisório na Início.

## Goals

- [ ] Aba "Perfil" com dados pessoais, senha, relógios e sair
- [ ] O aluno corrige os dados pessoais e troca a senha sem usar o site

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Conectar ou desconectar o Polar no app | A autorização do Polar volta para o site. Passou a ser feito por `polar-connection` |
| Foto de perfil e troca de e-mail | O servidor não oferece |
| Excluir a conta pelo app | O servidor não oferece ao aluno. Tratado em `hardening` como requisito de loja |
| Criar a primeira senha (conta só com Google) | O app entra com e-mail e senha |
| Mudar o que a tela "Relógio Garmin" faz | Entregue em `garmin-connection` |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Quinta aba | "Perfil", depois de "Evolução" | Previsto no plano do app, limite de 5 itens (Material 3, Navigation bar) | n |
| Campos editáveis | Nome, data de nascimento, sexo, altura (cm) e peso (kg). E-mail só leitura | São os que o servidor aceita do aluno. O identificador do Polar é técnico e fica de fora | n |
| Peso do perfil e da Evolução | São registros diferentes. O perfil não cria medição na Evolução | O servidor guarda em lugares separados | n |
| Data de nascimento | Digitada como DD/MM/AAAA e validada no app antes do envio | O servidor apaga a data em silêncio quando o formato é inválido | n |
| "Sair" | Sai da Início e vai para o Perfil, com a mesma confirmação | Era provisório | n |
| Endereço do site para o Polar | Variável opcional `EXPO_PUBLIC_WEB_URL`. Sem ela, só o texto | Repositório público: nenhum endereço de produção no código | n |
| Editar sem internet | Não há fila. Salvar exige conexão | Mesma regra das medições | n |
| Valor do sexo | Grava `M`, `F` ou `O` e lê também `MALE`, `FEMALE` e `OTHER` | É o que o formulário atual do site grava. Há registros antigos com a palavra inteira | n |
| Senha longa | Máximo de 72 bytes | O login do app recusa senhas maiores | n |

**Open questions:** none - all resolved or logged above. Spec aprovada pelo pedido de implementação do responsável em 2026-12-07.

---

## User Stories

### P1: Ver e corrigir meus dados ⭐ MVP

**User Story**: As a aluno, I want ver e corrigir meus dados so that o treinador e os cálculos usem informação certa.

**Acceptance Criteria**:

1. WHEN o aluno abre a aba "Perfil" THEN the system SHALL exibir nome, e-mail, data de nascimento (DD/MM/AAAA), sexo, altura em cm e peso em kg, com "Não informado" nos campos vazios.  <!-- PROF-01 -->
2. WHEN o aluno salva uma alteração THEN the system SHALL enviar somente os campos alterados, enviar um campo opcional apagado como vazio e exibir "Dados salvos." só depois da confirmação do servidor.  <!-- PROF-02 -->
3. IF o nome está vazio, a data não existe, é anterior a 1900 ou está no futuro, a altura está fora de 50 a 250 cm ou o peso fora de 20 a 400 kg THEN the system SHALL apontar o campo com a mensagem do limite e não enviar.  <!-- PROF-03 -->
4. WHILE o app está sem internet the system SHALL desabilitar "Salvar" e exibir "Precisa de internet.".  <!-- PROF-04 -->
5. IF o envio falha THEN the system SHALL manter o que foi digitado e exibir "Não foi possível salvar. Tente de novo.".  <!-- PROF-05 -->
6. IF a leitura do perfil falha por rede ou erro do servidor e há cópia no aparelho THEN the system SHALL exibir a cópia com "Atualizado há …", e sem cópia SHALL exibir "Não foi possível carregar o perfil." com "Tentar de novo".  <!-- PROF-06 -->

**Independent Test**: mudar a altura, ver "Dados salvos." e conferir o valor no site.

### P1: Sair pelo Perfil ⭐ MVP

**User Story**: As a aluno, I want sair da conta pelo Perfil so that eu encontre a ação onde espero.

**Acceptance Criteria**:

1. WHEN o aluno toca em "Sair" no Perfil THEN the system SHALL seguir a mesma regra de hoje, inclusive o aviso sobre registros não enviados, e a Início SHALL NOT exibir "Sair".  <!-- PROF-07 -->

**Independent Test**: sair com um registro pendente e ver o aviso.

### P1: Trocar a senha ⭐ MVP

**User Story**: As a aluno, I want trocar minha senha so that eu substitua a senha que recebi por e-mail.

**Acceptance Criteria**:

1. WHERE a conta tem senha THEN the system SHALL oferecer "Trocar senha" com "Senha atual", "Nova senha" e "Repita a nova senha", ocultas e com a opção de mostrar.  <!-- PROF-08 -->
2. IF a nova senha tem menos de 8 caracteres ou mais de 72 bytes, é diferente da repetição ou é igual à atual THEN the system SHALL exibir o motivo e não enviar.  <!-- PROF-09 -->
3. WHEN o servidor confirma a troca THEN the system SHALL apagar os três campos, exibir "Senha alterada." e manter a sessão.  <!-- PROF-10 -->
4. IF o servidor responde que a senha atual está incorreta THEN the system SHALL exibir "Senha atual incorreta." e manter a sessão aberta.  <!-- PROF-11 -->
5. The system SHALL NOT guardar as senhas em cache, armazenamento, log, parâmetro de rota ou mutation.  <!-- PROF-12 -->

**Independent Test**: errar a senha atual (continua logado) e depois trocar de verdade.

### P2: Meus relógios

**User Story**: As a aluno, I want ver meus relógios em um lugar so that eu saiba o que está conectado e sincronize.

**Acceptance Criteria**:

1. WHEN o Perfil abre THEN the system SHALL exibir "Relógio Garmin" com o estado da conexão, e tocar nele SHALL abrir a tela "Relógio Garmin".  <!-- PROF-13 -->
2. WHEN o Perfil abre THEN the system SHALL exibir "Relógio Polar" como "Conectado" ou "Não conectado".  <!-- PROF-14 --> (na tela "Relógio Polar" desde polar-connection, POL-18 a POL-20)
3. WHILE o Polar não está conectado the system SHALL exibir "Conecte o Polar pelo site do EvoFit.", e WHERE o endereço do site está configurado SHALL oferecer "Abrir o site".  <!-- PROF-15 --> (substituído por polar-connection, POL-01)
4. WHEN o aluno toca em "Sincronizar agora" THEN the system SHALL fazer uma única chamada por vez com o andamento visível, informar a quantidade de atividades novas e recarregar os gráficos quando houver mudança.  <!-- PROF-16 --> (na tela "Relógio Polar" desde polar-connection, POL-18 a POL-20)
5. IF a sincronização do Polar falha THEN the system SHALL exibir "Não foi possível sincronizar o Polar." e permitir tentar de novo.  <!-- PROF-17 --> (na tela "Relógio Polar" desde polar-connection, POL-18 a POL-20)

**Independent Test**: com um Polar já conectado pelo site, sincronizar e ver a contagem.

---

## Edge Cases

- IF outro aluno entra no mesmo aparelho THEN the system SHALL NOT mostrar os dados do anterior.
- IF o servidor devolve um sexo fora das opções do app THEN the system SHALL exibir o texto recebido e só alterá-lo se o aluno escolher outra opção.
- WHILE um salvamento está em andamento the system SHALL ignorar novos toques em "Salvar".
- IF um campo guardado tem valor fora do limite e o aluno não o alterou THEN the system SHALL permitir salvar os outros campos.
- IF a troca de senha fica sem resposta do servidor THEN the system SHALL dizer que não foi possível confirmar e que a nova senha vale se a atual for recusada.

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | PROF-03, PROF-09 |
| Failure / partial-failure states | PROF-05, PROF-06, PROF-17 |
| Idempotency / retry | Reenviar os mesmos dados é inofensivo. Um envio por vez |
| Auth boundaries | PROF-11, o servidor identifica o aluno pelo token |
| Concurrency / ordering | Caso de borda do salvamento, PROF-16 |
| Data lifecycle | PROF-12, cópia do perfil apagada com os dados do aluno |
| Observability | N/A because: o app não tem coleta de métricas |
| External-dependency failure | PROF-17 |
| State-transition integrity | PROF-10, PROF-11 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| PROF-01 | P1: Dados | T2 | Verified |
| PROF-02 | P1: Dados | T2 | Verified |
| PROF-03 | P1: Dados | T2 | Verified |
| PROF-04 | P1: Dados | T2 | Verified |
| PROF-05 | P1: Dados | T2 | Verified |
| PROF-06 | P1: Dados | T2 | Verified |
| PROF-07 | P1: Sair | T2 | Verified |
| PROF-08 | P1: Senha | T3 | Verified |
| PROF-09 | P1: Senha | T3 | Verified |
| PROF-10 | P1: Senha | T3 | Verified |
| PROF-11 | P1: Senha | T3 | Verified |
| PROF-12 | P1: Senha | T3 | Verified |
| PROF-13 | P2: Relógios | T4 | Verified |
| PROF-14 | P2: Relógios | T4 | Verified |
| PROF-15 | P2: Relógios | T4 | Verified |
| PROF-16 | P2: Relógios | T4 | Needs Fix |
| PROF-17 | P2: Relógios | T4 | Needs Fix |

**Coverage:** 17 total, 17 mapped to tasks, 0 unmapped

---

## Success Criteria

- [ ] O aluno corrige um dado e troca a senha sem abrir o site
- [ ] Todas as ações de conta estão na aba Perfil
