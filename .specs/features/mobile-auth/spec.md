# Autenticação do App (mobile-auth) — Specification

## Problem Statement

O app só tem uma tela de conectividade. O aluno precisa entrar com o e-mail e a senha que o treinador cadastrou, continuar logado entre aberturas do app (inclusive sem internet na academia), ter a sessão renovada sem perceber e poder sair. O backend já emite os tokens (`POST /api/auth/mobile/login`, `/refresh`, `/logout`, `GET /api/auth/mobile/me`; feature `backend-mobile-auth`); falta o cliente que os guarda com segurança, os anexa às requisições, renova o access token e protege as rotas. O app é só para alunos: contas de treinador ou super administrador são recusadas com orientação para usar a web.

## Contrato do backend usado (verificado em `backend-mobile-auth`)

| Chamada | Corpo / cabeçalho | Respostas relevantes |
| ------- | ----------------- | -------------------- |
| `POST /auth/mobile/login` | `{email, password}` | 200 `{access_token, refresh_token, token_type:"bearer", expires_in:900, user:{id, name, email, admin, super_admin}}`; 401 credenciais; 429 com `Retry-After` (segundos); 503 autenticação indisponível; 422 corpo inválido |
| `POST /auth/mobile/refresh` | `{refresh_token}` | 200 mesmo formato do login; 401 sessão inválida (vencida, revogada, reusada ou família com mais de 90 dias); 503 |
| `POST /auth/mobile/logout` | `{refresh_token}` | 204 sempre (inclusive token desconhecido) |
| `GET /auth/mobile/me` | `Authorization: Bearer <access>` | 200 `{id, name, email, admin, super_admin}`; 401 token inválido; 503 |
| Demais rotas `/api/*` | `Authorization: Bearer <access>` | 401 `{"detail":"Token inválido ou expirado"}` quando o access token venceu ou a sessão foi revogada (rejeição do middleware, antes da rota). Algumas rotas legadas devolvem 401 com outro `detail` por regra de negócio (por exemplo, "Senha atual incorreta"); esses 401 não indicam token inválido |

`name` pode vir nulo. O refresh token vale 30 dias a partir de cada emissão e nunca passa de 90 dias desde o login que criou a sessão.

## Goals

- [ ] Um aluno entra com e-mail e senha e chega à área autenticada; credenciais erradas, bloqueio por tentativas, backend indisponível e falta de rede mostram mensagens distintas em português.
- [ ] A sessão sobrevive ao fechamento do app e à falta de internet, e é renovada sem ação do usuário enquanto o refresh token for válido.
- [ ] Nenhuma rota protegida fica acessível sem sessão, e nenhum token ou senha aparece em log, cache ou parâmetro de navegação.
- [ ] Sair remove todas as credenciais do aparelho e revoga a sessão no servidor quando houver conexão.
- [ ] Contas de treinador e super administrador nunca ficam com sessão no app.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Login com Google | Decisão do responsável (só senha agora); feature própria depois. |
| Cadastro de aluno e recuperação de senha pelo app | O aluno é criado pelo treinador e recebe a senha por e-mail; a recuperação de senha do aluno exige mudança no backend (feature à parte). |
| Alterar senha dentro do app | Pertence a `profile-devices`. |
| Desbloqueio por biometria, "lembrar e-mail", múltiplas contas | Fora do MVP; avaliar em `hardening`. |
| Ocultar o conteúdo do app no seletor de apps (blur do snapshot, `FLAG_SECURE`) | Privacidade de tela fica em `hardening`; aqui só a senha volta a ficar oculta ao sair do primeiro plano (AUTH-57). |
| Renovação proativa (agendada antes do vencimento) | A renovação reativa após 401 basta; evita timers e estado extra. |
| Fila offline de treino e rascunhos SQLite | Pertencem a `training-execution`; o descarte desses dados ao sair é decidido lá. |
| As demais abas (Treinos, Diário, Evolução, Perfil) | Cada uma chega com sua feature; aqui só existe a tela inicial provisória em `(tabs)` (AUTH-39, AUTH-55). |
| Restaurar o destino de um deep link depois do login | Depois do login o app sempre vai para a tela inicial. |
| Migrar a web para tokens (`web-auth-hardening`) | Repositório e feature do backend/web. |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Quem usa o app | Somente alunos; `admin` ou `super_admin` verdadeiros são recusados | D3 do plano, validada pelo responsável | y |
| Login só por senha, sem Google | Formulário de e-mail e senha | Decisão do responsável | y |
| Duração da sessão | 30 dias por refresh token, teto de 90 dias por login (regras do backend) | Decisão do responsável | y |
| Recuperação de senha na tela de login | Texto orientando a pedir ao treinador, sem link e sem variável de ambiente nova | Escolha do responsável: o backend só atende contas de treinador, então o link da web não funcionaria para o aluno | y |
| Abertura do app com sessão guardada | Entra na área autenticada sem chamada de rede; `GET /me` roda em segundo plano | Permite abrir o app sem internet; a revogação é detectada na primeira chamada com rede | n |
| Estratégia de renovação | Reativa: renova ao receber o 401 de token inválido (AUTH-53) e repete a requisição uma vez | Simples e suficiente; a rejeição do middleware acontece antes de a rota executar, então repetir uma requisição rejeitada por token não duplica efeito. Outros 401 vêm da própria rota e não são repetidos | n |
| Falha na renovação que não é 401 definitivo (rede, timeout, 5xx, 503, 404, 429, corpo sem tokens) | Mantém a sessão e rejeita a requisição com erro de conexão | Rede ruim na academia e portal cativo de Wi-Fi não podem deslogar o aluno. Se o servidor tiver rotacionado o token e a resposta se perder, a renovação seguinte será tratada como reuso (backend sem janela de tolerância) e termina em login; esse custo é aceito | n |
| Revogação ao sair | Tentativa sem espera; se falhar, a sessão local some mesmo assim | Sair nunca pode depender de conexão; o refresh token restante expira em até 30 dias | n |
| Resposta de renovação perdida (app fechado após o servidor rotacionar e antes de gravar) | O refresh token guardado deixa de valer e o aluno entra de novo | Limitação do desenho de rotação do backend; evento raro | n |
| Formato do armazenamento da sessão | Um único item no `expo-secure-store` (JSON com access token, refresh token e usuário, cerca de 1 KB) | Escrita atômica: nunca fica no disco um par de tokens misto; cabe nos limites do SecureStore | n |
| Acessibilidade no SecureStore | `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY` em toda gravação e leitura; item fora do backup do Android | Nunca vai a backup nem a outro aparelho e continua legível quando um envio em segundo plano da fila offline precisar do token | n |
| Falha ao apagar a sessão do SecureStore ao sair | Repete uma vez e, se ainda falhar, sobrescreve o item com texto vazio, que a restauração trata como sem sessão | Em aparelho compartilhado o Sair não pode deixar a sessão voltar na abertura seguinte | n |
| Formato de e-mail no formulário | `z.string().trim().email()` (Zod); um 422 do backend no login mostra a mesma mensagem de e-mail inválido | Alinha o app ao validador do backend (`EmailStr`) sem repetir a regra | n |
| Nome do erro entre as camadas | A camada de endpoints converte qualquer erro do Axios em um erro do app com `kind` (`session_expired`, `network`, `http`, `invalid_response`), `status` e `retryAfter`; nada de `config`, `headers` ou corpo sai dela | O `AxiosError` carrega o cabeçalho Authorization e o corpo (senha, refresh token); impedir que ele chegue ao cache de queries e a logs | n |
| Escopo da renovação de voo único | A renovação compartilhada vale dentro do processo do app | O app roda em um único processo JavaScript | n |
| Tela inicial depois do login | `src/app/(tabs)/index.tsx` (caminho `/`), provisória, com saudação e botão Sair | Dá destino ao login e lugar ao Sair até `profile-devices`; as outras abas chegam com suas features | n |
| Tela de conectividade do scaffold | `src/app/index.tsx` é apagado (conflitaria com `(tabs)/index.tsx`, ambos em `/`); `services/endpoints/health.ts` e seu teste permanecem | O módulo será usado pelo aviso de offline | n |
| Chaveiro do iOS sobrevive à desinstalação | Flag de primeira abertura no `AsyncStorage` apaga sessão residual | Sem isso, reinstalar o app reativaria uma sessão antiga | n |
| Tempo limite das requisições de login e renovação | 15 s (`REQUEST_TIMEOUT_MS`); a requisição de logout usa 5 s | Valor já definido no cliente; logout não deve segurar recursos | n |
| Retry-After ausente ou inválido no 429 | 60 s | Janela do limite por par do backend | n |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Entrar com e-mail e senha ⭐ MVP

**User Story**: Como aluno, quero entrar com o e-mail e a senha que recebi do meu treinador para acessar meu treino.

**Why P1**: Sem login nada do app é usável.

**Acceptance Criteria**:

1. The system SHALL exibir na tela de login (rota `(auth)/login`) o logo EvoFit, os campos "E-mail" e "Senha", o botão "Entrar" e o texto de ajuda de AUTH-44, todos em português do Brasil.  <!-- AUTH-01 -->
2. WHEN o usuário toca em "Entrar" com e-mail em formato válido e senha não vazia THEN the system SHALL chamar `POST /auth/mobile/login` com `{"email": <e-mail sem espaços nas pontas>, "password": <senha como digitada>}` e sem cabeçalho `Authorization`.  <!-- AUTH-02 -->
3. IF o e-mail está vazio ou é rejeitado por `z.string().trim().email()` THEN the system SHALL exibir "Informe um e-mail válido." abaixo do campo e SHALL NOT chamar a API; the system SHALL remover esse erro quando o usuário edita o campo.  <!-- AUTH-03 -->
4. IF a senha está vazia THEN the system SHALL exibir "Informe a senha." abaixo do campo e SHALL NOT chamar a API; the system SHALL remover esse erro quando o usuário edita o campo.  <!-- AUTH-04 -->
5. WHILE o login está em andamento, the system SHALL manter o botão "Entrar" desabilitado com indicador de carregamento e os campos somente leitura, e SHALL NOT iniciar uma segunda requisição de login por nenhuma via de envio (botão ou tecla de confirmação do teclado).  <!-- AUTH-05 -->
6. WHEN o login responde 200 com corpo válido e `admin` e `super_admin` falsos THEN the system SHALL gravar a sessão (AUTH-23), esvaziar o campo de senha, não manter a senha em nenhum store (Zustand ou TanStack Query) e navegar para a tela inicial substituindo o histórico.  <!-- AUTH-06 -->
7. IF o login responde 401 THEN the system SHALL exibir "E-mail ou senha incorretos.", manter o e-mail digitado e limpar o campo de senha.  <!-- AUTH-07 -->
8. WHEN o login responde 429 THEN the system SHALL exibir "Muitas tentativas. Tente novamente em m:ss." com contagem regressiva a partir do `Retry-After` (60 s se o cabeçalho faltar ou não for inteiro positivo), calculada a partir do instante final e não de contagem de ticks.  <!-- AUTH-08 -->
9. WHEN o login responde 503 THEN the system SHALL exibir "Login indisponível no momento. Tente novamente mais tarde.", mantendo o e-mail e a senha digitados.  <!-- AUTH-09 -->
10. IF o login não obtém resposta (falha de rede ou 15 s sem resposta) THEN the system SHALL exibir "Sem conexão com o servidor. Verifique sua internet e tente novamente.", mantendo o e-mail e a senha digitados.  <!-- AUTH-10 -->
11. IF o login responde com qualquer outro status (exceto 200, 401, 422, 429 e 503), ou responde 200 com corpo que não cumpre o formato esperado (`access_token` e `refresh_token` não vazios, `token_type` igual a `"bearer"`, `user` com `id` inteiro, `email` texto, `admin` e `super_admin` booleanos e `name` texto ou nulo) THEN the system SHALL exibir "Não foi possível entrar. Tente novamente.", mantendo o e-mail e a senha digitados, e SHALL NOT gravar sessão.  <!-- AUTH-11 -->
12. The system SHALL exibir ao usuário somente textos fixos do próprio app, nunca o campo `detail` da resposta nem a mensagem de uma exceção.  <!-- AUTH-12 -->
13. IF o login responde 422 THEN the system SHALL exibir "Informe um e-mail válido." abaixo do campo de e-mail, mantendo a senha digitada.  <!-- AUTH-48 -->
14. WHILE a contagem regressiva de AUTH-08 está ativa, the system SHALL manter o botão "Entrar" desabilitado, qualquer que seja o e-mail digitado, e SHALL NOT enviar o login por nenhuma via (botão ou tecla de confirmação do teclado).  <!-- AUTH-59 -->
15. WHEN a contagem regressiva de AUTH-08 chega a 0:00 THEN the system SHALL remover a mensagem de espera e habilitar o botão "Entrar".  <!-- AUTH-62 -->
16. IF o login responde 200 válido para um aluno e a gravação da sessão falha THEN the system SHALL tentar apagar o item da sessão, SHALL NOT entrar na área autenticada, SHALL exibir "Não foi possível entrar. Tente novamente." e SHALL enviar `POST /auth/mobile/logout` com o refresh token recebido, sem esperar a resposta.  <!-- AUTH-49 -->

**Independent Test**: Com o backend local, entrar com um aluno de teste e chegar à tela inicial; repetir com senha errada e ver a mensagem de AUTH-07; fazer 5 tentativas erradas e ver a contagem regressiva; desligar o Wi-Fi e ver a mensagem de rede.

---

### P1: Recusar contas de treinador ⭐ MVP

**User Story**: Como produto, quero que contas de treinador e super administrador não fiquem logadas no app, que é só para alunos.

**Why P1**: Decisão D3; evita expor ao treinador uma experiência que não foi desenhada para ele.

**Acceptance Criteria**:

1. WHEN o login responde 200 com `admin` ou `super_admin` verdadeiro THEN the system SHALL descartar os tokens e o usuário sem gravá-los, SHALL permanecer na tela de login mantendo o e-mail e esvaziando o campo de senha e SHALL exibir "Esta conta é de treinador. Use a versão web do EvoFit.".  <!-- AUTH-13 -->
2. WHEN o login de uma conta de treinador é recusado THEN the system SHALL enviar `POST /auth/mobile/logout` com o refresh token recebido, sem esperar a resposta para exibir a mensagem, e SHALL ignorar o resultado desse envio.  <!-- AUTH-14 -->

**Independent Test**: Entrar com um usuário administrador de teste e ver a mensagem, sem sessão gravada e com a chamada de logout registrada no mock.

---

### P1: Sessão persistente e proteção de rotas ⭐ MVP

**User Story**: Como aluno, quero abrir o app e já estar logado, mesmo sem internet, e não quero que outra pessoa chegue às telas sem eu entrar.

**Why P1**: A academia tem sinal ruim; o login a cada abertura inviabiliza o uso.

**Acceptance Criteria**:

1. WHILE o app lê a sessão guardada ao iniciar, the system SHALL manter a tela de abertura (splash) visível e SHALL NOT renderizar nenhuma rota, inclusive a de login.  <!-- AUTH-15 -->
2. WHEN a leitura encontra uma sessão guardada completa e válida (usuário no formato de AUTH-11, refresh token não vazio e access token com três segmentos não vazios separados por ponto) THEN the system SHALL carregá-la em memória como a sessão atual e abrir a tela inicial sem exigir nenhuma chamada de rede.  <!-- AUTH-16 -->
3. IF não há sessão guardada, ou o item está vazio, incompleto, mal formado ou ilegível THEN the system SHALL apagar o item da sessão (ignorando erro de remoção) e abrir a tela de login.  <!-- AUTH-17 -->
4. WHILE não há sessão, the system SHALL tornar inacessível toda rota fora do grupo `(auth)`, inclusive por deep link, redirecionando para a tela de login.  <!-- AUTH-18 -->
5. WHILE há sessão, the system SHALL redirecionar qualquer navegação à tela de login para a tela inicial.  <!-- AUTH-19 -->
6. WHEN uma sessão é restaurada do armazenamento na abertura do app THEN the system SHALL chamar `GET /auth/mobile/me` em segundo plano exatamente uma vez por abertura e, em 200 válido, SHALL atualizar nome e e-mail do usuário na memória e no armazenamento.  <!-- AUTH-20 -->
7. WHEN `GET /auth/mobile/me` responde 200 com `admin` ou `super_admin` verdadeiro THEN the system SHALL encerrar a sessão com o motivo `trainer` (AUTH-36 a AUTH-38).  <!-- AUTH-21 -->
8. IF `GET /auth/mobile/me` termina de forma diferente de 200 válido e de 401 de token inválido (sem resposta, tempo limite, qualquer outro status ou corpo inválido) THEN the system SHALL manter a sessão e SHALL NOT exibir mensagem de erro.  <!-- AUTH-22 -->
9. The system SHALL guardar o access token, o refresh token e o usuário somente no `expo-secure-store`, em um único item gravado de uma vez, com `keychainAccessible` igual a `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY` em toda gravação e leitura e fora do backup automático do Android, e em nenhum outro armazenamento (`AsyncStorage`, SQLite, persistência do TanStack Query).  <!-- AUTH-23 -->
10. The system SHALL NOT escrever a senha, o access token ou o refresh token em log do console, mensagem de erro, chave de query, dados de query ou de mutação, parâmetro de rota ou URL.  <!-- AUTH-24 -->
11. The system SHALL converter todo erro do Axios, na camada `services`, em um erro do app que carrega somente `kind`, `status` e `retryAfter`, e SHALL NOT deixar `config`, `request`, `headers` ou corpo de requisição ou resposta chegarem a hooks, telas ou ao cache de queries.  <!-- AUTH-51 -->
12. WHEN uma resposta chega e a sessão que iniciou a requisição já terminou ou foi substituída por outra THEN the system SHALL descartá-la, sem atualizar o usuário, sem gravar tokens, sem repetir a requisição e sem encerrar a sessão atual.  <!-- AUTH-50 -->
13. The system SHALL ter como tela inicial autenticada a rota `src/app/(tabs)/index.tsx` (caminho `/`) e SHALL remover `src/app/index.tsx` (tela de conectividade do scaffold).  <!-- AUTH-55 -->

**Independent Test**: Entrar, fechar o app e reabrir em modo avião, vendo a tela inicial; apagar a sessão e abrir um deep link protegido, vendo o login.

---

### P1: Renovação silenciosa da sessão ⭐ MVP

**User Story**: Como aluno, quero que o app renove minha sessão sozinho para não ser interrompido no meio do treino.

**Why P1**: O access token dura 15 minutos; sem renovação o treino quebraria no meio.

**Acceptance Criteria**:

1. The system SHALL enviar `Authorization: Bearer <access token da sessão em memória>` em toda requisição cuja URL resolvida começa com a URL base da API, exceto `login`, `refresh` e `logout` de `/auth/mobile`, e SHALL NOT acrescentar o parâmetro `google_id` a nenhuma requisição.  <!-- AUTH-25 -->
2. The system SHALL NOT enviar o cabeçalho `Authorization` a requisição cuja URL resolvida pertence a outra origem que não a da API.  <!-- AUTH-52 -->
3. The system SHALL tratar como token inválido somente um 401 cujo `detail` é exatamente "Token inválido ou expirado"; WHEN uma requisição recebe qualquer outro 401 THEN the system SHALL devolvê-lo ao chamador como erro HTTP comum, sem renovar, sem repetir e sem encerrar a sessão.  <!-- AUTH-53 -->
4. WHEN uma requisição com Bearer recebe o 401 de token inválido (AUTH-53) e a sessão em memória tem refresh token THEN the system SHALL chamar `POST /auth/mobile/refresh` com `{"refresh_token": <o da sessão em memória>}` e, em 200 com `access_token` e `refresh_token` não vazios, SHALL gravar o novo par (e o usuário, quando o corpo o traz válido) e repetir a requisição original uma única vez com o novo access token.  <!-- AUTH-26 -->
5. WHEN várias requisições recebem o 401 de token inválido enquanto uma renovação está em andamento THEN the system SHALL fazer exatamente uma chamada de renovação e repetir todas elas, cada uma uma única vez, com o novo access token.  <!-- AUTH-27 -->
6. IF a requisição repetida após uma renovação bem-sucedida recebe de novo o 401 de token inválido THEN the system SHALL encerrar a sessão com o motivo `expired`, rejeitar a requisição com erro `session_expired` e SHALL NOT renovar de novo.  <!-- AUTH-28 -->
7. IF a renovação responde 401 THEN the system SHALL encerrar a sessão com o motivo `expired` e rejeitar as requisições que aguardavam com erro `session_expired`.  <!-- AUTH-29 -->
8. IF a renovação termina de forma diferente de 200 com tokens e de 401 (sem resposta, tempo limite, qualquer outro status ou 200 sem `access_token` e `refresh_token` não vazios) THEN the system SHALL manter a sessão e os tokens, SHALL rejeitar as requisições que aguardavam com erro `network` (nunca `session_expired`) e SHALL tentar renovar de novo no próximo 401 de token inválido.  <!-- AUTH-30 -->
9. IF a gravação do novo par de tokens falha THEN the system SHALL manter o novo par como a sessão em memória pelo restante da execução, continuar a requisição e tentar apagar o item guardado, para que a próxima abertura mostre o login em vez de reutilizar o refresh token já rotacionado.  <!-- AUTH-31 -->
10. IF a sessão é encerrada enquanto uma renovação está em andamento THEN the system SHALL descartar o resultado da renovação, sem gravá-lo e sem repetir requisições, e SHALL rejeitar as requisições que aguardavam com erro `session_expired`.  <!-- AUTH-32 -->
11. IF uma renovação descartada por AUTH-32 responde 200 com `refresh_token` THEN the system SHALL enviar `POST /auth/mobile/logout` com esse refresh token, sem esperar a resposta e ignorando falhas.  <!-- AUTH-58 -->
12. IF a renovação responde 200 com `user.admin` ou `user.super_admin` verdadeiro THEN the system SHALL encerrar a sessão com o motivo `trainer`, enviar `POST /auth/mobile/logout` com o refresh token **novo** recebido, SHALL NOT gravar esse usuário nem repetir a requisição e SHALL rejeitar as requisições que aguardavam com erro `session_expired`.  <!-- AUTH-63 -->

**Independent Test**: Com mock de HTTP, devolver 401 em duas requisições simultâneas e contar uma só chamada de renovação; devolver 401 na renovação e ver a volta ao login; devolver erro de rede na renovação e ver a sessão intacta.

---

### P1: Sair da conta ⭐ MVP

**User Story**: Como aluno, quero sair da conta e ter certeza de que meus dados saíram do aparelho.

**Why P1**: Aparelhos são compartilhados e emprestados; o logout precisa limpar tudo.

**Acceptance Criteria**:

1. WHEN o usuário toca em "Sair" (na aba Perfil desde PROF-07) THEN the system SHALL exibir a confirmação "Sair da conta?" com as opções "Cancelar" e "Sair".  <!-- AUTH-33 -->
2. WHEN o usuário confirma "Sair" THEN the system SHALL encerrar a sessão com o motivo `user`.  <!-- AUTH-34 -->
3. WHEN o usuário escolhe "Cancelar", usa o botão voltar do Android ou toca fora da confirmação THEN the system SHALL fechar a confirmação e manter a sessão.  <!-- AUTH-35 -->
4. WHEN uma sessão é encerrada, por qualquer motivo, THEN the system SHALL remover o item da sessão do `expo-secure-store`, cancelar as queries em andamento, limpar o cache de queries e de mutações do TanStack Query e navegar para a tela de login substituindo o histórico.  <!-- AUTH-36 -->
5. WHEN uma sessão é encerrada THEN the system SHALL, antes de qualquer passo assíncrono, descartar a sessão em memória e invalidar a sessão atual, de modo que nenhuma requisição enviada depois leve o token antigo e nenhuma resposta tardia seja aplicada.  <!-- AUTH-61 -->
6. WHEN o encerramento é pedido para uma sessão que já foi encerrada THEN the system SHALL não fazer nada.  <!-- AUTH-60 -->
7. IF a remoção do item da sessão falha ao encerrar THEN the system SHALL tentar de novo uma vez, SHALL sobrescrever o item com texto vazio se ainda falhar (AUTH-17 trata item vazio como sem sessão) e SHALL navegar para o login de qualquer forma.  <!-- AUTH-54 -->
8. WHEN uma sessão com refresh token é encerrada com o motivo `user` ou `trainer` THEN the system SHALL enviar `POST /auth/mobile/logout` com esse refresh token (tempo limite de 5 s) sem esperar a resposta para navegar, e SHALL ignorar falhas, sem exibir erro.  <!-- AUTH-37 -->
9. WHEN o login é exibido depois de uma sessão encerrada com o motivo `expired` THEN the system SHALL exibir "Sua sessão expirou. Entre novamente.".  <!-- AUTH-38 -->
10. WHEN o login é exibido depois de uma sessão encerrada com o motivo `trainer` THEN the system SHALL exibir "Esta conta é de treinador. Use a versão web do EvoFit.".  <!-- AUTH-45 -->
11. WHEN o login é exibido depois de uma sessão encerrada com o motivo `user` THEN the system SHALL NOT exibir aviso; and WHEN o usuário toca em "Entrar" com o formulário válido THEN the system SHALL remover qualquer aviso de sessão encerrada.  <!-- AUTH-46 -->
12. The system SHALL guardar o motivo do encerramento somente em memória, de modo que o aviso não reapareça depois de o app ser fechado e reaberto.  <!-- AUTH-47 -->
13. The system SHALL exibir na tela inicial provisória, inteira, quebrando de linha se preciso (HARD-06, 2026-12-07), a saudação "Olá, <primeiro nome>!", em que primeiro nome é o primeiro trecho, separado por espaço em branco, do `name` sem espaços nas pontas (ou "Olá!" quando `name` é nulo ou vazio), e o botão "Sair".  <!-- AUTH-39 -->

**Independent Test**: Entrar, tocar em Sair, confirmar e verificar que o `SecureStore` está vazio, o cache de queries vazio e o login visível; repetir com o logout do servidor falhando.

---

### P2: Formulário confortável e acessível

**User Story**: Como aluno, quero digitar e-mail e senha sem atrito, com o teclado e o leitor de tela funcionando.

**Why P2**: Não bloqueia o fluxo, mas é a primeira tela que o aluno vê.

**Acceptance Criteria**:

1. The system SHALL configurar o campo de e-mail com teclado de e-mail, sem capitalização automática, sem autocorreção e com sugestão de e-mail salvo, e o campo de senha com texto oculto, sem autocorreção e com sugestão de senha salva.  <!-- AUTH-40 -->
2. WHEN o usuário toca no ícone de visibilidade da senha THEN the system SHALL alternar entre senha oculta e visível, com o rótulo de acessibilidade "Mostrar senha" ou "Ocultar senha" conforme o estado.  <!-- AUTH-41 -->
3. WHEN o usuário confirma pelo teclado no campo de e-mail THEN the system SHALL mover o foco para a senha; WHEN confirma no campo de senha THEN the system SHALL submeter o formulário como o botão "Entrar", respeitando AUTH-05 e AUTH-59.  <!-- AUTH-42 -->
4. WHEN o app sai do primeiro plano THEN the system SHALL voltar o campo de senha para o modo oculto.  <!-- AUTH-57 -->
5. WHILE o teclado está aberto, the system SHALL manter visíveis o campo em foco e o botão "Entrar", com o formulário rolável e deslocado pelo teclado.  <!-- AUTH-56 -->

**Independent Test**: Teste de componente que verifica as propriedades dos campos, o alternador de senha e a submissão pelo teclado.

---

### P2: Sessão residual após reinstalação

**User Story**: Como aluno, quero que reinstalar o app não reative uma sessão antiga que ficou no aparelho.

**Why P2**: O chaveiro do iOS sobrevive à desinstalação; sem isso uma sessão esquecida voltaria sozinha.

**Acceptance Criteria**:

1. WHEN o app inicia, a leitura da marca de primeira abertura no `AsyncStorage` tem sucesso e a marca não existe THEN the system SHALL apagar o item da sessão no `expo-secure-store` antes de restaurá-la e, somente depois de a remoção ter sucesso, SHALL gravar a marca; IF a leitura ou a gravação da marca falha, ou a remoção falha, THEN the system SHALL NOT apagar a sessão por causa disso e SHALL tentar de novo na abertura seguinte.  <!-- AUTH-43 -->

**Independent Test**: Teste unitário com `SecureStore` preenchido e sem a marca: a sessão é apagada e o login aparece.

---

### P2: Orientação de senha esquecida

**User Story**: Como aluno que esqueceu a senha, quero saber o que fazer.

**Why P2**: Evita o aluno ficar travado sem saber a quem recorrer.

**Acceptance Criteria**:

1. The system SHALL exibir na tela de login, abaixo do formulário, o texto "Esqueceu a senha? Crie uma nova no site do EvoFit, em 'Esqueceu a senha?'.", sem link.  <!-- AUTH-44 -->

**Independent Test**: Teste de componente que encontra o texto e verifica que não há elemento tocável associado.

---

## Edge Cases

- IF uma requisição recebe o 401 de token inválido e a sessão em memória não tem refresh token THEN the system SHALL encerrar a sessão com o motivo `expired` e rejeitar a requisição com erro `session_expired`, sem chamar a renovação.
- WHEN uma requisição recebe um 401 com outro `detail` (por exemplo, "Senha atual incorreta") THEN the system SHALL entregá-lo ao chamador e manter a sessão (AUTH-53).
- WHEN o aplicativo volta ao primeiro plano durante a contagem regressiva de AUTH-08 THEN the system SHALL recalcular o tempo restante a partir do instante final (agora no momento do 429 mais o `Retry-After`).
- WHEN a renovação responde 401 por a sessão ter passado de 90 dias desde o login THEN the system SHALL tratar como AUTH-29 (aviso "Sua sessão expirou. Entre novamente.").
- IF o app é fechado depois de o servidor rotacionar o refresh token e antes de a resposta ser gravada THEN the system SHALL tratar a renovação seguinte como AUTH-29 e pedir novo login (limitação conhecida, ver Assumptions).
- WHEN o login é enviado sem internet THEN the system SHALL exibir a mensagem de AUTH-10 sem enfileirar a tentativa.
- WHEN o `expo-secure-store` falha ao ler durante a restauração THEN the system SHALL tratar como AUTH-17 (login), sem travar na splash.
- WHEN a sessão é encerrada com uma renovação ou um `GET /me` em andamento THEN the system SHALL aplicar AUTH-32 e AUTH-50, de modo que um `GET /me` de uma conta anterior não altere a conta que entrou depois.

## Implicit-requirement dimensions (closure sweep)

| Dimension | Coverage |
| --------- | -------- |
| Input validation & bounds | AUTH-03, AUTH-04, AUTH-11 (formato da resposta); a senha acima de 72 bytes é respondida pelo backend com 401 (AUTH-07) |
| Failure / partial-failure states | AUTH-09, AUTH-10, AUTH-11, AUTH-22, AUTH-30, AUTH-31, AUTH-49, AUTH-54 |
| Idempotency / retry / duplicate handling | AUTH-05 (duplo toque), AUTH-26 a AUTH-28 (repetição única e voo único) |
| Auth boundaries & rate limits | AUTH-08, AUTH-13, AUTH-18, AUTH-19, AUTH-25, AUTH-52, AUTH-53, AUTH-59 |
| Concurrency / ordering | AUTH-27, AUTH-32, AUTH-50, AUTH-58, AUTH-60, AUTH-61 |
| Data lifecycle / expiry | AUTH-23, AUTH-36, AUTH-43, AUTH-54, edge case dos 90 dias |
| Observability | AUTH-24, AUTH-51 (sem segredo em log, cache ou erros); N/A para métricas e telemetria: o app não envia telemetria nesta feature |
| External-dependency failure | AUTH-10, AUTH-22, AUTH-30, AUTH-37 (o backend fora do ar nunca impede sair) |
| State-transition integrity | AUTH-15 a AUTH-19, AUTH-36, AUTH-38, AUTH-45 a AUTH-47, AUTH-60, AUTH-61 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| AUTH-01 | P1: Entrar | Specify | Verified |
| AUTH-02 | P1: Entrar | Specify | Verified |
| AUTH-03 | P1: Entrar | Specify | Verified |
| AUTH-04 | P1: Entrar | Specify | Verified |
| AUTH-05 | P1: Entrar | Specify | Verified |
| AUTH-06 | P1: Entrar | Specify | Verified |
| AUTH-07 | P1: Entrar | Specify | Verified |
| AUTH-08 | P1: Entrar | Specify | Verified |
| AUTH-09 | P1: Entrar | Specify | Verified |
| AUTH-10 | P1: Entrar | Specify | Verified |
| AUTH-11 | P1: Entrar | Specify | Verified |
| AUTH-12 | P1: Entrar | Specify | Verified |
| AUTH-13 | P1: Treinador | Specify | Verified |
| AUTH-14 | P1: Treinador | Specify | Verified |
| AUTH-15 | P1: Sessão | Specify | Verified |
| AUTH-16 | P1: Sessão | Specify | Verified |
| AUTH-17 | P1: Sessão | Specify | Verified |
| AUTH-18 | P1: Sessão | Specify | Verified |
| AUTH-19 | P1: Sessão | Specify | Verified |
| AUTH-20 | P1: Sessão | Specify | Verified |
| AUTH-21 | P1: Sessão | Specify | Verified |
| AUTH-22 | P1: Sessão | Specify | Verified |
| AUTH-23 | P1: Sessão | Specify | Verified |
| AUTH-24 | P1: Sessão | Specify | Verified |
| AUTH-25 | P1: Renovação | Specify | Verified |
| AUTH-26 | P1: Renovação | Specify | Verified |
| AUTH-27 | P1: Renovação | Specify | Verified |
| AUTH-28 | P1: Renovação | Specify | Verified |
| AUTH-29 | P1: Renovação | Specify | Verified |
| AUTH-30 | P1: Renovação | Specify | Verified |
| AUTH-31 | P1: Renovação | Specify | Verified |
| AUTH-32 | P1: Renovação | Specify | Verified |
| AUTH-33 | P1: Sair | Specify | Verified |
| AUTH-34 | P1: Sair | Specify | Verified |
| AUTH-35 | P1: Sair | Specify | Verified |
| AUTH-36 | P1: Sair | Specify | Verified |
| AUTH-37 | P1: Sair | Specify | Verified |
| AUTH-38 | P1: Sair | Specify | Verified |
| AUTH-39 | P1: Sair | Specify | Verified |
| AUTH-40 | P2: Formulário | Specify | Verified |
| AUTH-41 | P2: Formulário | Specify | Verified |
| AUTH-42 | P2: Formulário | Specify | Verified |
| AUTH-43 | P2: Reinstalação | Specify | Verified |
| AUTH-44 | P2: Senha esquecida | Specify | Verified |
| AUTH-45 | P1: Sair | Specify | Verified |
| AUTH-46 | P1: Sair | Specify | Verified |
| AUTH-47 | P1: Sair | Specify | Verified |
| AUTH-48 | P1: Entrar | Specify | Verified |
| AUTH-49 | P1: Entrar | Specify | Verified |
| AUTH-50 | P1: Sessão | Specify | Verified |
| AUTH-51 | P1: Sessão | Specify | Verified |
| AUTH-52 | P1: Renovação | Specify | Verified |
| AUTH-53 | P1: Renovação | Specify | Verified |
| AUTH-54 | P1: Sair | Specify | Verified |
| AUTH-55 | P1: Sessão | Specify | Verified |
| AUTH-56 | P2: Formulário | Specify | Verified |
| AUTH-57 | P2: Formulário | Specify | Verified |
| AUTH-58 | P1: Renovação | Specify | Verified |
| AUTH-59 | P1: Entrar | Specify | Verified |
| AUTH-60 | P1: Sair | Specify | Verified |
| AUTH-61 | P1: Sair | Specify | Verified |
| AUTH-62 | P1: Entrar | Specify | Verified |
| AUTH-63 | P1: Renovação | Specify | Verified |

**Coverage:** 63 total, 63 verified (`validation.md`)

---

## Success Criteria

- [ ] Com o backend local, um aluno de teste entra no Expo Go, fecha e reabre o app em modo avião e continua na tela inicial.
- [ ] Um teste automatizado com relógio e HTTP simulados cobre 401 simultâneos com uma só renovação, renovação com 401 (volta ao login) e renovação com erro de rede (sessão mantida).
- [ ] Um teste captura todas as saídas de log durante login, renovação e logout e não encontra senha nem token.
- [ ] Um usuário administrador de teste é recusado e não deixa nada no `SecureStore`.
- [ ] `npm run typecheck`, `npm run lint` e `npm test` passam.
