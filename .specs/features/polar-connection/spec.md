# polar-connection Specification

**Status: aprovada em 2026-12-07.** Muda o app e o servidor (repositório privado).

## Problem Statement

Para conectar o relógio Polar o aluno precisa abrir o site. Ele deve conectar e desconectar dentro do app, como já faz com o Garmin.

## Goals

- [ ] O aluno conecta o Polar sem sair do app
- [ ] O app nunca vê a senha nem os segredos da Polar

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| [Polar BLE SDK](https://github.com/polarofficial/polar-ble-sdk) | Conecta por Bluetooth para ler sinais ao vivo. Não entrega os treinos da conta, não roda no Expo Go e o Android exige a versão 13 ou mais nova |
| Frequência cardíaca ao vivo durante o treino | Função nova. É o caso em que o SDK serviria |
| Sono, atividade diária e outros dados da Polar | O EvoFit usa hoje os treinos |
| Aviso automático da Polar ao servidor (webhook) | A sincronização por pedido resolve |
| Mudar a conexão pelo site | Continua funcionando como está |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Integração | API oficial [Polar AccessLink](https://www.polar.com/accesslink-api/) (OAuth 2.0) | É a que o servidor já usa e a que entrega os treinos da conta | y |
| Onde o aluno entra na Polar | Janela de autenticação do sistema (`expo-web-browser`), nunca uma página embutida no app | [RFC 8252](https://www.rfc-editor.org/rfc/rfc8252) para aplicativos nativos. Já está instalado e funciona no Expo Go | y |
| Para onde a Polar devolve o aluno | Um endereço `https` do servidor, que só repassa o código ao app. O app conclui com o próprio login | Mudou na implementação, por segurança: concluir sem o login permitiria ligar a conta Polar de uma pessoa ao cadastro de quem enviou o endereço. O segredo e o token continuam só no servidor | n |
| Volta no Android | A página do servidor mostra "Voltar ao EvoFit" e o aluno toca nele | Visto no aparelho em 2026-12-07: o Chrome não abre o app por redirecionamento automático. No iPhone a volta é sozinha | y |
| Volta no Expo Go | O endereço é montado com o computador de onde o app foi carregado | Visto no aparelho em 2026-12-07: o Expo Go se identifica como app instalado e pedia `evofit://polar`, que ele não abre | y |
| Cadastro na Polar | O responsável adiciona o novo endereço em `admin.polaraccesslink.com` | Só o dono do cliente pode | y |
| Cookies | iOS usa sessão efêmera, que não guarda cookies. No Android o login fica no navegador do aparelho, fora do app | O app continua sem guardar cookies. O login da Polar precisa deles no navegador | y |
| Texto "pelo site" do Perfil | Sai, junto com `EXPO_PUBLIC_WEB_URL`. Substitui PROF-15 | Deixa de fazer sentido | y |
| Teste na rede local | Pode exigir o servidor publicado | A documentação não diz se a Polar aceita endereço sem `https` | y |
| Sincronização automática | Igual ao Garmin, no máximo uma vez por hora | Mesma expectativa para os dois relógios | y |

**Open questions:** none - all resolved or logged above. A linha com "n" muda o que foi aprovado e precisa do seu aceite.

---

## User Stories

### P1: Conectar o Polar no app ⭐ MVP

**User Story**: As a aluno, I want conectar meu Polar no app so that eu não precise do site.

**Acceptance Criteria**:

1. WHILE o Polar não está conectado the system SHALL oferecer "Conectar Polar" na tela "Relógio Polar" com o texto "Você vai entrar na sua conta Polar. O EvoFit não vê sua senha.".  <!-- POL-01 -->
2. WHEN o aluno toca em "Conectar Polar" THEN the system SHALL pedir ao servidor o endereço de autorização e abri-lo na janela de autenticação do sistema.  <!-- POL-02 -->
3. WHEN a janela volta ao app com sucesso THEN the system SHALL ler o estado no servidor e só então exibir "Conectado".  <!-- POL-03 -->
4. IF o aluno fecha a janela ou nega o acesso THEN the system SHALL manter "Não conectado" e exibir "Conexão cancelada.".  <!-- POL-04 -->
5. IF faltam consentimentos obrigatórios na conta Polar THEN the system SHALL exibir "Aceite os consentimentos no Polar Flow e tente de novo.".  <!-- POL-05 -->
6. IF a conexão falha por outro motivo THEN the system SHALL exibir "Não foi possível conectar o Polar. Tente de novo.".  <!-- POL-06 -->
7. WHILE o app está sem internet the system SHALL desabilitar "Conectar Polar" e exibir "Precisa de internet.".  <!-- POL-07 -->
8. The system SHALL NOT receber no app a senha da Polar, o segredo do cliente ou o token, e SHALL manter o código de autorização só em memória, para enviá-lo uma vez ao servidor.  <!-- POL-08 -->
9. WHILE o Polar está conectado the system SHALL exibir "A Polar entrega só os treinos enviados ao Polar Flow depois da conexão.".  <!-- POL-09 -->

**Independent Test**: conectar, treinar, enviar ao Polar Flow, sincronizar e ver o treino no EvoFit.

### P1: Servidor conclui a autorização ⭐ MVP

**User Story**: As a responsável, I want que o servidor conclua a autorização so that os segredos não saiam dele.

**Acceptance Criteria**:

1. WHEN o app pede a autorização THEN the system SHALL gerar um `state` ligado ao aluno, de uso único e com validade de 10 minutos.  <!-- POL-10 -->
2. IF o retorno traz `state` inválido, vencido ou já usado THEN the system SHALL recusar sem trocar o código.  <!-- POL-11 -->
3. WHEN a Polar devolve o aluno ao servidor THEN the system SHALL repassar o código somente ao app que pediu, sem trocá-lo.  <!-- POL-12 -->
4. The system SHALL aceitar como endereço de volta somente `evofit://polar` e, apenas enquanto o responsável o configurar para teste, o endereço exato do Expo Go.  <!-- POL-13 -->
5. WHEN o app conclui com o próprio login e um `state` válido THEN the system SHALL trocar o código, registrar o aluno na Polar e responder somente o resultado.  <!-- POL-17 -->

**Independent Test**: repetir o mesmo retorno e ver a segunda vez recusada.

### P1: Desconectar o Polar ⭐ MVP

**User Story**: As a aluno, I want desconectar meu Polar so that o EvoFit pare de receber meus treinos.

**Acceptance Criteria**:

1. WHEN o aluno toca em "Desconectar relógio" THEN the system SHALL confirmar com "Novos treinos do Polar deixam de chegar. Os já recebidos continuam no EvoFit.".  <!-- POL-14 -->
2. WHEN o aluno confirma THEN the system SHALL cancelar o registro na Polar, apagar o token e exibir "Não conectado" só depois da resposta do servidor.  <!-- POL-15 -->

**Independent Test**: desconectar e conferir na conta Polar que o EvoFit não aparece mais.

### P2: Sincronizar ao abrir o app

**User Story**: As a aluno, I want que os treinos cheguem sozinhos so that eu não precise lembrar.

**Acceptance Criteria**:

1. WHERE o servidor informa a última sincronização do Polar, WHEN o app abre ou volta com o Polar conectado THEN the system SHALL sincronizar no máximo uma vez por hora.  <!-- POL-16 -->

**Independent Test**: abrir o app duas vezes em seguida e ver uma só sincronização.

---

### P1: Tela "Relógio Polar" ⭐ MVP

**User Story**: As a aluno, I want que o Polar funcione na tela como o Garmin so that eu não precise aprender dois jeitos.

**Acceptance Criteria**:

1. WHEN o aluno abre o Perfil THEN the system SHALL exibir em "Meus relógios" a entrada "Relógio Polar" com seta e uma linha: o convite, a última sincronização ou o progresso e a falha da sincronização.  <!-- POL-18 -->
2. WHEN o aluno toca na entrada THEN the system SHALL abrir a tela "Relógio Polar", com a barra e o voltar das outras telas abertas por cima das abas.  <!-- POL-19 -->
3. WHILE o Polar está conectado the system SHALL exibir na tela a última sincronização, "Sincronizar agora" e "Desconectar relógio".  <!-- POL-20 -->

**Independent Test**: tocar em "Relógio Polar" no Perfil, conectar, sincronizar, desconectar e voltar.

---

## Edge Cases

- WHILE a janela de autenticação está aberta the system SHALL ignorar novos toques em "Conectar Polar".
- IF o app é encerrado com a janela aberta THEN the system SHALL mostrar na próxima abertura o estado informado pelo servidor.
- IF outro aluno entra antes da resposta THEN the system SHALL descartar o resultado.

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | POL-11, POL-13 |
| Failure / partial-failure states | POL-04 a POL-06 |
| Idempotency / retry | POL-11, o código da Polar vale uma única vez |
| Auth boundaries | POL-10, POL-08 |
| Concurrency / ordering | Primeiro caso de borda |
| Data lifecycle | POL-10 (validade), POL-15 |
| Observability | N/A because: o app não tem coleta de métricas |
| External-dependency failure | POL-06 |
| State-transition integrity | POL-03, POL-15 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| POL-01 | P1: Conectar | - | Verified |
| POL-02 | P1: Conectar | - | Verified |
| POL-03 | P1: Conectar | - | Verified |
| POL-04 | P1: Conectar | - | Verified |
| POL-05 | P1: Conectar | - | Verified |
| POL-06 | P1: Conectar | - | Verified |
| POL-07 | P1: Conectar | - | Verified |
| POL-08 | P1: Conectar | - | Verified |
| POL-09 | P1: Conectar | - | Verified |
| POL-10 | P1: Servidor | - | Verified |
| POL-11 | P1: Servidor | - | Verified |
| POL-12 | P1: Servidor | - | Verified |
| POL-13 | P1: Servidor | - | Verified |
| POL-14 | P1: Desconectar | - | Verified |
| POL-15 | P1: Desconectar | - | Verified |
| POL-16 | P2: Sincronizar | - | Verified |
| POL-17 | P1: Servidor | - | Verified |
| POL-18 | P1: Tela | - | Implemented |
| POL-19 | P1: Tela | - | Implemented |
| POL-20 | P1: Tela | - | Implemented |

**Coverage:** 20 total, 17 verified, 3 implemented (POL-18 a POL-20, pedidas depois do teste em aparelho)

---

## Success Criteria

- [ ] Um aluno conecta o Polar pelo app e vê um treino novo no EvoFit
