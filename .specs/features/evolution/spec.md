# Aba Evolução (evolution) — Specification

> **Delta (feature `evolution-clarity`):** os textos e a leitura de EVO-02, EVO-03 e EVO-04 foram reescritos em linguagem simples (ECL-01..07), e "Editar e excluir medições" saiu de fora de escopo (ECL-08..15). Onde este spec e `.specs/features/evolution-clarity/spec.md` divergem, vale o segundo.
>
> **Delta (feature `body-figure`, pedido do dono em 2026-12-14):** o gráfico de peso de EVO-08 saiu da visão Corpo e está na tela "Peso e gordura" (BFIG-09, BFIG-10), onde EVO-11 e EVO-23 continuam valendo.

## Problem Statement

O aluno treina, mas o app ainda não mostra se está evoluindo: não há gráfico de carga de treino, de intensidade ou de composição corporal, e ele não consegue registrar uma medição de peso. Esta feature acrescenta a aba **Evolução** com duas visões, **Treino** (carga aguda × crônica com status, distribuição de intensidade e carga por zona, vindas dos dispositivos já sincronizados) e **Corpo** (histórico de composição corporal e registro de uma nova medição), usando só os endpoints existentes `/api/charts/*` e `/api/body-composition/*`. Os números vêm do servidor: o app desenha, não recalcula (PLANO D6).

## Goals

- [ ] O aluno vê, num período de 7, 30 ou 90 dias, como está a carga de treino (aguda × crônica e status), a distribuição por zona de intensidade e a carga semanal por zona.
- [ ] O aluno vê a evolução do peso e das medidas guardadas e registra uma nova medição com os campos essenciais.
- [ ] Sem dado de dispositivo ou sem medição, a tela diz isso e o que fazer, em vez de mostrar um gráfico vazio.
- [ ] Funciona offline com a cópia guardada, sempre rotulada como desatualizada (AD-004); registrar exige conexão.
- [ ] Os gráficos usam só tokens de tema, são legíveis em claro e escuro e têm alternativa acessível em texto.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Gráfico de "recuperação de FC" (`/charts/heart-rate-recovery`) | O servidor calcula `recovery = FC máx − FC média`, que não é recuperação de FC e enganaria o aluno; sai até o backend corrigir o conceito. |
| ~~Editar e excluir medições~~ | Revisto em `evolution-clarity`: o app edita e exclui, com confirmação e só com conexão. |
| Todos os campos de antropometria (dobras, diâmetros, circunferências de membros) | O registro cobre os campos essenciais; o detalhe completo é do treinador na web. |
| Progressão de cargas por exercício | Já existe no Diário (aba Progressão). |
| Relatório de IA | Feature `ai-reports`. |
| Conectar ou sincronizar dispositivos | Feature `profile-devices`; sem dado, a tela aponta para a web. |
| Backend novo ou mudança de cálculo | Usa os endpoints como estão (ACWR e zonas são do servidor). |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Biblioteca de gráficos | Nenhuma nova: componentes próprios sobre `react-native-svg` (já instalado), em `src/components/charts` (linha, barras, barras empilhadas) | Sem nova dependência nativa, testável no jest, só tokens de tema, três formas simples bastam (AD-006) | n |
| Endpoints de treino | `GET /charts/calories-over-time?days` (carga diária, aguda, crônica, ACWR e `status`; o nome é histórico, o conteúdo é TRIMP), `GET /charts/intensity-distribution?days`, `GET /charts/training-load?days&group_by=week` | O servidor é a fonte da verdade e já calcula tudo | y |
| Períodos | 7, 30 e 90 dias, padrão 30; trocar o período não apaga o que já está na tela até chegar a resposta nova | `days` aceita 1 a 365; três opções cobrem o uso e limitam as chamadas | n |
| Aba e visões | Nova aba "Evolução" com seletor "Treino | Corpo" (como o Diário), ícone `TrendingUp` | Plano de navegação (PLANO §4) | y |
| Zona de FC | Rótulo curto do servidor ("Zona 1" a "Zona 5") extraído do nome; a cor vem dos tokens `zone0..zone5`, nunca da API | Mesma regra do Diário (DIARY-08); o texto longo vai no rótulo de acessibilidade | y |
| Status da carga | `optimal`, `low`, `moderate`, `high`, `unknown` do servidor viram texto: "Zona ótima", "Subcarga", "Atenção", "Risco alto", "Sem referência"; o app não recalcula o ACWR | Sem regra de negócio duplicada; texto não é só cor | y |
| Aviso de saúde | O status é orientação de treino, não diagnóstico; o bloco traz uma linha "Orientação geral; fale com seu treinador." | Evita a leitura clínica de um índice | n |
| Composição corporal (leitura) | `GET /body-composition/history?limit=50` (medições, `weight_trend`, `latest_weight`, `weight_change`); gráfico de peso e lista das medições com peso, % de gordura e massa muscular quando existirem | Dado único e já resumido pelo servidor | y |
| Registro | `POST /body-composition` com `measurement_date`, `weight` (kg, > 0 e ≤ 500) e opcionais `body_fat_percentage` (0 a 100) e `waist_circumference` (cm, ≥ 0); a data é hoje por padrão e não pode ser futura; só com conexão; 404 do servidor ("sem perfil de aluno") vira mensagem própria | O mínimo útil; os limites espelham o servidor, que continua validando | n |
| Registro duplicado no mesmo dia | O app não impede: o servidor aceita várias medições; depois do sucesso a lista recarrega | O backend não define unicidade por dia; não inventar regra | y |
| Cópia guardada | `readThrough` com chaves `charts:<endpoint>:<days>` e `body-composition:history`, por usuário, mesmas regras do Diário (só rede e 5xx caem na cópia); o registro nunca fica numa fila offline | AD-004; registrar offline exigiria uma fila e uma regra de conflito que não existe | y |
| Número no gráfico | Valores em pt-BR (vírgula decimal), unidade no rótulo, no máximo uma casa decimal para TRIMP e peso | Consistência com o texto do app | y |
| Dado sem dispositivo | Os gráficos de treino vêm vazios (`data: []` ou `distribution: []`): estado vazio "Sem atividades de dispositivo neste período. Conecte ou sincronize seu relógio para ver seu esforço." | Texto atualizado por `garmin-connection`: o Garmin também conecta pelo app | y |

**Open questions:** none - the "n" rows are defaults the owner may change without invalidating the rest.

---

## User Stories

### P1: Ver a carga de treino ⭐ MVP

**User Story**: Como aluno, quero ver se minha carga de treino está adequada para treinar sem exagerar nem parar.

**Why P1**: É o principal sinal de evolução que o app ainda não mostra.

**Acceptance Criteria**:

1. The system SHALL adicionar a aba "Evolução" entre Diário e o fim da barra, com o seletor "Treino" e "Corpo" (padrão "Treino") e o seletor de período 7, 30 e 90 dias (padrão 30).  <!-- EVO-01 -->
2. The system SHALL ler `calories-over-time` do período e exibir, em gráfico de linhas, a carga aguda e a crônica por dia, e abaixo o status do último dia com dados ("Zona ótima", "Subcarga", "Atenção", "Risco alto" ou "Sem referência") seguido da data dele ("em dd/mm"; o servidor termina a série no último dia com atividade), com o ACWR em uma casa decimal e a linha "Orientação geral; fale com seu treinador."  <!-- EVO-02 -->
3. The system SHALL ler `intensity-distribution` do período e exibir as sessões por zona em barras horizontais ordenadas da Zona 0 à Zona 5, com a quantidade ao lado de cada barra e a cor do token `zone0..zone5`.  <!-- EVO-03 -->
4. The system SHALL ler `training-load` agrupado por semana e exibir barras empilhadas por zona com o total de TRIMP de cada semana.  <!-- EVO-04 -->
5. WHEN o período muda THEN the system SHALL pedir os três gráficos do novo período, manter os atuais até a resposta chegar e SHALL NOT misturar dados de períodos diferentes (a chave de consulta carrega o período).  <!-- EVO-05 -->
6. IF um gráfico vem sem dados THEN the system SHALL exibir "Sem atividades de dispositivo neste período. Conecte ou sincronize seu relógio para ver seu esforço." no lugar do gráfico; IF ainda carrega THEN the system SHALL exibir o indicador de carregamento; IF falhou sem cópia THEN the system SHALL exibir a mensagem de erro do bloco com "Tentar de novo", sem afetar os outros blocos.  <!-- EVO-06 -->
7. The system SHALL oferecer para cada gráfico uma alternativa em texto lida por leitor de tela (resumo com período, extremos e último valor) e SHALL NOT depender só de cor para distinguir zonas (rótulo "Zona N" em cada barra ou legenda).  <!-- EVO-07 -->

**Independent Test**: Com atividades sincronizadas, abrir Evolução > Treino, ver as linhas aguda e crônica com o status, as barras por zona e as barras semanais; trocar para 90 dias e ver os dados mudarem sem misturar; sem atividades ver o estado vazio.

---

### P1: Ver a composição corporal ⭐ MVP

**User Story**: Como aluno, quero ver meu peso e minhas medidas ao longo do tempo para saber se estou no caminho.

**Why P1**: A evolução física é o motivo de treinar.

**Acceptance Criteria**:

1. The system SHALL ler `body-composition/history` e exibir o peso mais recente, a variação desde a primeira medição ("+1,5 kg" ou "−2,0 kg", com a tendência em texto: "subindo", "descendo" ou "estável") e um gráfico de linha do peso por data.  <!-- EVO-08 -->
2. The system SHALL listar as medições da mais recente para a mais antiga com data, peso e, quando existirem, percentual de gordura e massa muscular; cada linha SHALL ter um rótulo de acessibilidade com todos os valores.  <!-- EVO-09 -->
3. IF o aluno não tem medições THEN the system SHALL exibir "Nenhuma medição registrada ainda." e o botão "Registrar medição"; IF o histórico falhou sem cópia THEN the system SHALL exibir o erro com "Tentar de novo".  <!-- EVO-10 -->
4. The system SHALL descartar medições sem peso do gráfico do peso sem escondê-las da lista, e SHALL ordenar por data (e `id` em empate) no cliente antes de desenhar, sem supor a ordem da resposta.  <!-- EVO-11 -->

**Independent Test**: Com três medições ver peso atual, variação, gráfico e as três linhas; sem medição ver o estado vazio com o botão.

---

### P2: Registrar uma medição

**User Story**: Como aluno, quero registrar meu peso (e, se tiver, gordura e cintura) direto no app.

**Why P2**: A leitura já entrega valor; o registro fecha o ciclo sem depender da web.

**Acceptance Criteria**:

1. WHEN o aluno toca em "Registrar medição" THEN the system SHALL abrir um formulário com data (hoje), peso (kg), percentual de gordura (opcional) e cintura em cm (opcional), com teclado numérico, rótulos visíveis e o botão "Salvar medição".  <!-- EVO-12 -->
2. The system SHALL validar antes de enviar: peso obrigatório, maior que 0 e até 500; gordura entre 0 e 100; cintura de 0 a 300; data não futura; vírgula ou ponto como decimal; cada erro SHALL aparecer junto do campo, em texto, e SHALL NOT enviar.  <!-- EVO-13 -->
3. WHEN o formulário é válido e há conexão THEN the system SHALL enviar `POST /body-composition` uma única vez (toque duplo ignorado, botão em `loading`), e WHEN o servidor confirma THEN the system SHALL fechar o formulário, exibir "Medição registrada." e recarregar o histórico; "Medição registrada." SHALL aparecer só depois da resposta 2xx.  <!-- EVO-14 -->
4. WHILE não há conexão THEN the system SHALL desabilitar "Salvar medição" e exibir "Registrar precisa de internet."; IF a conexão cai no envio e a chamada falha THEN the system SHALL manter o formulário preenchido e exibir "Não foi possível registrar a medição. Tente de novo.".  <!-- EVO-15 -->
5. IF o servidor responde 404 THEN the system SHALL exibir "Seu perfil de aluno ainda não foi criado. Fale com seu treinador."; IF responde 422 THEN the system SHALL exibir "Confira os valores informados." e manter o formulário; IF responde 401 THEN the system SHALL seguir a renovação de sessão existente (nada de novo).  <!-- EVO-16 -->
6. The system SHALL NOT guardar o formulário em fila nem em SQLite e SHALL NOT incluir os valores em logs, chaves de consulta ou parâmetros de rota.  <!-- EVO-17 -->

**Independent Test**: Preencher peso 72,5, salvar e ver "Medição registrada." e a nova linha na lista; sem conexão ver o botão desabilitado e o texto; digitar 0 e ver o erro do campo sem requisição.

---

### P1: Estado, offline e acessibilidade ⭐ MVP

**User Story**: Como aluno sem sinal, quero ver o que já carreguei e saber que está desatualizado.

**Why P1**: A regra do app é nunca mostrar dado velho como novo (AD-004).

**Acceptance Criteria**:

1. WHILE uma leitura vem da cópia guardada THEN the system SHALL exibir "Atualizado há {tempo}" e "Tentar de novo" no topo da visão e o `OfflineBanner` enquanto não há conexão; só rede e erros 5xx caem na cópia, um 4xx nunca.  <!-- EVO-18 -->
2. WHEN o aluno puxa a tela para atualizar THEN the system SHALL recarregar os blocos da visão ativa e encerrar o indicador ao terminar, com sucesso ou falha.  <!-- EVO-19 -->
3. WHEN o aluno troca de usuário ou encerra a sessão THEN the system SHALL NOT mostrar dados do usuário anterior (as cópias são por usuário e apagadas pelas regras de saída existentes).  <!-- EVO-20 -->
4. The system SHALL usar só tokens de tema nos gráficos (sem cor literal), alvos de toque de pelo menos 44 pt, `accessibilityRole` adequado (`header` nos títulos, `button` nas ações, `tab` no seletor) e texto em português do Brasil.  <!-- EVO-21 -->
5. The system SHALL validar toda resposta com Zod nos endpoints e SHALL tratar uma resposta inválida como erro do bloco, sem desenhar dado parcial.  <!-- EVO-22 -->
6. The system SHALL conter picos: gráficos com mais de 120 pontos SHALL ser reduzidos a no máximo 120 por amostragem uniforme mantendo o último ponto, para o desenho continuar fluido.  <!-- EVO-23 -->

**Independent Test**: Em modo avião abrir Evolução com cópia: ver o rótulo "Atualizado há …" e o banner; com rede, puxar e ver o rótulo sumir.

---

## Edge Cases

- IF a série de carga tem um único ponto THEN the system SHALL desenhar o ponto e o texto, sem linha.
- IF `acwr` é nulo no último dia THEN the system SHALL exibir "Sem referência" e omitir o número.
- IF todas as quantidades de zona são 0 THEN the system SHALL tratar como vazio.
- IF o peso de uma medição é nulo THEN the system SHALL listá-la sem ponto no gráfico (EVO-11).
- WHEN o servidor devolve 404 de "Usuário não encontrado" em `history` THEN the system SHALL mostrar o erro do bloco (não o vazio), pois não é "sem medição".
- IF o aluno digita "72,5" ou "72.5" THEN the system SHALL enviar 72.5; IF digita texto THEN the system SHALL mostrar erro de campo.
- WHEN a data de hoje muda com o formulário aberto THEN the system SHALL manter a data que o aluno vê (não troca sozinha).

## Implicit-requirement dimensions (closure sweep)

| Dimension | Coverage |
| --------- | -------- |
| Input validation & bounds | EVO-13 (limites e formato), EVO-22 (respostas), EVO-23 (muitos pontos) |
| Failure / partial-failure states | EVO-06, EVO-10, EVO-15, EVO-16; blocos independentes |
| Idempotency / retry / duplicate handling | EVO-14 (toque duplo); duplicata no dia aceita pelo servidor (assunção) |
| Auth boundaries & rate limits | N/A because o backend deriva o aluno do token; 401 segue a renovação existente (EVO-16) |
| Concurrency / ordering | EVO-05 (chave por período), EVO-11 (ordem no cliente) |
| Data lifecycle / expiry | EVO-18, EVO-20 (cópia por usuário, apagada na saída) |
| Observability | EVO-17; o app não tem telemetria |
| External-dependency failure | EVO-06, EVO-15, EVO-18 |
| State-transition integrity | EVO-14 ("Medição registrada." só após o 2xx), EVO-02 (status vem do servidor) |
| Privacy / sensitive data | EVO-17 (valores corporais fora de logs, rota e chaves); sem fila local do formulário |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| EVO-01 | P1: Carga de treino | Execute | Verified |
| EVO-02 | P1: Carga de treino | Execute | Verified |
| EVO-03 | P1: Carga de treino | Execute | Verified |
| EVO-04 | P1: Carga de treino | Execute | Verified |
| EVO-05 | P1: Carga de treino | Execute | Verified |
| EVO-06 | P1: Carga de treino | Execute | Verified |
| EVO-07 | P1: Carga de treino | Execute | Verified |
| EVO-08 | P1: Composição corporal | Execute | Verified |
| EVO-09 | P1: Composição corporal | Execute | Verified |
| EVO-10 | P1: Composição corporal | Execute | Verified |
| EVO-11 | P1: Composição corporal | Execute | Verified |
| EVO-12 | P2: Registrar medição | Execute | Verified |
| EVO-13 | P2: Registrar medição | Execute | Verified |
| EVO-14 | P2: Registrar medição | Execute | Verified |
| EVO-15 | P2: Registrar medição | Execute | Verified |
| EVO-16 | P2: Registrar medição | Execute | Verified |
| EVO-17 | P2: Registrar medição | Execute | Verified |
| EVO-18 | P1: Estado, offline e acessibilidade | Execute | Verified |
| EVO-19 | P1: Estado, offline e acessibilidade | Execute | Verified |
| EVO-20 | P1: Estado, offline e acessibilidade | Execute | Verified |
| EVO-21 | P1: Estado, offline e acessibilidade | Execute | Verified |
| EVO-22 | P1: Estado, offline e acessibilidade | Execute | Verified |
| EVO-23 | P1: Estado, offline e acessibilidade | Execute | Verified |

**Coverage:** 23 total, 23 mapped to tasks (T1-T13), 23 verified (`validation.md`).

---

## Delta: verifier gaps

Amendments after the independent verification (`validation.md`, G1-G11); fix tasks T14.. in `tasks.md`. **Status**: Done

- **EVO-22 (G4)**: the dates of the three chart responses and of the body history must start with `AAAA-MM-DD`; any other text is an `invalid_response`.
- **EVO-14 (G11)**: the success message and the end of `loading` depend only on the 2xx; the history reload happens afterwards and its outcome never changes the result of the save.
- **EVO-21 (G2)**: the 44 pt targets of the period/mode switch and of "Cancelar" are asserted by tests.
- **EVO-23 (G3)**: the 120-point cap is preventive (periods up to 90 days and `limit=50` stay below it today); it is asserted at screen level with 200 points.
- **EVO-02 (G8)**: text amended above: the status is of the last day with data and carries its date.
- **EVO-05 (G9a)**: while a period switch is under way each block shows "Últimos N dias" with the period of the content it draws, so blocks that answered at different times are never ambiguous.
- **EVO-18 (G9b)**: the label of Treino follows the content on screen: it stays while any block still shows content from the stored copy, including during a period switch, and sits at the top of the Treino view.
- **EVO-04 (G9c)**: with more than 6 weekly columns only every Nth column writes its date and total; the accessibility text of every column stays complete. To be confirmed on a device (iOS and Android) in the manual test.
- **EVO-20 (G10)**: covered by a route test of a real user switch (see T22).
