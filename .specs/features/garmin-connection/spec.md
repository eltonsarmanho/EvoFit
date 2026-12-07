# garmin-connection Specification

## Problem Statement

Hoje o aluno só conecta o relógio Garmin pelo site, e as atividades só chegam quando ele pede a sincronização lá. No app, os gráficos de Evolução ficam vazios ou atrasados. O aluno precisa conectar o relógio pelo app e ver as atividades chegarem ao abrir o app.

## Goals

- [ ] O aluno conecta, vê o estado e desconecta o relógio Garmin sem sair do app.
- [ ] Ao abrir o app com internet, as atividades recentes são sincronizadas sem travar a tela.
- [ ] A senha da Garmin não fica guardada no celular, e nenhum segredo da Garmin vai no pacote do app.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| API oficial da Garmin (OAuth2 do artigo de referência) | Exige pedido de acesso ao programa da Garmin, segredo no servidor e recebimento por push. Fica como evolução |
| Sincronização com o app fechado (tarefa em segundo plano no celular) | No iOS o sistema decide quando rodar e não há garantia. A garantia real viria do servidor |
| Agendamento de sincronização no servidor | Evolução do backend, depois de medir o limite de chamadas da Garmin |
| Polar | Continua pela web |
| Aba Perfil | É a feature `profile-devices` |
| Usar as credenciais da Garmin do `.env` no app | As quatro variáveis ficam no `.env` local (ignorado pelo git) por decisão do responsável, mas o app não as lê: só variáveis `EXPO_PUBLIC_*` chegam ao app, e elas vão dentro do pacote instalado |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Como conectar | E-mail, senha e código de verificação, enviados às rotas que a web já usa (`/devices/garmin/auth`, `/credentials`, `/devices/sync`) | Funciona hoje na web. Substitui a decisão de conectar pela web | y |
| Onde fica | Tela empilhada "Relógio Garmin", aberta por um cartão na Início e pelo estado vazio de Treino na Evolução | A aba Perfil ainda não existe | y |
| Intervalo da sincronização automática | No máximo uma por hora, ao abrir o app ou voltar a ele | A Garmin limita chamadas, e todos os alunos saem pelo mesmo servidor | y |
| Dependência do backend | A sincronização automática só liga quando o estado da conexão traz `last_successful_sync`. O backend precisa antes: repetir a sincronização sem duplicar nem perder atividades, não travar os outros pedidos e informar a última sincronização que deu certo | Sincronizar sozinho com o backend atual pode alterar dados do aluno. Detalhes ficam no repositório privado | y |
| Sem o campo novo | Conectar, desconectar e "Sincronizar agora" funcionam como na web | Mesmo padrão do AD-005 | y |
| Contas com verificação em duas etapas | O app pede o código e reenvia | É o contrato atual do servidor. Esse caminho é coberto por testes automáticos | y |
| Termos da Garmin | O acesso por e-mail e senha não é oficial e pode parar de funcionar quando a Garmin mudar o login | Já aconteceu com a biblioteca antiga em 2026. É o mesmo risco da web hoje | y |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Conectar e desconectar o relógio ⭐ MVP

**User Story**: Como aluno, quero conectar meu relógio Garmin pelo app para não depender do site.

**Why P1**: Sem conexão não há o que sincronizar.

**Acceptance Criteria**:

1. WHEN a tela "Relógio Garmin" abre THEN the system SHALL exibir um estado entre "Não conectado", "Conectado" (com "Última sincronização há …" quando houver) e "Conexão expirada. Entre de novo.".  <!-- GARM-01 -->
2. WHILE o estado é "Não conectado" ou "Conexão expirada" the system SHALL exibir os campos "E-mail da Garmin" e "Senha da Garmin" (oculta, sem correção automática) e o texto "Sua senha é usada só para conectar. Ela não fica guardada no celular nem no servidor.".  <!-- GARM-02 -->
3. WHEN o aluno toca em "Conectar" com os dois campos preenchidos THEN the system SHALL enviar um único `POST /devices/garmin/auth`, com o botão em `loading` e tempo limite de 60 segundos.  <!-- GARM-03 -->
4. IF o servidor responde `requires_mfa` THEN the system SHALL exibir o campo "Código de verificação" e reenviar e-mail, senha e código ao tocar em "Confirmar".  <!-- GARM-04 -->
5. WHEN o servidor confirma a conexão THEN the system SHALL exibir "Relógio conectado." e iniciar uma sincronização.  <!-- GARM-05 -->
6. IF a conexão falha THEN the system SHALL manter o formulário e exibir "Não foi possível conectar. Confira o e-mail e a senha da Garmin." (400), "A Garmin pediu para esperar. Tente de novo em alguns minutos." (429) ou "Não foi possível conectar agora. Tente de novo." (demais), sem mostrar o texto técnico do servidor.  <!-- GARM-06 -->
7. The system SHALL NOT guardar a senha, o código ou o e-mail da Garmin em armazenamento, cache de consultas, logs ou parâmetros de rota, e SHALL apagar senha e código da memória da tela no sucesso e ao sair dela.  <!-- GARM-07 -->
8. WHEN o aluno toca em "Desconectar relógio" THEN the system SHALL pedir confirmação com "Desconectar o relógio?" e "As atividades já sincronizadas continuam no histórico. Para voltar a sincronizar, entre de novo.", e só depois enviar `DELETE /devices/garmin/credentials`.  <!-- GARM-08 -->
9. WHILE não há conexão com a internet the system SHALL desabilitar "Conectar", "Desconectar relógio" e "Sincronizar agora" e exibir "Precisa de internet.".  <!-- GARM-09 -->
10. IF o endereço da API não usa `https` e o app não é uma versão de desenvolvimento THEN the system SHALL NOT exibir o formulário de senha.  <!-- GARM-10 -->

**Independent Test**: Conectar uma conta real, ver "Relógio conectado.", fechar e abrir a tela, desconectar.

---

### P1: Sincronizar ao abrir o app ⭐ MVP

**User Story**: Como aluno, quero que minhas atividades apareçam quando abro o app.

**Why P1**: É o pedido principal da demanda.

**Acceptance Criteria**:

1. WHEN o app abre ou volta ao primeiro plano com sessão ativa, internet, relógio conectado, `last_successful_sync` presente no estado e mais de 1 hora desde a última sincronização e a última tentativa THEN the system SHALL enviar um `POST /devices/sync` sem bloquear a navegação.  <!-- GARM-11 -->
2. WHILE uma sincronização está em andamento the system SHALL NOT iniciar outra, e SHALL exibir "Sincronizando seu relógio…" no cartão da Início e na tela do relógio.  <!-- GARM-12 -->
3. WHEN o aluno toca em "Sincronizar agora" THEN the system SHALL sincronizar sem respeitar o intervalo e exibir "{n} atividades novas." ("1 atividade nova." quando for uma) ou "Nenhuma atividade nova.".  <!-- GARM-13 -->
4. IF a resposta traz `success: false` ou a chamada falha THEN the system SHALL exibir "Não foi possível sincronizar o relógio." no cartão e na tela, sem alerta que interrompa o aluno.  <!-- GARM-14 -->
5. WHEN uma sincronização traz atividades novas THEN the system SHALL descartar as cópias guardadas dos gráficos de Treino e recarregá-los.  <!-- GARM-15 -->
6. IF outro aluno entra no aparelho antes da resposta THEN the system SHALL ignorar o resultado da sincronização anterior.  <!-- GARM-16 -->
7. WHILE não há internet the system SHALL NOT tentar sincronizar nem exibir erro de sincronização.  <!-- GARM-17 -->

**Independent Test**: Com relógio conectado, abrir o app e ver as atividades novas nos gráficos. Abrir de novo em seguida e confirmar que não há nova chamada.

---

## Edge Cases

- IF o aluno não tem perfil de aluno THEN the system SHALL exibir "Seu perfil de aluno ainda não foi criado. Fale com seu treinador.".
- IF o estado da conexão não carrega THEN the system SHALL exibir "Não foi possível verificar o relógio." com "Tentar de novo", e não sincronizar.
- IF o servidor volta a pedir o código depois de um envio com código THEN the system SHALL exibir "Código não aceito. Confira o código e tente de novo.".
- WHILE uma sincronização está em andamento the system SHALL desabilitar "Desconectar relógio".
- IF a sincronização responde `success: false` ou 404 THEN the system SHALL reler o estado da conexão e mostrar a falha só quando o relógio continua conectado.
- IF o servidor recusa (400) um envio com código THEN the system SHALL exibir "Não foi possível conectar. Confira o código, o e-mail e a senha da Garmin.".
- IF o envio da conexão falha THEN the system SHALL reler o estado, porque o servidor pode ter conectado sem a resposta chegar.
- WHEN o servidor pede o código THEN the system SHALL explicar "A Garmin enviou um código de verificação. Digite o código para concluir.".
- IF o token de acesso do app venceu THEN o envio da conexão é repetido uma vez depois da renovação, e a Garmin recebe um único login.
- IF o aluno sai da tela durante a conexão THEN the system SHALL concluir a chamada sem reabrir a tela nem guardar o resultado secreto.

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolution |
| --------- | ---------- |
| Input validation & bounds | GARM-03 (campos preenchidos), GARM-04 |
| Failure / partial-failure states | GARM-06, GARM-14, edge cases |
| Idempotency / retry / duplicate handling | GARM-03, GARM-12, dependência do backend |
| Auth boundaries & rate limits | Identidade pelo token da API. GARM-11 (intervalo), GARM-06 (429) |
| Concurrency / ordering | GARM-12, GARM-16 |
| Data lifecycle / expiry | GARM-07, GARM-08, GARM-15 |
| Observability | N/A because o app não tem telemetria, e GARM-07 proíbe logs com segredos |
| External-dependency failure | GARM-06, GARM-14 |
| State-transition integrity | GARM-01, GARM-05, GARM-08 |

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| GARM-01 | P1: Conectar e desconectar | T8 | Implementing |
| GARM-02 | P1: Conectar e desconectar | T5 | Implementing |
| GARM-03 | P1: Conectar e desconectar | T5 | Implementing |
| GARM-04 | P1: Conectar e desconectar | T5 | Implementing |
| GARM-05 | P1: Conectar e desconectar | T6 | Implementing |
| GARM-06 | P1: Conectar e desconectar | T5 | Implementing |
| GARM-07 | P1: Conectar e desconectar | T5 | Implementing |
| GARM-08 | P1: Conectar e desconectar | T6 | Implementing |
| GARM-09 | P1: Conectar e desconectar | T6 | Implementing |
| GARM-10 | P1: Conectar e desconectar | T6 | Implementing |
| GARM-11 | P1: Sincronizar ao abrir | T4 | Implementing |
| GARM-12 | P1: Sincronizar ao abrir | T7 | Implementing |
| GARM-13 | P1: Sincronizar ao abrir | T6 | Implementing |
| GARM-14 | P1: Sincronizar ao abrir | T7 | Implementing |
| GARM-15 | P1: Sincronizar ao abrir | T3 | Implementing |
| GARM-16 | P1: Sincronizar ao abrir | T3 | Implementing |
| GARM-17 | P1: Sincronizar ao abrir | T4 | Implementing |

**Coverage:** 17 total, 17 mapped to tasks, 0 unmapped

## Success Criteria

- [ ] Um aluno conecta o relógio em menos de 1 minuto, com ou sem código de verificação.
- [ ] Abrir o app várias vezes seguidas gera no máximo uma sincronização por hora.
- [ ] Nenhuma atividade é duplicada ou somada duas vezes depois de sincronizações repetidas.
