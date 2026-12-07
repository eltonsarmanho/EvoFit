# Clareza da Evolução e edição de medições (evolution-clarity) — Specification

## Problem Statement

O teste em aparelho da aba Evolução mostrou que um aluno leigo não entende os gráficos: "Risco alto" não diz risco de quê; "Zona 0..5" não diz o que é zona; "Carga aguda" e "carga crônica" são jargão; o gráfico "Carga por semana" não diz o que o eixo Y mede nem o que cada número significa (e em 90 dias os números das barras se sobrepõem e truncam). Além disso o aluno só consegue registrar medições: errou um peso e não pode corrigir nem apagar. Esta feature reescreve os textos e a leitura dos gráficos em linguagem simples, sem perder a informação, e acrescenta editar e excluir uma medição.

## Goals

- [ ] Um aluno leigo entende, só lendo a tela, o que cada gráfico mede, em que unidade, e o que fazer com o status, sem sair da tela.
- [ ] Nenhuma informação sai: o termo técnico continua acessível numa explicação opcional ("Como ler") e no rótulo de acessibilidade.
- [ ] O aluno corrige e exclui suas medições com confirmação clara e sem risco de apagar sem querer.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Mudar cálculo de ACWR, zonas ou TRIMP | São do servidor (PLANO D6); o app só explica. |
| Editar os demais campos de antropometria (dobras, diâmetros, massas) | Continuam da web; o app edita só data, peso, gordura e cintura. |
| Desfazer uma exclusão | O servidor apaga de fato; a confirmação explícita é a proteção (AD-005). |
| Comparar semanas ("+12% sobre a anterior") | A semana corrente é parcial e o percentual enganaria; fica fora. |
| Tooltip flutuante por toque nos gráficos de linha | O resumo em texto e a seleção de semana bastam; sem biblioteca de gestos. |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Unidade da carga | "pontos de esforço" (o TRIMP do servidor: duração × intensidade do coração); o termo TRIMP aparece só na explicação | Leigo entende "pontos"; o valor não muda | n |
| Nome do bloco de carga | "Esforço dos seus treinos" com subtítulo "Compara os últimos 7 dias com a sua média das últimas 4 semanas." | Descreve o que se vê, sem jargão | n |
| Legenda das linhas | "Últimos 7 dias" (carga aguda) e "Média de 4 semanas" (carga crônica) | Mesma informação em palavras comuns | n |
| Status (texto longo) | `optimal`: "Ritmo equilibrado" / "Seu esforço recente está de acordo com o que você vem treinando."; `low`: "Abaixo do seu ritmo" / "Você treinou menos que o habitual. Pode retomar aos poucos."; `moderate`: "Esforço subindo" / "Seu esforço recente passou um pouco do habitual. Evite aumentar mais por enquanto."; `high`: "Esforço muito acima do habitual" / "Aumentos bruscos de esforço podem aumentar a chance de lesão e de cansaço excessivo. Considere aliviar e fale com seu treinador."; `unknown`: "Ainda sem referência" / "São necessárias algumas semanas de treino para comparar." | Diz de quê, o que significa e o que fazer, sem diagnóstico; "podem aumentar a chance" é a formulação honesta de uma heurística | n |
| Razão ACWR | "{n}× o seu habitual" (ex.: "1,5× o seu habitual") no lugar de "ACWR 1,5"; "ACWR" só em "Como ler" | Número com sentido | n |
| Cor do status | `optimal` success, `low` e `moderate` warning, `high` danger, `unknown` muted; sempre com ícone e texto, nunca só cor | Acessibilidade | y |
| Zonas | "Zona N · {nome}": 0 Repouso, 1 Muito leve, 2 Leve, 3 Moderada, 4 Forte, 5 Máxima; o nome vai na legenda e na linha de cada barra | Mantém a zona conhecida e dá o sentido | n |
| O que é zona | Subtítulo "Quantas sessões em cada nível de esforço do coração." e "Como ler" com a definição e as faixas do servidor: a zona vem da frequência cardíaca média da sessão em relação à máxima da própria sessão: menos de 50% (0), 50-60% (1), 60-70% (2), 70-80% (3), 80-90% (4), 90% ou mais (5) | Exato: o servidor compara média e máxima da sessão, não a FC máxima do aluno | y |
| Carga por semana | Título "Esforço por semana", subtítulo "Pontos de esforço de cada semana, divididos por nível de esforço do coração."; eixo Y com 3 marcas e a unidade "pontos de esforço"; eixo X "semana de dd/mm" (início da semana); sem números sobre as barras | Remove a confusão e o truncamento | n |
| Detalhe da semana | Tocar numa barra seleciona a semana; abaixo do gráfico um cartão "Semana de dd/mm a dd/mm: {total} pontos" com uma linha por zona ("Zona 3 · Moderada: 120 pontos"); a semana mais recente vem selecionada | Valor exato sob demanda, sem poluir | n |
| Semana parcial | A primeira e a última semana do período podem ter menos dias; o cartão diz "semana em andamento" na última (que contém hoje) | Evita ler queda onde é só semana incompleta | n |
| Eixo Y do gráfico de linhas | Marcas em número inteiro (0, 50, 100) com a unidade "pontos de esforço" no topo do eixo | Hoje mostra "0,0 / 50,0 / 100,0" sem unidade | y |
| "Como ler" | Botão por bloco que expande (e recolhe) uma explicação curta no próprio cartão; começa recolhido; `accessibilityState.expanded` | Divulgação progressiva: o leigo lê se quiser, ninguém perde a precisão | y |
| Editar medição | Tocar numa medição da lista abre o formulário no próprio Corpo preenchido (data, peso, gordura, cintura); "Salvar alterações" faz `PUT /body-composition/{id}` só com os campos alterados; campo opcional esvaziado é enviado como `null`; se o peso muda, envia `bmi: null` para o servidor recalcular | O servidor aplica só os campos enviados (`exclude_unset`); um IMC guardado ficaria velho | y |
| Excluir medição | Botão "Excluir medição" (variante `destructive`) dentro da edição, com alerta "Excluir medição?" "A medição de {data} ({peso}) será apagada e não pode ser recuperada." (Cancelar, Excluir); `DELETE /body-composition/{id}`; só com conexão | Ação irreversível com confirmação que nomeia o que apaga (AD-005); a regra de propriedade é do servidor (a medição é filtrada pelo perfil do aluno) | y |
| Só com conexão | Editar e excluir exigem conexão, como registrar; nada vai a fila ou SQLite | Mesma regra de EVO-15, EVO-17 | y |
| Mensagens | "Medição atualizada.", "Medição excluída.", erros: 404 "Esta medição não existe mais. Atualize a lista.", 422 "Confira os valores informados.", demais "Não foi possível salvar as alterações. Tente de novo." / "Não foi possível excluir a medição. Tente de novo." | Consistência com EVO-14..16 | y |
| Passo entre semanas | O cartão da semana tem os botões "Semana anterior" e "Próxima semana" (44 pt), além do toque na barra | Com 14 semanas cada barra fica com cerca de 14 pt de largura, abaixo dos 44 pt da Apple HIG (Buttons) e dos 48 dp do Material 3 (acessibilidade) | n |
| Fonte do sistema nos gráficos | Os textos do eixo das barras crescem até 1,5× | Evita sobreposição com Dynamic Type (HIG, Typography); os valores exatos seguem em texto normal no cartão e nos rótulos | n |
| Contraste do status | O token do status pinta o ícone e a borda lateral; o título usa a cor de texto | Texto na cor `warning` sobre branco fica em cerca de 3,2:1, abaixo de 4,5:1 (WCAG 2.1 AA, 1.4.3); ícones pedem 3:1 (1.4.11) | n |
| Voltar do Android | Com um formulário de medição aberto, o voltar do sistema fecha o formulário em vez de sair da aba | No Android o voltar desfaz o passo mais recente (Android, "Principles of navigation"); no iOS o formulário não é tela empilhada, e "Cancelar" é a saída | n |
| Teclado e rolagem | `KeyboardAvoidingView` com `padding` (como no login), arrastar fecha o teclado, e abrir ou fechar o formulário volta ao topo | O botão de salvar não pode ficar coberto e o teclado decimal do iOS não tem tecla de fechar (HIG, Virtual keyboards); o resultado precisa ficar visível | n |
| Linha tocável | A linha da medição ganha um ícone de lápis, e os valores vão em `accessibilityValue` | O toque fica visível sem depender de cor e o leitor de tela continua ouvindo os valores (WCAG 4.1.2) | n |

**Open questions:** none - the "n" rows are defaults the owner may change without invalidating the rest.

---

## User Stories

### P1: Entender os gráficos de treino ⭐ MVP

**User Story**: Como aluno leigo, quero entender o que cada gráfico mede e o que o status quer dizer, para saber o que fazer.

**Why P1**: É o problema relatado no teste em aparelho.

**Acceptance Criteria**:

1. The system SHALL exibir o bloco de carga com o título "Esforço dos seus treinos", o subtítulo "Compara os últimos 7 dias com a sua média das últimas 4 semanas.", a legenda "Últimos 7 dias" e "Média de 4 semanas", e o eixo Y com marcas inteiras e a unidade "pontos de esforço".  <!-- ECL-01 -->
2. The system SHALL exibir o status do último dia com ícone, o título e a frase da tabela de assunções para `optimal`, `low`, `moderate`, `high` e `unknown`, a data ("em dd/mm") e a razão "{n}× o seu habitual" (omitida quando `acwr` é nulo), com a cor do token do status e a linha "Orientação geral; fale com seu treinador.", e SHALL NOT exibir as palavras "Risco alto" nem "ACWR" fora de "Como ler".  <!-- ECL-02 -->
3. The system SHALL oferecer em cada bloco de treino o botão "Como ler" que expande e recolhe a explicação do bloco (esforço e pontos; o que as duas linhas comparam; as cinco faixas do status e o que sugerem), começando recolhido, com `accessibilityState.expanded`.  <!-- ECL-03 -->
4. The system SHALL exibir as zonas como "Zona N · {nome}" (0 Repouso, 1 Muito leve, 2 Leve, 3 Moderada, 4 Forte, 5 Máxima) no bloco de intensidade e nas legendas, com o subtítulo "Quantas sessões em cada nível de esforço do coração." e a unidade "sessões" no valor de cada linha, e SHALL explicar em "Como ler" que a zona compara a frequência cardíaca média da sessão com a máxima da própria sessão, com as seis faixas do servidor.  <!-- ECL-04 -->
5. The system SHALL exibir o bloco semanal com o título "Esforço por semana", o subtítulo "Pontos de esforço de cada semana, divididos por nível de esforço do coração.", o eixo Y com 3 marcas inteiras e a unidade "pontos de esforço", o eixo X com "semana de dd/mm", e SHALL NOT escrever números sobre as barras (o texto não trunca nem se sobrepõe em 7, 30 e 90 dias).  <!-- ECL-05 -->
6. WHEN o aluno toca numa barra semanal THEN the system SHALL selecionar a semana (destaque visual além da cor e `accessibilityState.selected`) e exibir o cartão "Semana de dd/mm a dd/mm: {total} pontos" com uma linha "Zona N · {nome}: {pontos} pontos" por zona com valor, e "semana em andamento" quando a semana contém hoje; a semana mais recente vem selecionada.  <!-- ECL-06 -->
7. The system SHALL manter os rótulos de acessibilidade com o termo completo e a unidade (por exemplo "Semana de 23/11: 528 pontos de esforço") e a legenda de zonas com texto, nunca só cor.  <!-- ECL-07 -->

**Independent Test**: Com dados, ler a tela sem ajuda e responder: o que mede o gráfico de cima, em que unidade, o que "Esforço muito acima do habitual" sugere; tocar numa barra semanal e ver o detalhe por zona; em 90 dias ver barras sem números truncados.

---

### P1: Corrigir e excluir uma medição ⭐ MVP

**User Story**: Como aluno, quero corrigir ou apagar uma medição que registrei errada.

**Why P1**: Hoje um erro de digitação fica para sempre no histórico.

**Acceptance Criteria**:

1. WHEN o aluno toca numa medição da lista THEN the system SHALL abrir o formulário de edição no Corpo preenchido com data, peso, gordura e cintura da medição, com o título "Editar medição", "Salvar alterações", "Cancelar" e "Excluir medição" (variante `destructive`), e cada linha da lista SHALL ser um botão com o rótulo "Editar medição de {data}".  <!-- ECL-08 -->
2. The system SHALL validar a edição com as mesmas regras de EVO-13 e SHALL manter "Salvar alterações" desabilitado enquanto nada mudou.  <!-- ECL-09 -->
3. WHEN o aluno salva com conexão THEN the system SHALL enviar `PUT /body-composition/{id}` uma única vez só com os campos alterados (campo opcional esvaziado como `null`; se o peso muda, `bmi: null`), e WHEN o servidor confirma THEN the system SHALL fechar o formulário, exibir "Medição atualizada." e recarregar o histórico, sem esperar a recarga para confirmar.  <!-- ECL-10 -->
4. WHEN o aluno toca em "Excluir medição" THEN the system SHALL exibir o alerta "Excluir medição?" com "A medição de {data} ({peso} kg) será apagada e não pode ser recuperada." e os botões "Cancelar" (cancel) e "Excluir" (destructive), `cancelable`; WHEN cancela THEN the system SHALL NOT chamar a API.  <!-- ECL-11 -->
5. WHEN o aluno confirma a exclusão com conexão THEN the system SHALL enviar `DELETE /body-composition/{id}` uma única vez (botão em `loading`, toque duplo ignorado), e WHEN o servidor responde 2xx THEN the system SHALL fechar o formulário, exibir "Medição excluída." e recarregar o histórico (a medição some da lista e do gráfico).  <!-- ECL-12 -->
6. WHILE não há conexão THEN the system SHALL desabilitar "Salvar alterações" e "Excluir medição" e exibir "Editar e excluir precisam de internet."; IF a chamada falha THEN the system SHALL manter o formulário e exibir "Não foi possível salvar as alterações. Tente de novo." ou "Não foi possível excluir a medição. Tente de novo.".  <!-- ECL-13 -->
7. IF o servidor responde 404 THEN the system SHALL exibir "Esta medição não existe mais. Atualize a lista." e recarregar o histórico; IF responde 422 THEN the system SHALL exibir "Confira os valores informados." e manter o formulário.  <!-- ECL-14 -->
8. The system SHALL NOT guardar valores em fila, SQLite, logs, chaves de consulta ou parâmetros de rota, e SHALL apagar a cópia guardada do histórico do usuário depois de editar ou excluir com sucesso.  <!-- ECL-15 -->

**Independent Test**: Registrar 72,5, tocar na linha, mudar para 71,5 e salvar; ver "Medição atualizada." e a lista; tocar de novo, excluir, ver o alerta e "Medição excluída."; offline ver os dois botões desabilitados.

---

## Edge Cases

- IF o aluno abre a edição e a medição some do histórico recarregado THEN the system SHALL fechar o formulário e mostrar "Esta medição não existe mais. Atualize a lista.".
- IF a semana selecionada deixa de existir ao trocar o período THEN the system SHALL selecionar a mais recente do novo período.
- IF só uma semana tem dados THEN the system SHALL mostrar a barra única e o cartão dela.
- IF o período tem uma zona sem pontos THEN the system SHALL omitir a linha dessa zona no cartão da semana.
- WHEN o aluno abre o registro novo depois de uma edição THEN the system SHALL abrir limpo (sem valores da edição).
- IF a medição foi criada na web com outros campos (massa muscular, IMC guardado) THEN the system SHALL editar só os quatro campos do app e manter os demais intactos (exceto `bmi` quando o peso muda).

## Implicit-requirement dimensions (closure sweep)

| Dimension | Coverage |
| --------- | -------- |
| Input validation & bounds | ECL-09 (regras de EVO-13) |
| Failure / partial-failure states | ECL-13, ECL-14 |
| Idempotency / retry / duplicate handling | ECL-10, ECL-12 (uma chamada; toque duplo ignorado); excluir de novo cai em 404 (ECL-14) |
| Auth boundaries & rate limits | N/A because o servidor filtra a medição pelo perfil do aluno do token |
| Concurrency / ordering | Edge: medição removida em outro aparelho (ECL-14) |
| Data lifecycle / expiry | ECL-15 (cópia do histórico apagada) |
| Observability | ECL-15; o app não tem telemetria |
| External-dependency failure | ECL-13 |
| State-transition integrity | ECL-10, ECL-12 (mensagem só depois do 2xx); exclusão só após confirmação nomeando o que apaga |
| Accessibility / plain language | ECL-01..07 (texto, ícone, unidade e rótulos; nada só por cor) |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| ECL-01 | P1: Entender os gráficos | Execute | Implementing |
| ECL-02 | P1: Entender os gráficos | Execute | Implementing |
| ECL-03 | P1: Entender os gráficos | Execute | Implementing |
| ECL-04 | P1: Entender os gráficos | Execute | Implementing |
| ECL-05 | P1: Entender os gráficos | Execute | Implementing |
| ECL-06 | P1: Entender os gráficos | Execute | Implementing |
| ECL-07 | P1: Entender os gráficos | Execute | Implementing |
| ECL-08 | P1: Corrigir e excluir | Execute | Implementing |
| ECL-09 | P1: Corrigir e excluir | Execute | Implementing |
| ECL-10 | P1: Corrigir e excluir | Execute | Implementing |
| ECL-11 | P1: Corrigir e excluir | Execute | Implementing |
| ECL-12 | P1: Corrigir e excluir | Execute | Implementing |
| ECL-13 | P1: Corrigir e excluir | Execute | Implementing |
| ECL-14 | P1: Corrigir e excluir | Execute | Implementing |
| ECL-15 | P1: Corrigir e excluir | Execute | Implementing |

**Coverage:** 15 total, 15 mapped to tasks (T1-T8), 0 unmapped.
