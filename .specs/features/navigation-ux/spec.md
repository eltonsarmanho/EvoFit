# Barra de navegação das telas empilhadas (navigation-ux) — Specification

## Problem Statement

Todas as stacks do app usam `headerShown: false`. Na execução do treino (`training/[date]`) o Android ainda tem o voltar do sistema, mas no iOS não há barra inferior nem botão de voltar: o aluno fica preso na tela (o "Voltar" do corpo só aparece em estados de erro). `diario/[date]` e `treinos/[cycleId]/[templateId]` dependem de um botão "Voltar" grande no fim da página. Antes de `home-dashboard`, as telas empilhadas passam a usar a barra de navegação nativa do native stack, o padrão de cada plataforma.

## Goals

- [ ] Em iOS e Android, toda tela empilhada mostra uma barra nativa com voltar visível no topo (chevron com rótulo e gesto de borda no iOS; seta "up" no Android), inclusive quando aberta sem histórico.
- [ ] Nenhum botão "Voltar" duplicado no corpo dessas telas; o título da tela vai para a barra sem perder informação.
- [ ] A barra usa só tokens do tema e funciona em claro e escuro.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Redesign das telas | Só a navegação muda; conteúdo e layout do corpo ficam iguais, salvo o que saiu para a barra. |
| `home-dashboard` | Próxima feature do roadmap. |
| Transições customizadas | A animação padrão do native stack é o padrão de cada plataforma. |
| Barra nas telas raiz das abas (Início, Treinos, Diário) e no login | As abas já orientam; nada a voltar. |
| Mudanças nas abas e no voltar do sistema do Android | Continuam como estão. |
| Diálogo ao sair do treino em andamento | Ver NAV-22: os dados já persistem no aparelho. |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Onde as opções da barra são declaradas | Um componente único (`StackHeader`, `src/components/navigation/stack-header.tsx`) que a tela renderiza como `<Stack.Screen options>`; ele liga `headerShown`, título, tokens e o botão sem histórico | Um lugar só para três telas; `Stack.Screen` na tela aplica as opções num layout effect (sem piscar) e permite título dinâmico | y |
| Título de `diario/[date]` | "Dia" (fixo) | O corpo já abre com a data por extenso como cabeçalho acessível ("sábado, 6 de dezembro de 2026"); uma data curta na barra duplicaria a informação, e "Dia" é estável em carregamento e em data inválida | y |
| Título de `training/[date]` e de `treinos/...` | Nome do treino quando carregado; senão "Treino" | Decisão do responsável; o nome sai do corpo para não duplicar | y |
| Rótulo do voltar no iOS | Em `training/[date]` "Voltar" (`headerBackTitle`), porque a tela anterior na stack raiz é o grupo das abas, sem título útil; em `diario/[date]` e `treinos/...` o título da raiz da stack ("Diário", "Treinos") | Padrão iOS: o rótulo nomeia para onde se volta | y |
| Quando mostrar o botão sem histórico | Quando a própria stack da tela não tem tela anterior (`canGoBack` que a barra entrega ao `headerLeft`) | `router.canGoBack()` é global: aberto direto em `/diario/<data>`, ele responde verdadeiro por causa do histórico das abas (verificado em teste), e `router.back()` levaria à aba Início, não ao Diário | y |
| O que o botão sem histórico faz | Sempre `router.replace(<pai>)` (`/`, `/diario`, `/treinos`) | O botão só existe quando a stack não tem anterior; com histórico, o voltar nativo da barra faz o `back` da pilha. Substitui o `leave()` das três rotas por um helper único (`goUp`) | y |
| Ícone do botão sem histórico | iOS: chevron (`ChevronLeft` do `lucide-react-native`) e o texto "Voltar"; Android: seta (`ArrowLeft`) sem texto; ambos com `accessibilityLabel` "Voltar" e alvo de toque mínimo de 44pt | Imita o voltar nativo de cada plataforma; o lucide já é dependência do app | y |
| Estilo da barra | Fundo `colors.surface`, cor do voltar `colors.primary` (`headerTintColor`), título `colors.text` com o peso de `typography.heading`; sombra nativa padrão (`headerShadowVisible` padrão) | Só tokens; tamanho do título fica o nativo de cada plataforma | y |
| Estado "Treino concluído" de `training/[date]` | Sai o "Voltar"; fica "Revisar exercícios" | A barra dá o voltar; sem duplicação | y |
| Gesto do iOS x pager horizontal de exercícios | `gestureEnabled` padrão (verdadeiro) e `fullScreenGestureEnabled: false` | O gesto só começa na borda esquerda; o pager continua com o resto da largura. Risco residual: um arrasto que comece na borda volta em vez de trocar de exercício; teste manual no aparelho | n |
| Área segura | As três telas usam `SafeAreaView` com `edges={['left', 'right', 'bottom']}` | A barra nativa já ocupa a área do topo; com `top` o espaço somaria | y |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Voltar visível e nativo em toda tela empilhada ⭐ MVP

**User Story**: Como aluno, quero uma barra no topo com o voltar do meu sistema em toda tela que abri a partir de outra, para nunca ficar preso, principalmente no iOS.

**Why P1**: No iOS o aluno fica preso na execução do treino (relato do responsável).

**Acceptance Criteria**:

1. WHEN `training/[date]` é exibida THEN the system SHALL mostrar a barra de navegação nativa (`headerShown: true`).  <!-- NAV-01 -->
2. WHEN `diario/[date]` é exibida THEN the system SHALL mostrar a barra de navegação nativa (`headerShown: true`).  <!-- NAV-02 -->
3. WHEN `treinos/[cycleId]/[templateId]` é exibida THEN the system SHALL mostrar a barra de navegação nativa (`headerShown: true`).  <!-- NAV-03 -->
4. The system SHALL NOT mostrar barra de stack nas telas raiz das abas (Início, Treinos, Diário) nem no login.  <!-- NAV-04 -->
5. WHILE a stack da tela tem uma tela anterior the system SHALL deixar o voltar nativo da barra (sem botão próprio à esquerda): no iOS o chevron com rótulo e o gesto de borda, no Android a seta "up".  <!-- NAV-05 -->
6. IF a stack da tela não tem tela anterior (abertura direta, deep link) THEN the system SHALL mostrar à esquerda da barra um botão com `accessibilityLabel` "Voltar".  <!-- NAV-06 -->
7. WHEN o botão sem histórico de `training/[date]` é tocado THEN the system SHALL substituir a rota por `/`.  <!-- NAV-07 -->
8. WHEN o botão sem histórico de `diario/[date]` é tocado THEN the system SHALL substituir a rota por `/diario`.  <!-- NAV-08 -->
9. WHEN o botão sem histórico de `treinos/[cycleId]/[templateId]` é tocado THEN the system SHALL substituir a rota por `/treinos`.  <!-- NAV-09 -->
10. WHERE a plataforma é iOS the system SHALL desenhar o botão sem histórico com o chevron e o texto "Voltar"; WHERE é Android, só a seta, sem texto; nos dois, alvo de toque de no mínimo 44pt.  <!-- NAV-10 -->
11. The system SHALL rotular o voltar nativo do iOS em `training/[date]` com "Voltar" e, em `diario/[date]` e `treinos/...`, com o título da raiz da stack ("Diário", "Treinos").  <!-- NAV-16 -->
12. The system SHALL NOT pedir confirmação ao sair de `training/[date]` com treino em andamento; os rascunhos e a fila de envio continuam no aparelho (AD-004).  <!-- NAV-22 -->
13. The system SHALL manter `gestureEnabled` padrão e `fullScreenGestureEnabled: false` nas telas empilhadas.  <!-- NAV-21 -->

**Independent Test**: Abrir `/diario/<data>` direto, ver a barra com "Dia" e o botão "Voltar"; tocar e cair em `/diario`. Abrir a partir da raiz e ver só o voltar nativo.

---

### P1: Títulos na barra e corpo sem duplicação ⭐ MVP

**User Story**: Como aluno, quero saber onde estou pelo título da barra, sem textos e botões repetidos no corpo.

**Why P1**: Sem o título, a barra só tem o voltar; com o título no corpo também, a tela repete informação.

**Acceptance Criteria**:

1. WHILE o treino de `training/[date]` está carregado the system SHALL usar `training_type` como título da barra.  <!-- NAV-11 -->
2. IF o treino de `training/[date]` não está carregado (carregando, erro, sem treino) THEN the system SHALL usar "Treino" como título.  <!-- NAV-12 -->
3. The system SHALL usar "Dia" como título da barra de `diario/[date]`, em qualquer estado.  <!-- NAV-13 -->
4. WHILE o treino de `treinos/[cycleId]/[templateId]` está carregado the system SHALL usar o nome do treino como título da barra.  <!-- NAV-14 -->
5. IF o treino de `treinos/...` não está carregado ou não foi encontrado THEN the system SHALL usar "Treino" como título.  <!-- NAV-15 -->
6. The system SHALL NOT repetir o nome do treino como cabeçalho no corpo de `training/[date]`, mantendo a barra de progresso e "Exercício X de N".  <!-- NAV-17 -->
7. The system SHALL NOT repetir o nome do treino como cabeçalho no corpo de `treinos/...`, mantendo nível, frequência, exercícios, vezes agendado e período do ciclo.  <!-- NAV-18 -->
8. The system SHALL NOT mostrar um botão "Voltar" no corpo de `training/[date]`, `diario/[date]` e `treinos/...` em nenhum estado; "Tentar de novo" continua onde já existia.  <!-- NAV-19 -->

**Independent Test**: Abrir um treino carregado e ver o nome só na barra; forçar erro e ver "Treino" na barra, "Tentar de novo" no corpo e nenhum "Voltar" no corpo.

---

### P2: Barra no tema e na área segura

**User Story**: Como aluno, quero a barra com as cores do app no tema claro e no escuro, sem espaço sobrando no topo.

**Why P2**: Visual; a navegação funciona sem isso, mas com cor fixa a barra quebra no escuro.

**Acceptance Criteria**:

1. The system SHALL pintar a barra só com tokens do tema do esquema atual: fundo `surface`, voltar `primary`, título `text`.  <!-- NAV-20 -->
2. The system SHALL NOT aplicar a área segura do topo no corpo das três telas empilhadas (`edges` sem `top`).  <!-- NAV-23 -->
3. WHEN o aluno usa o voltar do sistema no Android numa tela empilhada THEN the system SHALL voltar uma tela na pilha, como antes (verificação manual).  <!-- NAV-24 -->

**Independent Test**: Trocar o aparelho para escuro e ver a barra com `surface` escuro e título claro; nenhuma faixa vazia entre a barra e o conteúdo.

---

## Edge Cases

- IF a tela é aberta por deep link sem histórico THEN the system SHALL mostrar o botão "Voltar" que leva ao pai lógico (NAV-06..09).
- IF `router.canGoBack()` é verdadeiro só pelo histórico das abas (deep link em `/diario/<data>`) THEN the system SHALL ainda levar o botão a `/diario`, não à aba Início (NAV-08).
- WHILE o treino carrega ou falha the system SHALL mostrar "Treino" na barra e o voltar continua disponível (NAV-12, NAV-15).
- IF `training/[date]` está em erro ou sem treino THEN the system SHALL deixar no corpo só a mensagem e, quando existir, "Tentar de novo" (NAV-19).
- WHILE o tema é escuro the system SHALL pintar a barra com os tokens escuros (NAV-20).
- WHEN o aluno arrasta da borda esquerda no iOS sobre o pager de exercícios THEN the system SHALL voltar; arrastos fora da borda trocam de exercício (NAV-21, verificação manual).
- WHEN o aluno usa o voltar do sistema no Android THEN the system SHALL voltar uma tela na pilha (NAV-24).

---

## Implicit-requirement dimensions (closure sweep)

Escopo médio: dimensões presentes cobertas abaixo; as demais N/A para este escopo.

| Dimension | Coverage |
| --------- | -------- |
| Failure / partial-failure states | NAV-12, NAV-15, NAV-19 |
| State-transition integrity | NAV-05, NAV-06, NAV-22 (sair não perde dados) |
| Remaining dimensions | N/A because a feature só muda a navegação local: sem entrada, rede, autenticação, concorrência ou dados novos |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| NAV-01 | P1: Voltar nativo | Execute | Implementing |
| NAV-02 | P1: Voltar nativo | Execute | Implementing |
| NAV-03 | P1: Voltar nativo | Execute | Implementing |
| NAV-04 | P1: Voltar nativo | Execute | Implementing |
| NAV-05 | P1: Voltar nativo | Execute | Implementing |
| NAV-06 | P1: Voltar nativo | Execute | Implementing |
| NAV-07 | P1: Voltar nativo | Execute | Implementing |
| NAV-08 | P1: Voltar nativo | Execute | Implementing |
| NAV-09 | P1: Voltar nativo | Execute | Implementing |
| NAV-10 | P1: Voltar nativo | Execute | Implementing |
| NAV-11 | P1: Títulos | Execute | Implementing |
| NAV-12 | P1: Títulos | Execute | Implementing |
| NAV-13 | P1: Títulos | Execute | Implementing |
| NAV-14 | P1: Títulos | Execute | Implementing |
| NAV-15 | P1: Títulos | Execute | Implementing |
| NAV-16 | P1: Voltar nativo | Execute | Implementing |
| NAV-17 | P1: Títulos | Execute | Implementing |
| NAV-18 | P1: Títulos | Execute | Implementing |
| NAV-19 | P1: Títulos | Execute | Implementing |
| NAV-20 | P2: Tema | Execute | Implementing |
| NAV-21 | P1: Voltar nativo | Execute | Implementing |
| NAV-22 | P1: Voltar nativo | Execute | Implementing |
| NAV-23 | P2: Tema | Execute | Implementing |
| NAV-24 | P2: Tema | Execute | Implementing |

**Coverage:** 24 total, 24 mapped to tasks (NAV-24 e a parte de gesto de NAV-21 só com verificação manual), 0 unmapped.

---

## Success Criteria

- [ ] No iOS, o aluno sai da execução do treino pela barra ou pelo gesto de borda, sem depender de estado de erro.
- [ ] Zero botões "Voltar" no corpo das três telas empilhadas.
- [ ] A barra fica legível em claro e escuro, sem cor fixa.
