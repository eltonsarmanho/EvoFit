# hardening Specification

## Problem Statement

O app funciona no Expo Go, mas não está pronto para os alunos usarem no dia a dia: falta um aplicativo instalável, a acessibilidade não foi testada em aparelho, um erro inesperado não tem tela própria e os fluxos principais só são testados à mão.

## Goals

- [ ] Um aplicativo Android instalável para homologação com alunos reais
- [ ] Fluxos principais utilizáveis com leitor de tela, fonte grande e tema escuro
- [ ] Nenhuma falha inesperada deixa o aluno numa tela em branco

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Publicar nas lojas | Depois da homologação, com decisão própria |
| Serviço externo de coleta de falhas ou métricas | Envia dados do aluno a terceiros. Precisa de decisão de privacidade |
| Notificações | Não pedido |
| Funções novas | Esta feature só melhora o que existe |
| Mudanças no servidor | Tratadas no repositório privado |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Plataforma instalável | Android (APK) primeiro. O iPhone segue no Expo Go | Instalar no iPhone fora da loja exige conta paga de desenvolvedor Apple | n |
| Configuração de build | Partir do `eas.json` que o responsável já começou | Evita refazer trabalho em andamento | n |
| Conta Expo e envio do build | O responsável faz o login e autoriza cada build | O build roda num serviço externo | n |
| Testes de ponta a ponta | Maestro em Android, contra um servidor de testes, nunca o de produção | Previsto no plano. Evita sujar dados reais | n |
| Tamanho de fonte testado | 200% | WCAG 1.4.4 | n |
| Desempenho | Abrir até a Início em no máximo 3 s num Android intermediário, com sessão salva | Valor de partida, ajustável após a primeira medição | n |
| Excluir a conta | Registrar como bloqueio de publicação nas lojas, sem implementar | Apple e Google exigem em apps com conta, e o servidor ainda não oferece | n |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Instalar o app ⭐ MVP

**User Story**: As a responsável, I want um aplicativo Android instalável so that alunos testem sem o Expo Go.

**Acceptance Criteria**:

1. WHEN o build de homologação é pedido THEN the system SHALL produzir um APK com o nome "EvoFit", ícone e tela de abertura da marca.  <!-- HARD-01 -->
2. IF o endereço da API do build não usa `https` THEN the system SHALL falhar o build com uma mensagem que diz o motivo.  <!-- HARD-02 -->
3. The system SHALL NOT incluir no pacote nenhum segredo, e o repositório SHALL NOT conter o endereço de produção.  <!-- HARD-03 -->

**Independent Test**: instalar o APK num Android, entrar e abrir um treino.

### P1: Não quebrar em silêncio ⭐ MVP

**User Story**: As a aluno, I want uma saída quando algo dá errado so that eu não fique preso numa tela.

**Acceptance Criteria**:

1. IF uma tela falha de forma inesperada THEN the system SHALL exibir "Algo deu errado." com "Tentar de novo", sem apagar rascunhos nem a fila de envio.  <!-- HARD-04 -->
2. The system SHALL NOT escrever em log, fora do desenvolvimento, senha, token, carga, medida corporal ou endereço.  <!-- HARD-05 -->

**Independent Test**: forçar uma falha numa tela e voltar a usar o app.

### P1: Usar com acessibilidade ⭐ MVP

**User Story**: As a aluno, I want usar o app com leitor de tela, fonte grande e tema escuro so that eu treine com conforto.

**Acceptance Criteria**:

1. WHILE a fonte do sistema está em 200% the system SHALL manter todo texto legível e toda ação alcançável nas abas, no treino e na tela do relógio.  <!-- HARD-06 -->
2. WHILE o leitor de tela está ativo the system SHALL anunciar o nome, o papel e o estado de cada ação, e o resultado de salvar, remover, sincronizar e enviar.  <!-- HARD-07 -->
3. The system SHALL manter contraste mínimo de 4,5:1 em texto e de 3:1 em ícones e barras de gráfico, nos temas claro e escuro.  <!-- HARD-08 -->
4. The system SHALL dar a toda ação um alvo de toque de pelo menos 44 pt no iOS e 48 dp no Android, exceto as células do calendário e as colunas dos gráficos em telas estreitas, com pelo menos 24 pt, e as colunas do gráfico semanal podem ser mais estreitas porque as setas de semana, de tamanho normal, fazem o mesmo (WCAG 2.5.8, controle equivalente, aceito pelo responsável em 2026-12-07).  <!-- HARD-09 -->

**Independent Test**: roteiro com VoiceOver e TalkBack, do login a um treino registrado.

### P2: Funcionar sem internet e abrir rápido

**User Story**: As a aluno, I want que o app responda na academia sem sinal so that eu não perca o treino.

**Acceptance Criteria**:

1. WHILE o aparelho está sem internet the system SHALL abrir cada aba com a cópia guardada ou com uma mensagem clara, sem indicador de carregamento infinito.  <!-- HARD-10 -->
2. WHEN a conexão volta THEN the system SHALL enviar os registros pendentes sem exigir ação do aluno.  <!-- HARD-11 -->
3. WHEN o app abre com sessão salva num Android intermediário THEN the system SHALL mostrar a Início em até 3 s.  <!-- HARD-12 -->

**Independent Test**: modo avião durante um treino, depois reconectar.

### P2: Fluxos principais testados sozinhos

**User Story**: As a responsável, I want testes de ponta a ponta so that uma mudança não quebre o essencial.

**Acceptance Criteria**:

1. WHEN o roteiro de ponta a ponta roda THEN the system SHALL cobrir entrar, registrar uma carga, ver o dia no Diário, abrir a Evolução e sair, e falhar se um desses passos falhar.  <!-- HARD-13 -->
2. The system SHALL descrever no `README.md` como instalar, rodar, testar e gerar o build.  <!-- HARD-14 -->

**Independent Test**: rodar o roteiro duas vezes seguidas com o mesmo resultado.

---

## Edge Cases

- IF a falha acontece durante o registro de um treino THEN the system SHALL preservar as cargas já digitadas.
- IF o build não recebe o endereço da API THEN the system SHALL falhar com o nome da variável que falta.
- WHILE o app está em um aparelho pequeno com fonte grande the system SHALL rolar o conteúdo em vez de cortá-lo.

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | HARD-02 |
| Failure / partial-failure states | HARD-04, HARD-10 |
| Idempotency / retry | HARD-11 usa a fila que já existe |
| Auth boundaries | N/A because: nenhuma permissão muda |
| Concurrency / ordering | N/A because: a ordem da fila já está definida |
| Data lifecycle | HARD-04, HARD-05 |
| Observability | HARD-05. Coleta externa fora do escopo |
| External-dependency failure | HARD-10 |
| State-transition integrity | HARD-11 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| HARD-01 | P1: Instalar | - | Verified (APK testado pelo responsável no Android) |
| HARD-02 | P1: Instalar | - | Implemented |
| HARD-03 | P1: Instalar | - | Implemented |
| HARD-04 | P1: Falhas | - | Implemented |
| HARD-05 | P1: Falhas | - | Implemented |
| HARD-06 | P1: Acessibilidade | - | Implemented |
| HARD-07 | P1: Acessibilidade | - | Implemented |
| HARD-08 | P1: Acessibilidade | - | Implemented |
| HARD-09 | P1: Acessibilidade | - | Implemented |
| HARD-10 | P2: Sem internet | - | Implemented |
| HARD-11 | P2: Sem internet | - | Implemented |
| HARD-12 | P2: Sem internet | - | Pending (medição em aparelho, do responsável) |
| HARD-13 | P2: Ponta a ponta | - | Implemented (roteiro ainda não rodado em aparelho) |
| HARD-14 | P2: Ponta a ponta | - | Implemented |
**Coverage:** 14 total, 13 mapped to tasks (HARD-12 é medição em aparelho), HARD-01 feito pelo responsável

---

## Success Criteria

- [ ] Um aluno instala o APK e registra um treino sem ajuda
- [ ] O roteiro de acessibilidade passa nos dois temas
