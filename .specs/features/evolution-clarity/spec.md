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
| Status (texto longo) | `optimal`: "Ritmo equilibrado" / "Seu esforço recente está de acordo com o que você vem treinando."; `low`: "Abaixo do seu ritmo" / "Você treinou menos que o habitual. Pode retomar aos poucos."; `moderate`: "Esforço subindo" / "Seu esforço recente passou um pouco do habitual. Evite aumentar mais por enquanto."; `high`: "Esforço muito acima do habitual" / "Seu esforço recente está bem acima do habitual. Considere aliviar e fale com seu treinador."; `unknown`: "Ainda sem referência" / "São necessárias algumas semanas de treino para comparar." | Diz de quê, o que significa e o que fazer, sem diagnóstico; sem falar em lesão, porque as faixas não a preveem (pedido do responsável em 2026-12-27) | n |
| Razão ACWR | "{n}× o seu habitual" com duas casas (ex.: "1,46× o seu habitual") no lugar de "ACWR 1,5"; "ACWR" só em "Como ler" | Com uma casa o número contradizia o status (1,46 aparecia como 1,5); o status é o do servidor e o app não o recalcula | y |
| Cor do status | `optimal` success, `low` e `moderate` warning, `high` danger, `unknown` muted; sempre com ícone e texto, nunca só cor | Acessibilidade | y |
| Zonas | "Zona N · {nome}": 0 Repouso, 1 Muito leve, 2 Leve, 3 Moderada, 4 Forte, 5 Máxima; o nome vai na legenda e na linha de cada barra | Mantém a zona conhecida e dá o sentido | n |
| O que é zona | Subtítulo "Quantas sessões em cada nível de esforço do coração." e "Como ler" com a definição, as seis faixas (menos de 50% (0), 50-60% (1), 60-70% (2), 70-80% (3), 80-90% (4), 90% ou mais (5)), sem os nomes técnicos do servidor (pedido do responsável em 2026-12-26); diz que a comparação é com a frequência máxima do aluno, estimada pela idade ou pelos picos dos treinos (o servidor calcula) e que só contam atividades do relógio com frequência cardíaca (treinos de musculação registrados no app não entram) | Honestidade sobre o que o número mede, só com os nomes de zona em linguagem simples | y |
| Carga por semana | Título "Esforço por semana", subtítulo "Pontos de esforço de cada semana, divididos por nível de esforço do coração."; eixo Y com 3 marcas e a unidade "pontos de esforço"; eixo X "semana de dd/mm" (início da semana); sem números sobre as barras | Remove a confusão e o truncamento | n |
| Detalhe da semana | Tocar numa barra seleciona a semana; abaixo do gráfico um cartão "Semana de dd/mm a dd/mm: {total} pontos" com uma linha por zona ("Zona 3 · Moderada: 120 pontos"); a semana mais recente vem selecionada | Valor exato sob demanda, sem poluir | n |
| Semana parcial | A primeira e a última semana do período podem ter menos dias; o cartão diz "semana em andamento" na última (que contém hoje) | Evita ler queda onde é só semana incompleta | n |
| Eixo Y dos gráficos de treino | Sempre três marcas inteiras `0`, `passo`, `2 × passo`, com o menor passo redondo (1, 2, 2,5, 3, 4, 5, 10 vezes uma potência de dez) que cobre o máximo; unidade "pontos de esforço" | Hoje o número de marcas variava (2 a 4) | y |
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
| Status e o último treino | A série do servidor termina no último treino registrado, não em hoje. Se esse dia está a mais de 7 dias da data local do aparelho, o status do servidor não é exibido: "Sem treinos recentes" / "Seu último registro foi em dd/mm. O ritmo volta a ser calculado quando você treinar de novo." (token `textMuted`, ícone próprio, sem razão e sem a linha de orientação). Caso contrário o status vem com "até o seu último treino, em dd/mm" | Um "Ritmo equilibrado" de semanas atrás seria lido como atual; 7 dias é a janela recente da própria comparação | y |
| Primeiras semanas | "Como ler" diz que a comparação vai até o último treino e que nas primeiras semanas de uso o ritmo ainda não é confiável; não promete "Ainda sem referência" para quem está começando; diz que bem no limite entre faixas o número arredondado pode parecer da faixa ao lado | O servidor já devolve um status no primeiro treino | y |
| Linha de orientação | "Orientação geral: fale com seu treinador."; omitida no status `high` (a frase dele já manda falar com o treinador) e em "Sem treinos recentes" | Sem repetição na mesma caixa | y |
| Semanas sem treino | O gráfico semanal preenche com barra zero as semanas sem pontos, de 7 em 7 dias a partir da primeira semana devolvida (as semanas começam na segunda-feira) até a que contém hoje; numa cópia guardada, até a que contém o dia da cópia (o app não afirma "0 pontos" sobre dias que a cópia não cobre). A semana vazia mostra "0 pontos" e "Nenhum treino com frequência cardíaca nesta semana." | Barras seguidas escondiam as pausas | y |
| Sair do formulário durante a chamada | Enquanto salvar ou excluir (e registrar) está em andamento, "Cancelar", o seletor Treino/Corpo e o voltar do Android não fecham nem trocam o formulário; as linhas da lista não ficam na tela com um formulário aberto | A falha nunca se perde e não há segundo envio | y |
| Lista depois do 2xx | A consulta em memória do histórico é ajustada na hora (linha removida ou alterada) antes da recarga; se peso, data ou a própria medição mudaram, último peso, variação e tendência do servidor são descartados (o peso atual vem da lista; variação e tendência somem) até a recarga | Uma recarga que falha não pode mostrar a linha excluída; o app não inventa o resumo | y |
| Campos derivados no servidor | O app não apaga massa gorda, massa magra, relação cintura-quadril nem outros campos guardados ao editar; podem ficar desatualizados até o servidor recalculá-los (item aberto no backend) | Apagar destruiria dados informados pela web | n |

**Open questions:** none - the "n" rows are defaults the owner may change without invalidating the rest.

---

## User Stories

### P1: Entender os gráficos de treino ⭐ MVP

**User Story**: Como aluno leigo, quero entender o que cada gráfico mede e o que o status quer dizer, para saber o que fazer.

**Why P1**: É o problema relatado no teste em aparelho.

**Acceptance Criteria**:

1. The system SHALL exibir o bloco de carga com o título "Esforço dos seus treinos", o subtítulo "Compara os últimos 7 dias com a sua média das últimas 4 semanas.", a legenda "Últimos 7 dias" e "Média de 4 semanas", e o eixo Y com três marcas inteiras e a unidade "pontos de esforço".  <!-- ECL-01 --> <!-- Legenda alterada por EVI-18 e EVI-19 (evolution-insights): linha cheia, linha tracejada e as duas sombras. -->
2. WHEN o último dia da série está a no máximo 7 dias de hoje THEN the system SHALL exibir o status dele com ícone, o título e a frase da tabela de assunções para `optimal`, `low`, `moderate`, `high` e `unknown`, "até o seu último treino, em dd/mm", a razão "{n}× o seu habitual" com duas casas (omitida quando `acwr` é nulo), a cor do token do status e a linha "Orientação geral: fale com seu treinador." (omitida em `high`); IF o último dia está a mais de 7 dias de hoje THEN the system SHALL exibir "Sem treinos recentes" e "Seu último registro foi em dd/mm. O ritmo volta a ser calculado quando você treinar de novo." com ícone e token `textMuted`, sem o status do servidor, sem razão e sem a linha de orientação; the system SHALL NOT exibir as palavras "Risco alto" nem "ACWR" fora de "Como ler".  <!-- ECL-02 --> <!-- Status alterado por EVI-06 e EVI-21 (evolution-insights): frase do destaque com categoria e ícone no lugar do quadro de status. -->
3. The system SHALL oferecer em cada bloco de treino o botão "Como ler" que expande e recolhe a explicação do bloco, começando recolhido, com `accessibilityState.expanded`; a do bloco de carga SHALL dizer o que são os pontos (só atividades do relógio com frequência cardíaca), o que as duas linhas comparam e que a comparação vai até o último treino, que nas primeiras semanas de uso o ritmo ainda não é confiável, as faixas do servidor ("de 0,8× a 1,3×", "menos de 0,8×", "acima de 1,3× e abaixo de 1,5×", "1,5× ou mais"), o que significam "Ainda sem referência" e "Sem treinos recentes" e o que cada status sugere.  <!-- ECL-03 -->
4. The system SHALL exibir as zonas como "Zona N · {nome}" (0 Repouso, 1 Muito leve, 2 Leve, 3 Moderada, 4 Forte, 5 Máxima) no bloco de intensidade e nas legendas, com o subtítulo "Quantas sessões em cada nível de esforço do coração." e a unidade "sessões" no valor de cada linha, e SHALL explicar em "Como ler" que a zona compara a frequência cardíaca média da sessão com a sua frequência máxima, estimada pela sua idade ou pelos picos dos seus treinos, com as seis faixas, sem os nomes técnicos do servidor, e que só contam atividades do relógio com frequência cardíaca (treinos de musculação registrados no app não entram).  <!-- ECL-04 -->
5. The system SHALL exibir o bloco semanal com o título "Esforço por semana", o subtítulo "Pontos de esforço de cada semana, divididos por nível de esforço do coração.", o eixo Y com exatamente três marcas inteiras (`0`, `passo`, `2 × passo`) que cobrem o maior total e a unidade "pontos de esforço", o eixo X com "semana de dd/mm", e SHALL NOT escrever números sobre as barras (o texto não trunca nem se sobrepõe em 7, 30 e 90 dias).  <!-- ECL-05 -->
6. WHEN o aluno toca numa barra semanal THEN the system SHALL selecionar a semana (destaque visual além da cor e `accessibilityState.selected`) e exibir o cartão "Semana de dd/mm a dd/mm: {total} pontos" com uma linha "Zona N · {nome}: {pontos} pontos" por zona com valor, e "semana em andamento" quando a semana contém hoje; a semana mais recente vem selecionada; as semanas sem pontos entre a primeira devolvida e a de hoje (na cópia guardada, a do dia da cópia) SHALL aparecer como barra zero, e o cartão delas SHALL dizer "0 pontos" e "Nenhum treino com frequência cardíaca nesta semana.".  <!-- ECL-06 --> <!-- Desenho alterado por EVI-10 e EVI-20 (evolution-insights): semana incompleta marcada, habitual e maior e menor esforço. -->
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
5. WHEN o aluno confirma a exclusão com conexão THEN the system SHALL enviar `DELETE /body-composition/{id}` uma única vez (botão em `loading`, toque duplo ignorado), e WHEN o servidor responde 2xx THEN the system SHALL fechar o formulário, exibir "Medição excluída." e recarregar o histórico; a medição SHALL sumir da lista e do gráfico no 2xx, mesmo que a recarga falhe (a edição confirmada também aparece na hora).  <!-- ECL-12 -->
6. WHILE não há conexão THEN the system SHALL desabilitar "Salvar alterações" e "Excluir medição" e exibir "Editar e excluir precisam de internet."; IF a chamada falha THEN the system SHALL manter o formulário e exibir "Não foi possível salvar as alterações. Tente de novo." ou "Não foi possível excluir a medição. Tente de novo."; WHILE uma chamada de salvar ou excluir está em andamento the system SHALL NOT fechar nem trocar o formulário por "Cancelar", pelo seletor Treino/Corpo ou pelo voltar do Android.  <!-- ECL-13 -->
7. IF o servidor responde 404 THEN the system SHALL exibir "Esta medição não existe mais. Atualize a lista." e recarregar o histórico; IF responde 422 THEN the system SHALL exibir "Confira os valores informados." e manter o formulário.  <!-- ECL-14 -->
8. The system SHALL NOT guardar valores em fila, SQLite, logs, chaves de consulta ou parâmetros de rota, e SHALL apagar a cópia guardada do histórico do usuário depois de editar ou excluir com sucesso.  <!-- ECL-15 -->

**Independent Test**: Registrar 72,5, tocar na linha, mudar para 71,5 e salvar; ver "Medição atualizada." e a lista; tocar de novo, excluir, ver o alerta e "Medição excluída."; offline ver os dois botões desabilitados.

---

### P2: Escolher a data sem digitar

**User Story**: As a aluno, I want escolher a data no calendário do celular so that eu não precise saber o formato.

**Acceptance Criteria**:

1. WHEN o aluno registra ou edita uma medição THEN the system SHALL oferecer a data no seletor nativo (compacto no iPhone, calendário em janela no Android, conforme [HIG](https://developer.apple.com/design/human-interface-guidelines/pickers) e [Material 3](https://m3.material.io/components/date-pickers/overview)), sem permitir um dia futuro.  <!-- ECL-16 -->

**Independent Test**: registrar uma medição de ontem sem usar o teclado para a data.

---

## Edge Cases

- IF o aluno abre a edição e a medição some do histórico recarregado THEN the system SHALL fechar o formulário e mostrar "Esta medição não existe mais. Atualize a lista.".
- IF a semana selecionada deixa de existir ao trocar o período THEN the system SHALL selecionar a mais recente do novo período.
- IF só a semana atual tem dados THEN the system SHALL mostrar a barra única e o cartão dela.
- IF a única semana com dados é anterior à atual THEN the system SHALL mostrar também as barras zero até a semana de hoje.
- IF o servidor não devolve nenhum ponto na semana THEN the system SHALL manter a mensagem de vazio do bloco, sem barras zero.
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
| ECL-01 | P1: Entender os gráficos | Execute | Verified |
| ECL-02 | P1: Entender os gráficos | Execute | Verified |
| ECL-03 | P1: Entender os gráficos | Execute | Verified |
| ECL-04 | P1: Entender os gráficos | Execute | Verified |
| ECL-05 | P1: Entender os gráficos | Execute | Verified |
| ECL-06 | P1: Entender os gráficos | Execute | Verified |
| ECL-07 | P1: Entender os gráficos | Execute | Verified |
| ECL-08 | P1: Corrigir e excluir | Execute | Verified |
| ECL-09 | P1: Corrigir e excluir | Execute | Verified |
| ECL-10 | P1: Corrigir e excluir | Execute | Verified |
| ECL-11 | P1: Corrigir e excluir | Execute | Verified |
| ECL-12 | P1: Corrigir e excluir | Execute | Verified |
| ECL-13 | P1: Corrigir e excluir | Execute | Verified |
| ECL-14 | P1: Corrigir e excluir | Execute | Verified |
| ECL-15 | P1: Corrigir e excluir | Execute | Verified |
| ECL-16 | P2: Escolher a data | Execute | Implemented |

**Coverage:** 16 total, 15 mapped to tasks (T1-T8) and verified (`validation.md`). ECL-16 is verified in `hardening/validation.md`.
