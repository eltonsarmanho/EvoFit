# Leitura dos gráficos de Esforço (evolution-insights) — Specification

## Problem Statement

Os três gráficos da visão Esforço mostram indicadores, mas não dizem o que mudou nem o que merece atenção, e a semana incompleta parece queda de esforço. Antes de trocar a visão atual, o responsável compara nove alternativas em um laboratório dentro do app.

## Goals

- [ ] Três alternativas navegáveis por gráfico, com dados de exemplo no formato da API e com os dados do próprio aluno.
- [ ] Cada gráfico abre com uma conclusão em uma frase, calculada dos dados, sem contrariar o status do servidor.
- [x] A visão atual fica intacta até a escolha do responsável.
- [ ] A visão Esforço passa a mostrar o Ritmo C, a Intensidade A e as Semanas A, sem o laboratório.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Mudar rotas, cálculos ou limites do servidor | O app só desenha e explica. |
| Explicações geradas por IA | Fica como ideia futura, sem chamada obrigatória. |
| Biblioteca de gráficos ou de gestos | AD-006, `react-native-svg` e toque simples bastam. |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Ordem das fases | O laboratório é implementado antes da aprovação desta spec | O pedido exige protótipos antes da decisão, e eles só existem em desenvolvimento | n |
| Acesso ao laboratório | Rota `/laboratorio-evolucao`, botão na visão Esforço, ambos só com `__DEV__` | Não chega a um build de loja | n |
| Tendência do esforço recente | Compara o `carga_aguda` do último dia com o de 7 dias antes, "parecido" até 10% | Regra de apresentação, não limite de saúde, e não muda o status | n |
| Semana contra o habitual | Última semana completa contra a média das completas anteriores (mínimo 3), "parecido" até 15% | Semanas de 90 dias, sem a parcial do início nem a atual | n |
| Semana completa | Começa dentro dos 90 ou N dias pedidos e terminou antes do dia da leitura | O servidor corta por data e agrupa de segunda a domingo | n |
| Comparação de intensidade | Parte dos últimos N dias contra a parte dos 90 − N dias anteriores, só com 5 sessões em cada lado e mudança de 15 pontos percentuais | Compara proporções de períodos sem sobreposição | n |
| Histórico curto | Primeira semana com registro há menos de 28 dias | O servidor já dá status no primeiro treino | n |
| Escolha do responsável (2026-12-27) | Ritmo C com ajustes (EVI-18), Intensidade A, Semanas A | Dita pelo responsável depois de comparar no laboratório | y |
| Linhas verticais do Ritmo C | Linhas cheias nas datas escritas, com um ponto onde cruzam a linha cheia | Ligam a data ao valor sem toque | n |
| Duas áreas sombreadas do Ritmo C | O espaço entre a linha cheia e a tracejada, laranja acima do habitual e azul abaixo | O responsável pediu cores e contraste mais fortes, e o par laranja e azul é distinto para daltônicos | n |
| "Mudanças no período" no Ritmo C | Removida, com os pontos na base que ela explicava | Pedido do responsável em 2026-12-27, depois de ter pedido para manter | y |
| Colunas semanais menores que `minTouch` | Os botões anterior e próxima, de 44 pt, são o caminho equivalente para cada semana (EVI-14) | 14 semanas não cabem com 44 pt cada, como em `evolution-clarity` | n |
| Aprovação da fase 5 | O responsável aprovou em 2026-12-27 trocar a visão Esforço e apagar o laboratório | "Aprovado" à pergunta que nomeava as duas ações | y |
| O que continua da visão atual | Ordem e "Ver intensidade e semanas", razão "× o seu habitual", data do último treino, linha de orientação, "Como ler", "Zona N · nome" e os estados por bloco | A aprovação trocou os desenhos, não os indicadores | n |
| Leituras de 90 dias | A visão lê os três gráficos também em 90 dias, e enquanto a de carga não chega o primeiro bloco espera | Sem elas não há comparação com o habitual e o início da série fica errado | n |
| Conquista | Só constância (4 ou mais semanas seguidas com registro), nunca mais esforço | Premiar volume empurra o aluno a exagerar | n |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Comparar alternativas ⭐ MVP

**User Story**: Como responsável pelo produto, quero navegar pelas alternativas no celular, para escolher uma por gráfico.

**Acceptance Criteria**:

1. WHERE o app está em desenvolvimento, the system SHALL oferecer na visão Esforço o botão "Laboratório de design", que abre `/laboratorio-evolucao`. <!-- EVI-01 -->
2. The system SHALL oferecer no laboratório três alternativas para Ritmo, três para Intensidade e três para Semanas, cada uma nos períodos de 7, 30 e 90 dias. <!-- EVI-02 -->
3. WHEN um cenário de exemplo é escolhido THEN the system SHALL desenhar os dados do cenário com o aviso "Dados de exemplo". <!-- EVI-03 -->
4. WHEN "Meus dados" é escolhido THEN the system SHALL desenhar as leituras existentes dos três gráficos, com os estados de carregamento, erro e cópia guardada. <!-- EVI-04 -->

5. WHEN o Ritmo C é exibido THEN the system SHALL desenhar só o gráfico, sem toque, com datas inclinadas, uma linha vertical cheia em cada data escrita, o habitual como linha tracejada sem área, sem lista nem pontos de mudança de status. <!-- EVI-18 -->
6. WHEN o Ritmo C é exibido THEN the system SHALL destacar os eixos X e Y, sombrear o espaço entre as duas linhas (abaixo da linha cheia quando ela é a mais alta, acima quando é a mais baixa) e explicar as duas sombras na legenda, com cor quente acima do habitual, fria abaixo linhas com pelo menos 3:1 sobre elas nos dois temas e, na alternativa em texto, desde quando os últimos dias estão acima ou abaixo do habitual. <!-- EVI-19 -->

**Independent Test**: abrir o laboratório no Expo Go e percorrer as nove alternativas.

### P1: Entender em poucos segundos

**User Story**: Como aluno leigo, quero ler a conclusão antes do gráfico, para saber como está minha rotina.

**Acceptance Criteria**:

1. The system SHALL exibir por gráfico um destaque e no máximo dois complementos, cada um com a categoria escrita (Conquista, Evolução, Consistência, Mudança de rotina, Ponto de atenção ou Informação insuficiente). <!-- EVI-05 -->
2. WHEN o status é `optimal`, `low`, `moderate`, `high` ou `unknown` THEN the system SHALL usar no destaque de Ritmo a frase correspondente, sem calcular outro status. <!-- EVI-06 -->
3. IF o último registro tem mais de 7 dias THEN the system SHALL trocar o status pelo destaque "Sem treinos recentes". <!-- EVI-07 -->
4. IF o histórico tem menos de 28 dias THEN the system SHALL acrescentar que o histórico ainda é curto. <!-- EVI-08 -->
5. The system SHALL descrever a intensidade em número de sessões e participação percentual, com o aviso de que vem da frequência cardíaca, conta sessões e não mede o peso levantado. <!-- EVI-09 -->
6. WHILE uma semana está incompleta, the system SHALL marcá-la por texto e por contorno tracejado e deixá-la fora de maior, menor, média e comparação. <!-- EVI-10 -->
7. IF há menos de 4 semanas completas THEN the system SHALL dizer que ainda não dá para comparar, sem afirmar alta ou queda. <!-- EVI-11 -->

**Independent Test**: percorrer os cenários de exemplo e conferir as frases.

### P1: Usar com acessibilidade

**Acceptance Criteria**:

1. The system SHALL dar a cada desenho uma alternativa em texto para o leitor de tela. <!-- EVI-12 -->
2. The system SHALL escrever nome, número e marcação de todo item, sem informação só por cor. <!-- EVI-13 -->
3. The system SHALL usar alvos de toque de pelo menos `minTouch` em tudo que responde a toque, exceto nas colunas semanais, que têm os botões anterior e próxima de `minTouch` como caminho equivalente. <!-- EVI-14 -->

**Independent Test**: TalkBack, VoiceOver e fonte 2,0 no aparelho.

---

### P1: Ver os gráficos escolhidos na aba Evolução

**User Story**: Como aluno, quero os gráficos escolhidos na visão Esforço, para entender minha rotina sem sair do app que já uso.

**Acceptance Criteria**:

1. The system SHALL exibir na visão Esforço, em cada bloco, o destaque e o desenho escolhidos (Ritmo C, Intensidade A com "Zona N · nome", Semanas A), mantendo período no topo, "Ver intensidade e semanas", "Como ler" e os estados de carregamento, erro, vazio e cópia guardada. <!-- EVI-20 -->
2. WHEN o último registro tem até 7 dias THEN the system SHALL exibir a razão com duas casas (quando existe), "até o seu último treino, em dd/mm" e a linha de orientação (omitida em `high`); IF tem mais de 7 dias THEN the system SHALL dizer que o ritmo volta quando houver novo treino, sem razão e sem orientação. <!-- EVI-21 -->
3. IF a leitura de 90 dias falha, não vem da mesma origem (servidor ou cópia guardada) e do mesmo dia que a do período ou a sua série termina antes dela THEN the system SHALL desenhar com a leitura do período, sem comparação inventada, e SHALL NOT marcar como "em andamento" uma semana que já terminou. <!-- EVI-22 -->
4. The system SHALL NOT conter a rota, o botão nem o código do laboratório de design (EVI-01 a EVI-04 deixam de valer). <!-- EVI-23 -->

**Independent Test**: abrir Evolução > Esforço com relógio, trocar o período e abrir "Ver intensidade e semanas".

---

## Edge Cases

- IF o período não tem dados THEN the system SHALL exibir o texto de vazio atual, sem destaque inventado. <!-- EVI-15 -->
- WHEN o período é de 7 ou 30 dias THEN the system SHALL desenhar o Ritmo com os últimos N dias da série de 90 dias. <!-- EVI-17 -->
- IF duas zonas empatam como mais frequentes THEN the system SHALL dizer que empataram. <!-- EVI-16 -->

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| EVI-01 | Comparar alternativas | Execute | Superseded |
| EVI-02 | Comparar alternativas | Execute | Superseded |
| EVI-03 | Comparar alternativas | Execute | Superseded |
| EVI-04 | Comparar alternativas | Execute | Superseded |
| EVI-05 | Entender | Execute | Implementing |
| EVI-06 | Entender | Execute | Implementing |
| EVI-07 | Entender | Execute | Implementing |
| EVI-08 | Entender | Execute | Implementing |
| EVI-09 | Entender | Execute | Implementing |
| EVI-10 | Entender | Execute | Implementing |
| EVI-11 | Entender | Execute | Implementing |
| EVI-12 | Acessibilidade | Execute | Implementing |
| EVI-13 | Acessibilidade | Execute | Implementing |
| EVI-14 | Acessibilidade | Execute | Implementing |
| EVI-15 | Entender | Execute | Implementing |
| EVI-16 | Entender | Execute | Implementing |
| EVI-17 | Entender | Execute | Implementing |
| EVI-18 | Comparar alternativas | Execute | Implementing |
| EVI-19 | Comparar alternativas | Execute | Implementing |
| EVI-20 | Ver na aba | Execute | Implementing |
| EVI-21 | Ver na aba | Execute | Implementing |
| EVI-22 | Ver na aba | Execute | Implementing |
| EVI-23 | Ver na aba | Execute | Implementing |

## Success Criteria

- [x] O responsável escolhe uma alternativa por gráfico usando o laboratório.
- [ ] Um aluno leigo responde, para cada escolhida, o que vê, o que mudou e o que fazer.
