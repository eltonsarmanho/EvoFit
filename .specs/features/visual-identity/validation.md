# visual-identity: validação independente

**Result**: PASS

**Verificador**: independente (autor diferente do verificador), 2026-12-11, sobre os commits d0f6ca1, 43677a1 e dd8329e. Nada foi alterado em `src/` ou `tests/`, nada foi commitado e nada foi enviado ao GitHub.

**Rodada 1**: o Verificador independente reprovou por BRAND-06 e a rodada 2 abaixo registra as correções do autor.

**Resumo da rodada 1**: BRAND-01 a BRAND-05 estão implementados e conferidos contra o design system. BRAND-06 não é cumprido ao pé da letra: a barra de abas e o botão "Voltar" do cabeçalho ainda usam `primary` como texto e marca sobre `surface` no tema escuro (2,91:1). A correção é de uma linha cada. Fora isso, o escopo foi respeitado (só cor, fonte e logo) e a suíte inteira passa (3125 testes). O sensor de discriminação achou 17 de 45 mutantes sobreviventes, a maioria no logo e no uso de `link` no tema escuro.

## Escopo: nenhum componente mudou de comportamento

Li o diff completo de `src/` (commits 43677a1 e dd8329e). Além de `fontFamily` no lugar de `fontWeight` e `link`/`onSuccess` no lugar de `primary`/`onPrimary`, há só três coisas, todas permitidas:

- `src/app/_layout.tsx:2,23-24` carrega as fontes com `useFonts` e segura a abertura.
- `src/components/brand/app-logo.tsx` (novo) entra em `login-form.tsx:42` e `home-screen.tsx:56`.
- `typography` ganhou `lineHeight` e o `caption` foi de 13 para 12 (escala aprovada na spec).

Nenhuma lógica, estado, rota, acessibilidade ou layout foi tocado, exceto o que vem junto do logo (a imagem antiga de 96 por 126 saiu do login).

## Evidência por critério

| ID | Resultado | Evidência |
| -- | --------- | --------- |
| BRAND-01 | Atendido | Conferi hex a hex `src/theme/tokens.ts:8-55` contra `design/EvoFit-design-system.md` seção 6.2 (linhas 183-209). Todos os valores de fundo, cartão, hover, linha, linha forte, texto, texto secundário, `primary`, `link`, `onPrimary`, aviso, erro e ciano batem nos dois temas. Os dois desvios são os declarados na spec: `success` claro `#04744F` (tokens.ts:25) e `zone2` claro `#15803D` (tokens.ts:28). Teste: `tests/ui/design-system.test.tsx:20-37` (valores e mesmos nomes nos dois temas). |
| BRAND-02 | Atendido | Escala mobile da seção 7 (linhas 266-278) em `tokens.ts:72-77`: `title` 28/34 e `heading` 20/26 em Exo 2 700, `body` 16/24 em Inter 400, `caption` 12/16 em Inter 500. Destaque é `fonts.textSemibold` (Inter 600). Nenhum `fontWeight` em `src/` (grep vazio). Testes: `design-system.test.tsx:40-62`. |
| BRAND-03 | Atendido | `_layout.tsx:24` mantém a abertura enquanto carrega e libera se a fonte falha. `src/theme/fonts.ts` importa só os quatro arquivos. Testes: `tests/routes/root-layout.test.tsx:114-140` e `design-system.test.tsx:47-62`. |
| BRAND-04 | Atendido no código e nos arquivos, fraco nos testes | Abri os quatro PNG sobre `noite` e branco: fundo transparente (cantos com alfa 0), sem caixa preta nem branca, variante escura em branco e azul, clara em escuro e azul. `app-logo.tsx:16-26` escolhe o arquivo pelo tema, tem 112 por 24 alinhado à esquerda, 240 por 77 centralizado e nome "EvoFit" para o leitor de tela. Os testes (`design-system.test.tsx:65-100`) só provam que os quatro arquivos são diferentes entre si, ver sobreviventes A01, A03 a A05, A07 e A08. |
| BRAND-05 | Atendido, com risco no Android 12 ou mais novo | `app.json` tem fundo branco e imagem clara, bloco `dark` com `#0A0D1F` e imagem escura (formato conferido em `node_modules/expo-splash-screen/plugin/src/types.ts:62-65`), fundo do ícone adaptável `#0A0D1F`. O primeiro plano adaptável ocupa 62,5% da tela (caixa 192 a 832 de 1024), dentro da zona segura de 66%. Testes: `tests/ui/brand-assets.test.ts:11-36`. Risco da abertura no Android descrito no gap 2. |
| BRAND-06 | Não atendido | `tests/ui/contrast.test.ts:20-34` passa, mas o par `primary` sobre `surface` não é testado e é usado em tela. Ver gap 1. Os demais pares testados conferem (recalculei: `link` sobre `surfaceMuted` escuro 4,58, `onSuccess` sobre `success` 10,0 escuro e 5,8 claro, `onPrimary` sobre `primary` 5,58 e 9,08). |

## Sensor de discriminação

Cópia isolada em `/tmp` (feita com `git archive`, sem tocar a árvore real nem o `.git`), 45 mutantes aplicados um a um, depois revertidos. O primeiro lote usou `--findRelatedTests`, que não alcança testes de arquivo de estrutura (`design-system.test.tsx`, `root-layout.test.tsx`). Por isso reexecutei todos os sobreviventes contra as pastas `tests/ui`, `routes`, `home`, `auth`, `evolution`, `diary`, `training`, `profile`, `garmin`, `free-training` e `settings`. Linha de base da cópia: 3125 de 3125 passam (uma primeira rodada deu falhas de tempo por carga da máquina e não se repetiu).

**Mortos (28)**: trocar hex de `primary` e `link` no escuro, de `background` e `surface` no claro, cor do texto, `success`, `onSuccess`, `zone0`, `zone2`, `primaryAccent`, `onPrimary`, `border`, chave só em um tema, tamanho do `body`, família do `caption` e do `title`, `lineHeight` do `heading`, `ready` sem fontes, `ready` sem escape de erro, `useFonts({})`, fonte 600 fora do pacote, largura do wordmark e do nexus, rótulo do logo, `fontWeight` reintroduzido no botão, cabeçalho com `primary`, abertura sem bloco `dark`, fundo do ícone adaptável antigo, fundo da abertura clara e imagem escura da abertura trocada.

**Sobreviventes (17)**:

| Mutante | Lacuna |
| ------- | ------ |
| A01 logo escolhe o tema invertido | O teste só exige 4 arquivos distintos, não o certo por tema |
| A03 nexus escuro usa o arquivo claro, A04 wordmark claro usa o escuro | idem |
| A05 wordmark sem alinhamento à esquerda | O título do teste diz "left aligned" e não confere `contentPosition` |
| A07 Início sem `<AppLogo />` | Nenhum teste de tela confere o logo no Início |
| A08 login com o wordmark em vez do nexus | O teste do login só confere o rótulo |
| W03 check da semana com `onPrimary`, W04 número da série concluída com `onPrimary` | Branco sobre o verde escuro dá 1,9:1 e nenhum teste renderiza no escuro |
| W05 `link` por `primary` na semana, W06 "Como ler", W08 e W09 séries dos gráficos, W11 selo "enviando", W12 ícone de vídeo | Em tema claro `primary` e `link` são o mesmo hex, então os testes (que rodam no claro) não distinguem |
| W07 dia de hoje do calendário sem fonte semibold | Só a semana tem teste de fonte de hoje |
| W10 rótulo do botão em Inter regular | Nenhum teste confere a família do botão |
| S05 `imageWidth` da abertura de 240 para 100 | Nenhum teste confere o tamanho da abertura |

## Lista de lacunas, da mais grave para a menos

1. **BRAND-06, texto e marcas com `primary` sobre `surface` no escuro (2,91:1, exigido 4,5:1 e 3:1).** `src/app/(tabs)/_layout.tsx:21` (`tabBarActiveTintColor`, ícone e rótulo de 12 pt da aba ativa) e `src/components/navigation/stack-header.tsx:53-54` (seta e texto "Voltar", no iOS sem tela anterior). Corrigir com `colors.link` e acrescentar o par `primary` sobre `surface` ao teste. Observação: o design system usa `primary` para o item ativo da navegação, mas a própria seção 6.3 e a spec mandam `link` em texto e marca sobre cartão.
2. **Abertura no Android 12 ou mais novo (não testável sem aparelho).** O plugin compõe a imagem em quadro quadrado de 240 dp sobre tela de 288 dp (`withAndroidSplashImages.ts:146-170`) e o sistema recorta o ícone animado num círculo de cerca de 192 dp. O logo de 240 dp de largura pode ter as pontas do "E" e do "T" cortadas. Testar em aparelho e, se cortar, reduzir `imageWidth` para 180 ou menos (no iOS a imagem pode seguir maior).
3. **Testes do logo e do uso de `link` não discriminam** (tabela de sobreviventes). Sugestão: afirmar o arquivo exato por tema e variante, o logo no Início e no login, e rodar os componentes que trocaram `primary` por `link` também no tema escuro.
4. **Outras marcas com `primary` sobre cartão no escuro (3:1 exigido, valem 2,5 a 2,9):** borda e ponto do dia no calendário (`day-cell.tsx:43,55`, 2,5 sobre `surfaceMuted` no dia de hoje), barra de progressão (`exercise-progress-list.tsx:65`), ícone do relógio (`watch-entry.tsx:20`), borda do campo de carga em foco (`single-load.tsx:65`, `pyramid-sets.tsx:44`), borda do marcador escolhido (`edit-profile-form.tsx:116`) e do cartão escolhido (`schedule-day.tsx:69`). Quase todos têm outro sinal junto (texto ou marca com `link`), exceto o ponto de treino agendado do calendário, que depende só da cor. O design system manda usar `ai-fill` para progresso.
5. **Pares ainda sem teste e abaixo do mínimo de marca:** `zone0` escuro sobre `surfaceMuted` 2,96, `borderStrong` claro sobre `surfaceMuted` 2,76, `zone4` claro sobre `surfaceMuted` 2,91 (provavelmente sem uso nessa combinação, conferir) e texto `primaryAccent` claro sobre `surfaceMuted` 4,38.
6. **Fontes que continuam do sistema:** rótulos da barra de abas (`_layout.tsx` sem `tabBarLabelStyle`), título de volta do iOS e os textos SVG dos gráficos (`line-chart.tsx:90-106` sem `fontFamily`). Efeito só visual e baixo.
7. **Gráfico de barras com `lineHeight` novo:** o rótulo do eixo X tem duas linhas de 16 pt contra `axisHeight` de 31,2 pt (`stacked-bars.tsx:67,166-181`, estoura cerca de 1 pt) e os valores do eixo Y assumem altura igual ao tamanho da fonte (`stacked-bars.tsx:91`), então ficam cerca de 2 pt abaixo da linha. Sem corte, só alinhamento.
8. **Arquivos:** `icon.png` tem fundo preto puro e não `noite`, o PNG claro do nexus tem alfa máximo 241 de 255, o monocromático do Android tem sombreado (o sistema usa só o alfa) e o arquivo escuro da abertura se chama `splash-icon.png` sem sufixo. Nada disso quebra, só confunde a manutenção.

## Ideias de UX que não consegui testar em aparelho

- Inter é mais larga que Roboto e SF. Conferir a 200% de texto as larguras fixas (`LOAD_WIDTH` 104 em `exercise-progress-list.tsx:13`, círculos da semana, botões numerados) e os rótulos longos das abas.
- `lineHeight` fixo em `TextInput` no iOS (campos de carga em `single-load.tsx` e `pyramid-sets.tsx`) pode deslocar o texto e o cursor na vertical. Conferir em aparelho.
- A abertura agora espera as fontes. Medir o tempo em aparelho fraco e, se passar de 1 s, considerar liberar o texto com a fonte do sistema.
- Verificar no Android e no iOS o nitidez do wordmark de 112 por 24 pt em telas de 2x e 3x (o arquivo tem 600 px, então é nítido até 5x).
- Dar ao ponto do calendário uma segunda pista além da cor, por exemplo o traço da legenda "treino agendado".

## Estado da árvore real

`git status --porcelain` no início e no fim: só ` M app.json` (a mudança de versão 1.0.2 do responsável, fora do escopo desta feature). Este arquivo é o único novo.

## Rodada 2 (autor)

Correções no commit `96308de` e nos testes que o seguem. G1: a barra de abas (`(tabs)/_layout.tsx`) e o "Voltar" do cabeçalho (`stack-header.tsx`) agora usam `link`. G4: a borda do campo de carga em foco, o dia de hoje e o ponto do calendário, a marca do formulário de perfil, a seleção do agendamento, o ícone do relógio, a barra de progressão por exercício e a cor do seletor de data também usam `link`. Só ficam com `primary` os fundos, os botões, o segmento selecionado e os indicadores de carregamento sobre o fundo da tela (3,4:1), e um teste varre `src` e recusa qualquer outro uso de `colors.primary`. G2: `imageWidth` da abertura foi de 240 para 180 e segue sem teste em aparelho (o corte do Android 12 só se vê num aparelho). G3: testes novos para o arquivo do logo por tema e variante, o alinhamento à esquerda das letras, o logo no Início e o logo com "NEXUS" no login, `link` e `onSuccess` por renderização e por varredura. G5: o contraste de `link` sobre `surfaceMuted` entrou no teste de contraste (os pares de zona sobre `surfaceMuted` não são usados nas telas). G6: a fonte Inter foi aplicada nos rótulos das abas, no título de voltar do iOS e nos textos dos gráficos de linha, e o eixo do gráfico de barras usa a altura de linha nova. G7: o ícone com fundo preto é o arquivo entregue e a abertura escura se chama `splash-icon.png`, sem mudança.

Dos 12 mutantes reinjetados pelo autor (logo trocado por tema, logo fora do Início, logo sem "NEXUS" no login, `link` trocado por `primary` em quatro lugares, `onSuccess`, alinhamento, largura da abertura, trava de fontes e fonte do subtítulo), todos reprovam algum teste. Não houve nova rodada do Verificador independente. O gate completo passou. Ficam como ideias para aparelho: corte da abertura no Android 12, largura da Inter a 200% de fonte, `TextInput` com `lineHeight` fixo no iOS, tempo de espera pelas fontes e uma segunda pista além da cor no ponto do calendário.
