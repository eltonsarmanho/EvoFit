# Plano de acessibilidade do EvoFit

Data: 2026-12-07. A auditoria abaixo é a de antes das mudanças (✅ marca o que já foi feito, na seção 5). Auditoria por leitura do código (caminhos relativos a `src/`) e cálculo de contraste dos tokens. Nada foi medido em aparelho. A aba Perfil estava em construção e não foi julgada, por isso linhas de `home-screen.tsx` e `measurement-form.tsx` podem ter mudado.

## 1. Meta e normas

**Meta: WCAG 2.2 nível AA (todos os critérios A e AA aplicáveis) em Android e iOS, mais as regras de cada plataforma.**

| Fonte | Papel | Observação |
| ----- | ----- | ---------- |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/) | Critério de aceite | Base das demais normas |
| [WCAG2Mobile](https://www.w3.org/TR/wcag2mobile-22/) | Como ler a WCAG em apps | Nota em rascunho de 06/05/2025, informativa. Vários critérios ainda sem texto próprio para apps |
| [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/accessibility) | iOS | Texto até pelo menos 200%, alvo padrão 44×44 pt (mínimo 28), não usar só cor, alternativa a gestos, Reduzir Movimento |
| [Android](https://developer.android.com/guide/topics/ui/accessibility/apps) | Android | Alvo de 48×48 dp, [8 dp entre alvos](https://support.google.com/accessibility/android/answer/7101858), contraste 4,5:1 ou 3:1, nomes únicos em listas |
| [Rótulos de acessibilidade da App Store](https://developer.apple.com/help/app-store-connect/manage-app-accessibility/overview-of-accessibility-nutrition-labels) | Mercado | Hoje voluntários, a Apple diz que serão obrigatórios. Só se declara um recurso se todas as tarefas comuns (entrar, usar o principal, ajustes) funcionam com ele |
| ABNT NBR 17060:2022 | Referência brasileira para apps | Norma paga: **texto não verificado, nenhuma cláusula citada**. [Estudo da UFLA (2026)](https://sol.sbc.org.br/index.php/webmedia/article/view/46076) aponta lacunas de cobertura, por isso a verificação usa a WCAG |
| [Lei Brasileira de Inclusão, art. 63](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13146.htm) | Lei | O texto cita "sítios da internet" de empresas e governo. **Se alcança este app: não verificado**, consultar apoio jurídico antes de publicar |
| [eMAG 3.1](https://emag.governoeletronico.gov.br/) | Não se aplica | Voltado a sítios do governo federal |
| EN 301 549 | Só se distribuir na União Europeia | Segundo [fonte secundária](https://www.deque.com/blog/en-301-549-v4-1-1-is-final-what-changed-what-it-means-and-what-you-should-do/), a V4.1.1 (WCAG 2.2) saiu em 2026 e a V3.2.1 (WCAG 2.1) segue como a citada oficialmente. Não verificado na fonte oficial |

### O que a pesquisa mostra

- Em mais de mil apps Android, as falhas mais frequentes foram contraste de texto, alvo de toque, contraste de imagem e elemento sem nome falado, e falta de conhecimento foi a principal dificuldade citada por desenvolvedores ([Alshayban et al., ICSE 2020](https://par.nsf.gov/biblio/10179940)).
- Entre apps de saúde e exercício da App Store, só 4 de 1.735 eram voltados a pessoas surdas, cegas ou com baixa visão, com apoio desigual ([Hall et al., 2026](https://www.frontiersin.org/journals/digital-health/articles/10.3389/fdgth.2026.1864883/full), sem teste com usuários).
- Em apps de saúde para pessoas cegas ou com baixa visão, aparecem controles sem rótulo e navegação inconsistente ([revisão no JMIR mHealth, 2026](https://mhealth.jmir.org/2026/1/e85809), **lida só em resumo de busca**).
- Para este app: na academia o aluno usa uma mão, está suado, cansado, longe da tela e com pressa. Alvos grandes, fonte grande, avisos falados e toque errado sem perda beneficiam todos.

## 2. O que já está bom

Nomes, papéis e estados na maioria das ações (`checkbox`, `radio`, `tab`, `expanded`, `busy`). Gráficos com texto alternativo. Pager com botões "Anterior" e "Próximo" além do deslize. Voltar do Android fecha formulários. Login aceita gerenciador de senhas e mostrar senha. Vídeo sem reprodução automática. Remoções e exclusões pedem confirmação que diz o que some. Nenhuma mensagem some sozinha por tempo.

## 3. Achados, por impacto no aluno

### Alto

| ID | Problema | Onde | Critério |
| -- | -------- | ---- | -------- |
| F01 | Resultados e erros provavelmente ficam mudos no leitor de tela. `accessibilityRole="alert"` sozinho não anuncia: no iOS não gera traço (`react-native/React/Views/RCTViewManager.m:31`) e no Android só muda a descrição do papel (`ReactAccessibilityDelegate.kt:678`). [`accessibilityLiveRegion` é só Android](https://reactnative.dev/docs/accessibility). Confirmar em aparelho (T00) | `features/auth/components/login-form.tsx:47,91`, `components/ui/text-field.tsx:45`, `features/training/components/exercise-card.tsx:68,93,100`, `training-detail.tsx:88,100,106`, `features/diary/components/day-detail.tsx:50`, `features/evolution/components/evolution-screen.tsx:182`, `features/training/components/video-links.tsx:74,81`, `offline-banner.tsx:17` (`View` sem `accessible`). `features/garmin/components/connect-form.tsx:134` anuncia só no iOS | 4.1.3 AA, HARD-07 |
| F02 | Ao concluir um exercício, a tela avança sem mover o foco nem avisar. Cartões vizinhos fora da tela podem ser lidos, com nomes repetidos (verificar). "Treino concluído" entra sem aviso | `exercise-card.tsx:49`, `app/training/[date].tsx:52,86-96,110-130` | 2.4.3 A, 4.1.3 |
| F03 | Descanso: a região viva envolve um texto que muda a cada segundo, o TalkBack pode falar sem parar, e no iOS o fim só vibra. O Android pede [uso parcimonioso de regiões vivas](https://developer.android.com/about/versions/16/behavior-changes-all) | `features/training/components/rest-timer.tsx:17-26` | 4.1.3 |
| F04 | A caixa de série desmarcada é só uma borda de 1,23:1 (claro) e 1,32:1 (escuro), sem número visível. Campos de texto usam a mesma borda. [Contorno que identifica o controle precisa de 3:1](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) | `features/training/components/set-check.tsx:29-34`, `components/ui/text-field.tsx:29` | 1.4.11 AA |
| F05 | No escuro, texto branco no azul dá 3,68:1 (todo botão principal) e o visto branco no verde dá 2,28:1 | `components/ui/button.tsx:44`, `segmented-control.tsx:50`, `app/(tabs)/diario/index.tsx:130`, `features/home/components/week-card.tsx:75,82`, `set-check.tsx:34` | 1.4.3, 1.4.11 |
| F06 | Fonte grande: no treino, cabeçalho e botões ficam fora da rolagem e podem espremer o exercício, telas de estado não rolam, rótulos lado a lado sem `flexShrink` podem vazar, saudação cortada, calendário em células de cerca de 43 pt, círculo fixo de 32 pt, texto dos gráficos de linha não cresce | `app/training/[date].tsx:67-96,101-108,135`, `button.tsx:44`, `month-header.tsx:26`, `home-screen.tsx:41`, `month-grid.tsx:32`, `day-cell.tsx:55`, `week-card.tsx:114`, `components/charts/line-chart.tsx:86-104`, `diario/index.tsx:109-132` | 1.4.4 AA, HARD-06 |
| F07 | "Descartar" apaga as cargas digitadas sem confirmar, com a mesma aparência e colado em "Tentar de novo" | `exercise-card.tsx:103-104`, `features/training/draft-store.ts:341` | 3.3.4 AA, regra do `CLAUDE.md` |

### Médio

| ID | Problema | Onde | Critério |
| -- | -------- | ---- | -------- |
| F08 | Tela travada em retrato. Aparelho preso em suporte fica de lado. Em telas de 600 dp ou mais o [Android 16 já ignora a trava](https://developer.android.com/about/versions/16/behavior-changes-16) | `app.json:6` | 1.3.4 AA |
| F09 | Legenda do gráfico de linha usa duas bolinhas iguais (azul e roxo, 1,04:1 entre si) embora uma linha seja tracejada. Zonas 0, 1 e 3 abaixo de 3:1 no claro. Segmentos empilhados sem separação. Os valores em texto atenuam, mas não a identificação das zonas na barra | `line-chart.tsx:117,130`, `stacked-bars.tsx:136,181`, `bar-list.tsx:49-57` | 1.4.1 A, 1.4.11, HARD-08 |
| F10 | Erro não é ligado ao campo nem recebe o foco, abrir e fechar formulário não move o foco, data digitada como AAAA-MM-DD | `text-field.tsx:36-47`, `measurement-form.tsx:49-53,147,229`, `evolution-screen.tsx:85-98` | 3.3.1 A, 3.3.3 AA, 2.4.3 |
| F11 | Alvos abaixo de 44 pt (estimado pelo estilo): seletor do Diário, dias do agendamento, abrir progressão (cerca de 20 pt, abaixo até de 24), olho da senha no login (36 pt). No Android, botões de 44 ficam abaixo de 48 dp | `diario/index.tsx:118-128`, `day-picker.tsx:53-66`, `progression-list.tsx:68-73`, `login-form.tsx:81-87`, `button.tsx:50` | 2.5.8 AA, HARD-09 |
| F12 | Nomes e estados: "hoje" no calendário é falado como "selecionado", "Ver vídeo" e "Tentar de novo" repetidos, cartão do ciclo omite a frequência, faltam títulos semânticos | `day-cell.tsx:26,32`, `video-links.tsx:89`, `training-view.tsx:146`, `cycle-list.tsx:80`, `home-screen.tsx:41`, `day-detail.tsx:90`, `login-form.tsx` | 2.4.6 AA, 4.1.2 A, 1.3.1 A |
| F13 | Vídeo do YouTube sem garantia de legenda e sem orientação a quem escolhe o vídeo | `features/training/components/video-player.tsx:23` | 1.2.2 A |

### Baixo

| ID | Problema | Onde | Critério |
| -- | -------- | ---- | -------- |
| F14 | Rolagem animada do pager ignora "Reduzir movimento" | `app/training/[date].tsx:52` | 2.3.3 AAA, HIG |
| F15 | Idioma pt-BR não declarado na configuração. Efeito na voz do leitor com aparelho em outro idioma: não verificado | `app.json` | 3.1.1 A |
| F16 | Atualizar dados recentes só por "puxar" | `home-screen.tsx:40`, `evolution-screen.tsx:134` | 2.5.7 AA, HIG |
| F17 | "FC", "S/FC", "Z0" sem explicação, ponto e visto do calendário sem legenda | `zone-chip.tsx:15`, `heart-rate-block.tsx:24-25`, `day-cell.tsx` | Linguagem simples (`CLAUDE.md`) |
| F18 | "Cancelar" desabilitado parece habilitado, números do eixo são lidos soltos, progresso lido duas vezes, texto secundário a 4,34:1 na linha pressionada | `components/ui/cancel-button.tsx`, `stacked-bars.tsx:80-95`, `progress-bar.tsx:16`, `body-view.tsx:203` | 1.3.1, 1.4.3 |

## 4. Contraste dos tokens (claro / escuro)

Calculado pela fórmula da WCAG sobre `theme/tokens.ts`. Texto pede 4,5:1, ícones, contornos e barras pedem 3:1. [Controles desabilitados são isentos](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) (a opacidade 0,4 e 0,6 baixa até 1,7:1).

| Par | `surface` | `background` | `surfaceMuted` |
| --- | --------- | ------------ | -------------- |
| `text` | 17,85 / 15,83 | 17,06 / 17,09 | 16,30 / 14,28 |
| `textMuted` | 4,76 / 6,76 | 4,55 / 7,30 | **4,34** / 6,10 |
| `primary` | 5,17 / 4,71 | 4,94 / 5,09 | 4,72 / **4,25** |
| `primaryAccent` (linha) | 5,38 / 4,38 | 5,14 / 4,73 | 4,91 / 3,95 |
| `success` | 5,02 / 7,61 | 4,79 / 8,22 | 4,58 / 6,87 |
| `warning` | 5,02 / 8,07 | 4,80 / 8,72 | 4,58 / 7,28 |
| `danger` | 4,83 / 4,61 | 4,62 / 4,98 | **4,41** / **4,16** |
| `border` (contorno) | **1,23** / **1,32** | **1,18** / **1,42** | **1,13** / **1,19** |
| `zone0` | **2,56** / 3,64 | **2,45** / 3,93 | **2,34** / 3,29 |
| `zone1` | **2,77** / 8,09 | **2,65** / 8,74 | **2,53** / 7,30 |
| `zone2` | 3,30 / 9,95 | 3,15 / 10,74 | 3,01 / 8,98 |
| `zone3` | **2,94** / 11,32 | **2,81** / 12,23 | **2,68** / 10,22 |
| `zone4` | 3,56 / 7,66 | 3,40 / 8,27 | 3,25 / 6,91 |
| `zone5` | 4,83 / 6,27 | 4,62 / 6,77 | 4,41 / 5,66 |

Sobre fundos coloridos: `onPrimary` em `primary` 5,17 / **3,68**, em `success` 5,02 / **2,28**. Segmentos de zonas vizinhas entre si: 1,08 a 2,22. `danger` em `surfaceMuted` e `primary` escuro em `surfaceMuted` não têm uso atual como texto.

**Ajustes sugeridos (calculados, a validar na identidade visual):**

- `onPrimary` escuro `#0B1220`: 5,09 no azul, 8,22 no verde, 4,98 no vermelho;
- novo token `borderStrong` `#64748B` para contornos de controles: 4,76 claro e 3,64 escuro sobre `surface`;
- `zone0` claro `#64748B` (4,76), `zone1` `#0284C7` (4,10), `zone3` `#A16207` (4,92).

## 5. Plano de tarefas

Uma fatia e um commit por tarefa, na ordem. Toda tarefa termina com typecheck, lint e testes. As mudanças de tela repetem o trecho correspondente do roteiro (seção 7) nas duas plataformas.

| ID | Tarefa (achados) | Pronto quando | Como testar |
| -- | ---------------- | ------------- | ----------- |
| T00 | Linha de base em aparelho | Roteiro rodado antes de qualquer mudança, F01, F02, F03 e F06 confirmados ou corrigidos aqui | Seção 7 em um iPhone e um Android |
| T01 | ✅ Tokens de contraste (F05, F04, F09) | Ajustes da seção 4 em `tokens.ts` | Teste automático de contraste, olhar os dois temas |
| T02 | ✅ Caixa de série e campos visíveis (F04) | Número da série dentro da caixa, contorno com `borderStrong` | Jest: texto e estilo. Aparelho sob luz forte |
| T03 | ✅ Mensagem de estado única (F01), em `components/ui/status-message.tsx` | Um componente em `components/ui` anuncia no iOS ([`announceForAccessibility`](https://reactnative.dev/docs/accessibilityinfo)) e usa região viva no Android, sempre montada. `useAnnounce` sai de `features/garmin`. Todos os pontos de F01 e o Perfil o usam | Jest nas duas plataformas, TalkBack e VoiceOver em login errado, salvar, remover, enviar |
| T04 | ✅ Descanso falado sem repetição (F03) | Anuncia só início (com a duração) e fim. O contador fica legível ao focar | Jest com relógio falso: 2 anúncios por descanso |
| T05 | ✅ Foco no treino (F02) | Após concluir, foco no nome do próximo exercício (`sendAccessibilityEvent` com `focus`). Páginas fora de vista escondidas do leitor. "Treino concluído" anunciado | Jest: props das páginas. Aparelho: concluir 2 exercícios sem olhar |
| T06 | ✅ Confirmar "Descartar" (F07) | Alerta diz o exercício e que as cargas serão apagadas, botão com estilo destrutivo | Jest: nada some antes de confirmar |
| T07 | ✅ Alvos de toque (F11) | 44 pt no iOS e 48 dp no Android por um token. Colunas estreitas e células do calendário em 320 pt registradas como exceção, com pelo menos 24. No gráfico semanal de 90 dias as colunas ficam menores e as setas de semana são o controle equivalente | Jest: estilo declarado. [Scanner de Acessibilidade](https://developer.android.com/guide/topics/ui/accessibility/apps) no Android |
| T08 | ✅ Nomes, estados e títulos (F12, F18) | "hoje" no nome do dia, nomes únicos, títulos com `header`, eixo escondido do leitor | Jest com `getByRole` e nome |
| T09 | ✅ Fonte grande no treino (F06) | Cabeçalho e navegação rolam junto ou empilham em fonte grande, botões lado a lado quebram ou empilham | Aparelho pequeno, fonte máxima, sem e com aviso offline |
| T10 | ✅ Fonte grande no resto (F06) | Saudação sem corte, calendário legível ou em lista, círculos e gráficos crescem, seletores sem quebrar palavra | Captura de cada tela em 100% e 200% |
| T11 | ✅ Formulários (F10) | Erro no `accessibilityHint` do campo, foco no primeiro erro e no título ao abrir, data DD/MM/AAAA com máscara (mesmo padrão do Perfil) | Jest e leitor de tela em "Registrar medição" |
| T12 | ✅ Gráficos sem depender de cor (F09) | Legenda mostra traço cheio e tracejado, segmentos separados por 2 pt, zona identificada por número | Jest e escala de cinza do aparelho |
| T13 | Orientação (F08) | Decisão registrada (`AD-NNN`): liberar paisagem ou justificar por que retrato é essencial. Se liberar, telas rolam e o pager se realinha ao girar | Girar em cada tela, com treino em andamento |
| T14 | Orientação no README, revisão dos 3 exercícios pendente. Vídeo e instrução (F13) | Orientação ao treinador para vídeos legendados em português, e confirmação de que as instruções escritas bastam sem o vídeo | Revisar 3 exercícios reais sem som e sem imagem |
| T15 | ✅ Acabamentos (F14 a F18) | Sem animação com Reduzir movimento, idioma pt-BR declarado, ação "Atualizar" para leitor de tela, siglas explicadas, "Cancelar" desabilitado distinto | Jest e roteiro |

Se o tempo for curto, T01 a T06 removem as barreiras de maior impacto. T07 a T12 fecham HARD-06 a HARD-09. A aba Perfil entra em todas as verificações quando estiver pronta.

## 6. Verificações automáticas (Jest e React Native Testing Library)

1. **Contraste** (`tests/ui/contrast.test.ts`): lista os pares da seção 4 realmente usados, com limite 4,5 ou 3, nos dois temas. Falha se um token mudar para pior. Não depende de renderização.
2. **Auditoria por tela** (`tests/support/a11y.ts`): em cada teste de rota, todo elemento tocável tem papel e [nome acessível](https://oss.callstack.com/react-native-testing-library/docs/api/jest-matchers), nomes não se repetem na mesma tela e o estilo declara o tamanho mínimo (ou `hitSlop`).
3. **Estados**: `toBeChecked`, `toBeSelected`, `toBeExpanded`, `toBeBusy`, `toBeDisabled`.
4. **Anúncios**: espiar `AccessibilityInfo.announceForAccessibility` no iOS e conferir `accessibilityLiveRegion` no Android, só após a confirmação do servidor quando houver.
5. **Guarda de fonte**: um teste lê `src/` e falha com `numberOfLines`, `allowFontScaling={false}` ou `maxFontSizeMultiplier` fora de uma lista justificada (hoje, só o eixo de `stacked-bars.tsx`).

Limite: o Jest não mede layout, ordem de foco nem fala. Isso é do roteiro manual.

## 7. Roteiro manual

Use uma conta de teste, nunca dados reais de aluno. Anote aparelho, versão, passo, "passou" ou "falhou" e uma frase do que viu. Os nomes dos menus podem variar um pouco entre versões.

### Como ligar

| Recurso | iPhone | Android |
| ------- | ------ | ------- |
| Leitor de tela | Ajustes > Acessibilidade > VoiceOver. Antes, em Atalho de Acessibilidade, escolha VoiceOver para ligar e desligar com três cliques no botão lateral | Configurações > Acessibilidade > TalkBack. Atalho: segurar os dois botões de volume |
| Gestos | Deslizar para a direita: próximo item. Dois toques: ativar. Três dedos: rolar | Deslizar para a direita: próximo item. Dois toques: ativar. Dois dedos: rolar |
| Fonte grande | Ajustes > Acessibilidade > Tela e Tamanho do Texto > Texto Maior, ligar tamanhos maiores e ir a 200% ou mais | Configurações > Acessibilidade > Tamanho da tela e texto, [fonte no máximo](https://developer.android.com/about/versions/14/features#non-linear-font-scaling) |
| Tema escuro | Ajustes > Tela e Brilho > Escuro | Configurações > Tela > Tema escuro |

### A. Com leitor de tela, sem olhar a tela

| # | Faça | Passa se |
| - | ---- | -------- |
| 1 | Entrar com a senha errada, depois com a certa | O erro é falado sozinho, cada campo diz o que é |
| 2 | Na Início, percorrer tudo | Saudação, treino de hoje e dias da semana fazem sentido em voz alta |
| 3 | Abrir o treino, mudar a carga, marcar uma série | Ouve a carga, "marcada" e o início do descanso, sem contagem a cada segundo |
| 4 | Esperar o descanso acabar | O fim é falado |
| 5 | Concluir o exercício | Ouve o resultado do envio e já está no próximo exercício |
| 6 | No Diário, achar hoje e abrir o dia | O dia é dito como "hoje", com treino e situação |
| 7 | Na Evolução, ler os gráficos e registrar uma medição com peso inválido, depois válido | Cada gráfico tem resumo, o erro e o sucesso são falados |
| 8 | Em Treinos, agendar e remover um agendamento | A confirmação diz a data, o resultado é falado |
| 9 | No relógio e no Perfil, abrir, alterar e cancelar | Todo botão tem nome claro, o foco não se perde |
| 10 | Abrir um vídeo e fechar | Dá para tocar, pausar e sair do vídeo |
| 11 | Desligar a internet, concluir um exercício, religar | Ouve que está pendente e depois que foi salvo |

### B. Fonte grande (de preferência no menor aparelho)

Repita os passos 1 a 10 olhando a tela. Passa se nada é cortado ou sobreposto, nenhuma palavra quebra no meio, todo botão é alcançável rolando e o exercício continua visível durante o treino.

### C. Tema escuro e cor

Repita em tema escuro, de preferência com brilho alto. Passa se todo texto e toda caixa de série são visíveis. Ligue a escala de cinza (nos ajustes de acessibilidade ou de cor) e confira se ainda dá para saber: série marcada, dia concluído ou perdido, qual linha do gráfico é qual e qual a zona.

### D. Toque, movimento e rotação

- Usar o treino com uma só mão e o polegar: nenhum toque cai no botão vizinho;
- ligar "Reduzir movimento" (iOS) ou "Remover animações" (Android): a troca de exercício não desliza;
- girar o aparelho em um suporte (após T13);
- no Android, o voltar do sistema fecha formulário ou diálogo antes de sair da tela.

## 8. Propostas para HARD-06 a HARD-09 (não aplicadas em `spec.md`)

| ID | Redação proposta |
| -- | ---------------- |
| HARD-06 | WHILE a fonte do sistema está em 200% ou no máximo menor que o aparelho ofereça acima disso the system SHALL, em todas as telas (login, abas, dia do Diário, treino, relógio e Perfil), manter o texto sem corte nem sobreposição e toda ação alcançável por rolagem, com texto em tamanho pleno equivalente a todo texto de gráfico limitado |
| HARD-07 | WHILE o leitor de tela está ativo the system SHALL dar a cada ação nome único, papel e estado, anunciar o resultado de salvar, remover, sincronizar, enviar e os erros, levar o foco ao conteúdo novo quando a tela mudar sozinha e não repetir contagens a cada segundo |
| HARD-08 | The system SHALL manter, nos dois temas, 4,5:1 em texto (3:1 em texto grande), 3:1 no que é necessário para identificar controles, estados e gráficos sem equivalente em texto, e nunca informar só por cor. Controles desabilitados são exceção |
| HARD-09 | The system SHALL dar a toda ação um alvo de pelo menos 44×44 pt no iOS e 48×48 dp no Android, contando a área estendida. Onde a grade não permitir, pelo menos 24×24 com espaçamento ou controle equivalente |

Critérios novos sugeridos:

- HARD-15: o app funciona em retrato e paisagem, salvo decisão registrada;
- HARD-16: toda ação que apaga algo digitado pede confirmação que diz o que será perdido;
- HARD-17: com redução de movimento ligada, o app não anima a troca de conteúdo;
- HARD-18: o gate de testes cobre contraste dos tokens, nomes e papéis e anúncios (seção 6).

## 9. Ideias já registradas e onde entram

| Origem | Ideia | Tarefa |
| ------ | ----- | ------ |
| `STATE.md` (handoffs) e `evolution-clarity/validation.md` | Anunciar resultados e troca de semana no iOS | T03 |
| Idem | Seletor de data no lugar de AAAA-MM-DD (um seletor nativo exige dependência nova, decidir no desenho) | T11 |
| Idem | Contraste de `zone0` e de `onPrimary` no escuro | T01 |
| `evolution-clarity/validation.md` | Legenda tracejada só por cor, texto SVG fixo | T12, T10 |
| Idem | "Cancelar" desabilitado igual ao habilitado | T15 |
| Idem | Avisar antes de descartar edição alterada | T06 (estender aos formulários) |
| `garmin-connection/validation.md` | VoiceOver, TalkBack e fonte grande sem teste, três testes de acessibilidade ausentes | T00, T03 |
| `diary-unschedule/validation.md` | Motivos de bloqueio são texto sem papel | Manter, aparecem junto com a tela |
| `diary-history` e `training-adjustments` | `warning` claro abaixo de 4,5:1 | Já corrigido no token atual (5,02) |
| `STATE.md` | Autopreenchimento da senha Garmin | Fora deste plano. Manter a colagem liberada (3.3.8) |

Depois das tarefas, um teste curto com 3 a 5 alunos, incluindo ao menos uma pessoa que use leitor de tela ou fonte grande no dia a dia, vale mais que outra rodada de auditoria.
