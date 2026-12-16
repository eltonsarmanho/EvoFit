# watch-home Specification

**Status: aprovada em 2026-12-16** (protótipo aprovado e regra de um relógio por vez decidida pelo responsável). Muda só o app. O Início mostra o relógio conectado, ou o convite para conectar, e uma tela nova leva à escolha entre Garmin e Polar. Só um relógio fica conectado: ao conectar outro, o atual é desconectado. O Perfil perde a seção de relógios. Substitui PROF-07 e a parte de relógios do Perfil em `profile-devices`, e o cartão fixo do Garmin de `garmin-connection` (GARM-12).

## Problem Statement

O Início mostra sempre "Relógio Garmin", mesmo para quem usa o Polar ou nenhum. Os dois relógios ficam no Perfil. Com os dois conectados o servidor grava as atividades de cada um e não junta a mesma sessão vista pelos dois, então calorias, pontos de esforço e a razão entre 7 dias e 4 semanas podem contar o treino em dobro.

## Goals

- [ ] O Início mostra o relógio conectado, ou "Conecte seu relógio" quando não há nenhum
- [ ] Uma tela "Relógios" leva ao Garmin ou ao Polar
- [ ] Só um relógio conectado por vez, o último conectado vale para os cálculos
- [ ] O Perfil sem relógios

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Impedir os dois relógios no servidor | Mudança no servidor exige autorização. A web ainda permite conectar os dois. O app mostra os dois se isso acontecer (WATCH-05) |
| Juntar atividades repetidas de origens diferentes | Feature futura no servidor, com ensaio em cópia |
| Apagar as atividades do relógio desconectado | Continuam no histórico, como em GARM-09 e POL-09 |
| Mudar a conexão, a sincronização e a desconexão de cada relógio | Seguem como em `garmin-connection` e `polar-connection` |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Quando um relógio "está conectado" | Garmin com credenciais (também com a conexão expirada) e Polar autorizado | O aluno ainda tem aquele relógio e precisa entrar de novo | y |
| Ordem da troca | Conecta o novo e só depois desconecta o antigo | Se o novo falhar, o aluno não fica sem nenhum | y |
| Falha ao desconectar o antigo | O novo continua conectado, a tela avisa e o Início mostra os dois (WATCH-05) | Nunca esconder um relógio que o servidor ainda sincroniza | y |
| Estado ainda desconhecido | Cartão neutro "Relógios", sem o convite | O convite só aparece quando os dois estados foram lidos e nenhum está conectado | y |
| Aviso antes de trocar | Texto fixo acima do botão de conectar, sem janela de confirmação | Desconectar não apaga dados e o texto nomeia o efeito antes do toque ([Apple HIG, Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts)) | y |
| Rota da tela de escolha | `/relogios`, na pilha, com barra nativa | Todas as telas empurradas usam `StackHeader` (NAV) | y |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Início com o relógio do aluno ⭐ MVP

**User Story**: As a aluno, I want ver no Início o relógio que conectei so that eu não veja um relógio que não uso.

**Acceptance Criteria**:

1. WHEN o aluno tem o Garmin conectado (ou com a conexão expirada) e o Polar não THEN the system SHALL mostrar no Início só o cartão do Garmin, e WHEN tem só o Polar THEN só o cartão do Polar. Os cartões mantêm título, linha de estado e progresso da sincronização de hoje.  <!-- WATCH-01 -->
2. WHEN os dois estados foram lidos e nenhum relógio está conectado THEN the system SHALL mostrar o cartão tracejado "Conecte seu relógio" com a linha "Garmin ou Polar. Seus treinos aparecem aqui.", que abre `/relogios`, e SHALL NOT mostrar cartão de Garmin nem de Polar.  <!-- WATCH-02 -->
3. WHILE algum estado ainda é lido ou não pôde ser lido e nenhum relógio conhecido está conectado THEN the system SHALL mostrar o cartão neutro "Relógios" com "Toque para ver a conexão.", que abre `/relogios`, e SHALL NOT mostrar o convite.  <!-- WATCH-03 -->
4. WHEN exatamente um relógio está conectado THEN the system SHALL mostrar abaixo do cartão o link "Trocar de relógio" (alvo de ao menos `minTouch`), que abre `/relogios`.  <!-- WATCH-04 -->
5. WHEN os dois relógios estão conectados (conectados pela web, ou uma desconexão que falhou) THEN the system SHALL mostrar os dois cartões e a linha "Dois relógios conectados. Use só um para o treino não ser contado duas vezes.", sem o link "Trocar de relógio".  <!-- WATCH-05 -->

**Independent Test**: com o Polar conectado e o Garmin não, abrir o Início e ver só "Relógio Polar" e o link "Trocar de relógio".

### P1: Escolher e trocar de relógio ⭐ MVP

**User Story**: As a aluno, I want escolher entre Garmin e Polar e trocar de relógio so that só o relógio que uso fique conectado.

**Acceptance Criteria**:

1. The system SHALL oferecer a rota `/relogios` com a barra nativa "Relógios" (volta para o Início sem pilha anterior), o texto "Escolha qual relógio conectar para ver seus treinos no EvoFit." e as entradas do Garmin e do Polar com o estado de cada um, cada uma abrindo a tela do relógio. WHILE algum relógio está conectado THEN the system SHALL mostrar também "Só um relógio fica conectado. Ao conectar outro, o atual é desconectado. As atividades já sincronizadas continuam no histórico."  <!-- WATCH-06 -->
2. WHILE um relógio está conectado e o outro não THEN the system SHALL mostrar o mesmo aviso de WATCH-06 acima do botão "Conectar Polar" (tela do Polar) e acima do formulário (tela do Garmin).  <!-- WATCH-07 -->
3. WHEN o servidor confirma a conexão de um relógio e o outro está conectado THEN the system SHALL desconectá-lo pela rota de desconexão dele, apagar o progresso de sincronização dele, recarregar o estado e mostrar "Relógio conectado." na tela. A desconexão SHALL acontecer só depois da confirmação da conexão nova.  <!-- WATCH-08 -->
4. IF a desconexão do outro relógio falha, ou o estado dele não pôde ser lido THEN the system SHALL manter o relógio novo conectado e mostrar "Conectado. Não foi possível desconectar o <Garmin ou Polar>. Desconecte pela tela dele." e SHALL NOT repetir a chamada sozinho.  <!-- WATCH-09 -->
5. IF a conexão do relógio novo falha ou é cancelada THEN the system SHALL NOT desconectar o outro.  <!-- WATCH-10 -->
6. WHEN o aluno desconecta o único relógio THEN the system SHALL voltar a mostrar "Conecte seu relógio" no Início depois de ler o estado.  <!-- WATCH-11 -->

**Independent Test**: com o Garmin conectado, conectar o Polar, ver "Relógio conectado." e o Garmin desconectado no Início.

### P1: Perfil sem relógios ⭐ MVP

**User Story**: As a aluno, I want que os relógios fiquem só no Início so that haja um lugar só para eles.

**Acceptance Criteria**:

1. The system SHALL remover do Perfil o título "Meus relógios" e as entradas do Garmin e do Polar, e puxar para atualizar no Perfil SHALL NOT reler o estado dos relógios. A sincronização e o "Sair" continuam como estavam.  <!-- WATCH-12 -->
2. The system SHALL fazer as telas do Garmin e do Polar voltarem ao Início quando não há tela anterior na pilha.  <!-- WATCH-13 -->

---

## Edge Cases

- WHEN o Garmin está com a conexão expirada e o aluno conecta o Polar THEN the system SHALL desconectar o Garmin (ele ainda tem credenciais).
- WHEN o aluno está sem internet THEN the system SHALL mostrar os cartões com o último estado lido, e conectar e desconectar seguem pedindo internet como hoje.
- WHEN os dois estados falham mas um dos dois já foi lido como conectado THEN the system SHALL mostrar o relógio conhecido.
- WHILE a fonte está em `largeText` ou mais THEN the system SHALL manter textos sem corte e o link com alvo de toque inteiro.

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | N/A because: não há campo novo |
| Failure / partial-failure states | WATCH-03, WATCH-09, WATCH-10 |
| Idempotency / retry | WATCH-09 não repete sozinho. A desconexão é idempotente no servidor |
| Auth boundaries | N/A because: as mesmas rotas e a mesma sessão. O resultado que chega depois de outra sessão entrar é descartado como em GARM-16 e POL |
| Concurrency / ordering | WATCH-08: desconectar só depois de confirmar a conexão nova. A troca usa a trava de conexão que já existe |
| Data lifecycle | Atividades do relógio desconectado ficam no histórico. Nada novo é guardado no aparelho |
| Observability | N/A because: o app não tem coleta de métricas |
| External-dependency failure | WATCH-09 e WATCH-10 |
| State-transition integrity | WATCH-01 a WATCH-05 e WATCH-11 derivam só do estado lido do servidor |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| WATCH-01 | P1: Início com o relógio do aluno | Execute | Implemented |
| WATCH-02 | P1: Início com o relógio do aluno | Execute | Implemented |
| WATCH-03 | P1: Início com o relógio do aluno | Execute | Implemented |
| WATCH-04 | P1: Início com o relógio do aluno | Execute | Implemented |
| WATCH-05 | P1: Início com o relógio do aluno | Execute | Implemented |
| WATCH-06 | P1: Escolher e trocar de relógio | Execute | Implemented |
| WATCH-07 | P1: Escolher e trocar de relógio | Execute | Implemented |
| WATCH-08 | P1: Escolher e trocar de relógio | Execute | Implemented |
| WATCH-09 | P1: Escolher e trocar de relógio | Execute | Implemented |
| WATCH-10 | P1: Escolher e trocar de relógio | Execute | Implemented |
| WATCH-11 | P1: Escolher e trocar de relógio | Execute | Implemented |
| WATCH-12 | P1: Perfil sem relógios | Execute | Implemented |
| WATCH-13 | P1: Perfil sem relógios | Execute | Implemented |
