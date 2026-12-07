# evolution-clarity Validation

## Validation: evolution-clarity - PASS (rodada final de 2026-12-07: R05 e R15 mortos, teste em aparelho incompleto)

**Verdict**: PASS-WITH-GAPS (terceira e última rodada)
**Data**: 2026-12-06
**Spec**: `.specs/features/evolution-clarity/spec.md` (ECL-01..15, texto atual, com a emenda da assunção 40)
**Faixa do diff**: `041a338..670c809` (G1 a G4, a formatação e a pontuação do responsável, a regra de ponto e vírgula no `CLAUDE.md`). A evidência da rodada 2 foi reaproveitada onde o arquivo não mudou.
**Verifier**: sub-agente independente (autor != verificador). Sensor em `git worktree` descartável, já removido, sem `git stash`. O `git status --porcelain` do repositório real estava vazio ao começar. Ao terminar apareceu `.specs/features/garmin-connection/` (não rastreado), criado por outra origem durante a verificação. Não foi tocado nem avaliado.

Veredito em uma linha: os 15 ACs têm evidência e o gate está verde (6 de 6 execuções completas), as lacunas 1 a 4 da rodada 2 fecharam e 16 de 19 mutantes novos morreram. Restam dois testes novos que falham de forma intermitente com o código correto (25% das execuções do arquivo isolado), um ícone de status sem asserção e uma janela de 404 sem teste. Nenhum deles muda o comportamento verificado.

**ACs**: 15 de 15 com evidência e resultado esperado igual ao do spec (ECL-03, 12 e 13 passaram de GAP ou PASS parcial para PASS). Nenhuma lacuna de precisão do spec.
**Sensor**: 19 mutantes novos, 16 mortos, 3 sobreviventes (R05, R13, R15). Os 34 da rodada 2 seguem como histórico, e os sobreviventes N21, N22, N23 e N28 agora têm mutante equivalente morto (R17, R18, R19, R03).
**Gate**: `npm run typecheck && npm run lint && npm test` verde. 141 suítes, 2438 testes, nenhum pulado (rodada 2: 2428, antes da feature: 2266). Cinco execuções completas extras no worktree também verdes.
**Teste do responsável (UAT relatado)**: iPhone, em 2026-12-06. Visualizações novas, salvar e excluir uma medição: tudo certo. Android, offline e leitor de tela não foram relatados.

---

## Tasks

T1 a T9, F1 a F9 e G1 a G4 marcadas `Done`, um commit por task (`299adae`, `803f721`, `c20f6de`, `ff70a25`). A lacuna dos ícones de status na tela ficou aberta de propósito em `tasks.md` e continua aberta (R13, R15).

---

## Critérios de aceite (evidência ou zero)

Caminhos: `copy` = `tests/evolution/copy-domain.test.ts`, `tv` = `tests/evolution/training-view.test.tsx`, `sb` = `tests/ui/stacked-bars.test.tsx`, `lc` = `tests/ui/line-chart.test.tsx`, `cs` = `tests/ui/chart-scale.test.ts`, `dom` = `tests/evolution/body-edit-domain.test.ts`, `bv` = `tests/evolution/body-view.test.tsx`, `form` = `tests/evolution/measurement-form.test.tsx`, `hook` = `tests/evolution/use-update-delete-measurement.test.tsx`, `rota` = `tests/routes/evolucao.test.tsx`. Os números de linha de `copy`, `tv`, `hook` e `rota` são os de `670c809` (mudaram por causa da formatação).

| AC | Resultado esperado pelo spec | Evidência (arquivo:linha e asserção) | Situação |
| -- | ---------------------------- | ------------------------------------ | -------- |
| ECL-01 | Título, subtítulo, legendas, 3 marcas inteiras, unidade | `tests/evolution/training-view.test.tsx:703` títulos e subtítulos, `:728` `expect(unit.props.content).toBe("pontos de esforço")`, `:194-195` legendas, `tests/ui/line-chart.test.tsx:108` marcas `['0','10','20']` | PASS |
| ECL-02 | Status até 7 dias com ícone, título, frase, data, razão com duas casas, cor e orientação (fora `high`). Depois disso "Sem treinos recentes". Sem "Risco alto" nem "ACWR" | `tests/evolution/copy-domain.test.ts:96` `expect(ratioText(1.46)).toBe("1,46× o seu habitual")`, `:72-73` `expect(statusCopy(status).icon).toBe(icon)` para os cinco status, `tv:193` `expect(ADVICE_TEXT).toBe("Orientação geral: fale com seu treinador.")`, `tv:302` `status === "high" ? 0 : 1`, `tv:311` estado neutro e `tv:331` `palette.light.textMuted`, `tv:334` 7 dias exatos, `tv:700` termos proibidos, `tv:746-755` ícone ao lado do título | PASS. O ícone de "Sem treinos recentes" (`pause`) e o glifo desenhado na tela não são afirmados (R13, R15) |
| ECL-03 | "Como ler" recolhido com `expanded`. Pontos, duas linhas, até o último treino, primeiras semanas, faixas, sentido de "Ainda sem referência" e "Sem treinos recentes", o que cada status sugere, limite entre faixas | `tests/ui/how-to-read.test.tsx:17` `expanded` falso e `:27` verdadeiro, `tv:778` `expanded).toBe(false)`, `copy:135-149` termos, faixas e status, `copy:152-161` uma asserção por sentença (`LOAD_HELP` contém "Ritmo equilibrado: de 0,8× a 1,3×, pode seguir como planejado." e as demais sugestões, o sentido de "Ainda sem referência" e a frase do limite), `copy:165-172` até o último treino e primeiras semanas | PASS. Matou R07 a R12 |
| ECL-04 | "Zona N · {nome}", subtítulo, "sessões", definição, seis faixas, nomes técnicos, avisos | `copy:164-207` definição, faixas, nomes técnicos e aviso de musculação, `tv:198` subtítulo | PASS |
| ECL-05 | Título, subtítulo, 3 marcas `0, passo, 2×passo`, unidade, "semana de dd/mm", sem números nas barras, passos 1, 2, 2,5, 3, 4, 5, 10 | `cs:74` e `cs:83` varredura de 0 a 5000, `src/components/charts/scale.ts:37` `HALF_STEPS = [1, 2, 2.5, 3, 4, 5, 10]`, `sb:61`, `:68`, `:76`, `:179`, `tv:715` e `tv:724` | PASS. A assunção 40 agora lista 3 e 4 (G4) |
| ECL-06 | Seleção, `selected`, cartão, linhas por zona, "em andamento", mais recente, semanas vazias até hoje (cópia: até o dia dela) | `tv:814` `getByText("(semana em andamento)")`, `tv:818` e `:835-838` `accessibilityState.selected`, `tv:832` `"Zona 3 · Moderada: 120 pontos"`, `tv:893-935` `columns()` e `NO_WORKOUT`, `sb:146`, `tests/evolution/charts-domain.test.ts:154` | PASS |
| ECL-07 | Rótulos com termo completo e unidade, legenda em texto | `tv:222` `"Semana de 30/11: 12 pontos de esforço. Zona 2 · Leve: 12 pontos de esforço"`, `tv:945`, `sb:119`, `:127` | PASS |
| ECL-08 | Linha é botão "Editar medição de {data}". Formulário preenchido e três ações | `bv:123`, `:137`, `form:300`, `rota:384` | PASS |
| ECL-09 | Regras de EVO-13 e salvar desabilitado sem mudança | `form:313`, `:324`, `dom:78`, `:108` | PASS |
| ECL-10 | Um `PUT` só com o alterado, `null`, `bmi: null`. Mensagem após o 2xx sem esperar a recarga | `form:335` `toHaveBeenCalledWith(9, { weight: 71.5, bmi: null, waist_circumference: null })`, `hook:132-137` e `hook:137` (mensagem com a recarga ainda rodando) | PASS |
| ECL-11 | Alerta com texto e botões exatos, `cancelable`. Cancelar não chama | `form:358` | PASS |
| ECL-12 | Um `DELETE`, `loading`, toque duplo ignorado. A medição some no 2xx mesmo que a recarga falhe e uma leitura antiga não a traz de volta | `form:386`, `hook:294` toque duplo, `hook:159` recarga que falha mostra a mudança, `hook:208-209` leitura antiga não chega à tela nem à cópia (`expect(...).not.toEqual(before.measurements)`, `getResponse(...)).toBeNull()`), `hook:237-238` leitura que chega enquanto a cópia é apagada, `rota:405` | PASS. Matou R01, R02, R03, R04 e R06. Ver a lacuna 1 sobre a intermitência |
| ECL-13 | Offline desabilita com o texto. A falha mantém o formulário. Nada fecha ou troca o formulário durante a chamada. Seletor liberado depois | `form:406`, `:418`, `hook:312`, `rota:541-544` seletor `[true, true]`, "Cancelar" e "Salvar alterações" desabilitados, `rota:402` `expect(tabsDisabled()).toEqual([false, false])` depois do sucesso, `rota:562` | PASS. Matou R17, R18 e R19 |
| ECL-14 | 404 com mensagem e recarga. 422 com mensagem e formulário | `hook:258` (404), `form:440`, `rota:424` | PASS |
| ECL-15 | Nada em fila, SQLite, logs, chaves ou rota. Cópia apagada, e não regravada por leitura antiga | `hook:325`, `hook:152` cópia apagada, `hook:209`, `:238`, `:255` cópia nula depois da leitura antiga (inclui o 404), `rota:484`, `tests/api/body-composition-endpoints.test.ts:184` | PASS |

## Casos de borda do spec

Todos como na rodada 2: medição some do histórico (`form:450`, `rota:437`, negativa `rota:451`), semana selecionada some (`tv:950`), só a semana atual (`tv:877`), única semana anterior (`tv:897`), nenhum ponto (`tv:387`, `:404`), zona sem pontos (`copy:256`), registro limpo depois de edição (`rota:498`), campos da web intactos (`dom:68`). PASS em todos.

---

## Lacunas das rodadas anteriores

| # | Lacuna | Situação |
| - | ------ | -------- |
| 1 | "Como ler" incompleto (rodada 2, lacuna 1) | Fechada (G1). R07 a R12 mortos |
| 2 | Medição excluída voltava por leitura antiga (lacuna 2) | Fechada no código (G2): `src/features/training/queries.ts:80` ignora a gravação de leitura cancelada e `src/features/evolution/use-measurement-action.ts:53` cancela a leitura antes de ajustar a lista, inclusive no 404. R01 a R04 mortos. Resta o teste intermitente (lacuna 1 abaixo) |
| 3 | Travas do envio sem teste (lacuna 3) | Fechada (G3). R17, R18 e R19 mortos |
| 4 | Passo do eixo fora da assunção 40 (lacuna 4) | Fechada (G4). Spec e código iguais |
| 5 | Sobreviventes N05 a N07 (ícones) | **Aberta**: R13 e R15 |
| 6 | Campos derivados velhos no servidor | Aberta de propósito (backend, assunção 58) |

---

## Asserções de testes alteradas ou removidas (`041a338..670c809`)

Comparado com o texto normalizado (aspas, espaços e vírgula final removidos) para separar a reformatação do responsável do que mudou de fato.

| Mudança | Julgamento |
| ------- | ---------- |
| `tv`: só `ADVICE_TEXT` de ";" para ":" e a formatação | Exigido por ECL-02 e pela regra de pontuação. Nada enfraquecido |
| `copy`: "Treinos de musculação..." com maiúscula (o ponto e vírgula virou ponto). Acrescentados o teste dos cinco ícones (`copy:72`) e o das sentenças da ajuda (`copy:152`) | Mais forte |
| `hook`: o teste "a reload that was already running cannot bring the old list back" foi dividido em três. Saiu a espera por `isError`, entraram `getResponse(...)).toBeNull()` e o caso do 404 | Equivalente ou mais forte. A cópia nula só é possível se a leitura antiga foi descartada e a recarga não tinha de onde ler. Ver a lacuna 1 sobre a leitura da tela |
| `rota`: "Salvar alterações" passa a ter um campo alterado antes da exclusão, e entram as asserções de "Cancelar", "Salvar alterações" e do seletor liberado | Mais forte |
| Contagem de testes | 2428 para 2438, nenhum removido sem substituto |

---

## Sensor de discriminação

Profundidade ampliada (a feature apaga dados do aluno). Cada mutante rodou `tests/evolution`, `tests/ui`, `tests/routes/evolucao.test.tsx` e `tests/api/body-composition-endpoints.test.ts` (455 testes, linha de base verde) em `git worktree` descartável com `node_modules` ligado por link. Os resultados de R01 a R06 foram refeitos com a asserção da lacuna 1 corrigida na cópia, porque a intermitência mascarava quem matou o quê.

| # | Arquivo:linha | Falha injetada | Resultado |
| - | ------------- | -------------- | --------- |
| R01 | `src/features/training/queries.ts:80` | Leitura cancelada volta a gravar a cópia | morto (`hook:241` e os de `hook:194`, `:212`) |
| R02 | `src/features/evolution/queries.ts:74` | A leitura do histórico não recebe o `signal` | morto |
| R03 | `src/features/evolution/use-measurement-action.ts:53` | Sem `cancelQueries` | morto (`hook:212`, edição e exclusão) |
| R04 | `src/features/evolution/use-measurement-action.ts:53` | Cancela só depois de apagar a cópia | morto (`hook:212`) |
| R05 | `src/features/evolution/use-measurement-action.ts:53` | Sem cancelar no caminho do 404 | **sobreviveu** |
| R06 | `src/features/evolution/use-measurement-action.ts:54` | A exclusão não ajusta a lista na tela | morto (`hook:159`) |
| R07 | `src/features/evolution/domain/copy.ts:120` | Ajuda sem a sugestão de "Ritmo equilibrado" | morto (`copy:152`) |
| R08 | `src/features/evolution/domain/copy.ts:120` | Ajuda sem "pode retomar aos poucos" | morto |
| R09 | `src/features/evolution/domain/copy.ts:120` | Ajuda sem "evite aumentar mais por enquanto" | morto |
| R10 | `src/features/evolution/domain/copy.ts:120` | Ajuda sem "considere aliviar" | morto |
| R11 | `src/features/evolution/domain/copy.ts:121` | Ajuda sem a frase do limite entre faixas | morto |
| R12 | `src/features/evolution/domain/copy.ts:122` | Ajuda sem o sentido de "Ainda sem referência" | morto |
| R13 | `src/features/evolution/domain/copy.ts:61` | "Sem treinos recentes" com o ícone `check` | **sobreviveu** |
| R14 | `src/features/evolution/domain/copy.ts:40` | `high` com o ícone `check` | morto (`copy:72`, `copy:76`) |
| R15 | `src/features/evolution/components/training-view.tsx:345` | `high` desenha o glifo de confirmação na tela | **sobreviveu** |
| R16 | `src/features/evolution/components/training-view.tsx:62` | Orientação volta com ponto e vírgula | morto (`tv:193`) |
| R17 | `src/features/evolution/components/measurement-form.tsx:189` | "Cancelar" livre durante registrar | morto (`rota:541`) |
| R18 | `src/features/evolution/components/measurement-form.tsx:126` | Estado ocupado não liberado ao desmontar | morto (`rota:402`) |
| R19 | `src/features/evolution/components/measurement-form.tsx:288` | "Salvar alterações" livre durante a exclusão | morto (`rota:544`) |

Isolamento: o `git status --porcelain` do repositório real não mudou por causa do sensor. A única diferença foi o diretório não rastreado do responsável mencionado no topo.

---

## Lacunas em ordem de prioridade

1. **Média - dois testes novos intermitentes com o código correto** (gate, ECL-12). `tests/evolution/use-update-delete-measurement.test.tsx:208` e `:237`. Eles leem `reader.result.current.data` logo depois de `act`, mas o TanStack notifica o observador um tique depois. Medido: 15 de 60 execuções do arquivo isolado falharam e 1 de 15 do conjunto de evolução. Nas 6 execuções completas o gate passou, mas uma execução em CI pode quebrar sem que nada tenha mudado. Em todas as falhas o cache estava certo (lista nova, `fetchStatus` ainda `fetching`) e só a tela renderizada estava velha, então o código está correto. Correção: ler `client.getQueryData(['body-composition', 'history'])` (com essa troca, 0 falhas em 60) ou esperar com `waitFor`.
2. **Baixa - ícone de "Sem treinos recentes" e glifo na tela sem asserção** (ECL-02, assunção 52 "ícone próprio"). R13 (`copy.ts:61`) e R15 (`training-view.tsx:345`). `copy:72` cobre os cinco status do servidor, mas não `noRecentCopy`. Correção: afirmar `noRecentCopy(...).icon` e, na tela, o glifo de cada estado (por exemplo com `testID` por ícone). `L-040` já registra essa regra.
3. **Baixa - 404 sem teste da janela** (ECL-14, ECL-15). R05. No 404 o cancelamento antes de apagar a cópia não é exigido por nenhum teste, porque a invalidação seguinte também cancela. Só importa se a leitura antiga chegar durante a exclusão da cópia. Correção: repetir `hook:212` com o `DELETE` respondendo 404. `L-039` já registra a regra.
4. **Baixa - consistência de estilo.** `copy.ts` e `training-view.tsx` passaram para aspas duplas, e o resto do `src` usa aspas simples. O `lint` não reclama. Se a troca foi intencional, vale padronizar o repositório. Se foi acidental, vale reverter.
5. **Baixa - fora desta feature.** `use-create-measurement.ts` apaga a cópia e só depois invalida. Uma leitura antiga que chegar entre as duas pode gravar a lista sem a medição nova. Não é AC desta feature. O mesmo cuidado de G2 vale lá.

---

## Qualidade do código

| Princípio | Situação |
| --------- | -------- |
| Mudança mínima e sem escopo extra (G1, G2 e a emenda do spec) | OK. `readThrough` ganhou um parâmetro opcional e a reordenação de `reload` fica num só lugar |
| Padrões do repositório (`AppApiError`, sem `useMutation`, tokens, só com conexão) | OK |
| Asserções iguais ao que o spec define | OK, inclusive a assunção 40 (G4) |
| Desvios marcados (`SPEC_DEVIATION`) | Nenhum, e nenhum necessário |
| Efeito colateral de G2 | `useBodyHistory` agora consome o `signal`. Sair da aba Corpo com a primeira leitura em andamento a cancela e ela é refeita na volta. É aceitável, mas não está dito no spec |
| Regra nova de pontuação (`CLAUDE.md`) | Sem ponto e vírgula entre frases nos textos de tela, nas mensagens de commit do diff e no `CLAUDE.md` novo. O spec antigo ainda usa ";" entre frases nos ACs (por exemplo em ECL-02 e ECL-03) e na tabela de assunções. É anterior à regra, e fica a critério do responsável emendar |
| `CLAUDE.md` descreve o que F1 a G2 mudaram | Sim, no trecho "Evolução in plain language" |

---

## Ideias de melhoria de UX (com evidência, carregadas da rodada 2 e ainda válidas)

- "Cancelar" desabilitado tem a mesma aparência do habilitado (`measurement-form.tsx:105-115`). Dar estado visual (Apple HIG, Buttons. Material 3, estados desabilitados).
- Preenchimento de semanas usa o relógio atual para dados em memória (`training-view.tsx:313-318`). Usar sempre `fetchedAt` evita afirmar "0 pontos" sobre dias não lidos quando o app volta dias depois.
- "Sem treinos recentes" vindo de uma cópia antiga não diz "até a última atualização".
- O alerta de exclusão arredonda o peso para uma casa e o formulário mostra até duas.
- A semana mais recente costuma ficar sem data no eixo (Material 3, data visualization).
- Anunciar troca de semana e resultado com `AccessibilityInfo.announceForAccessibility` (`accessibilityLiveRegion` só vale no Android).
- Avisar antes de descartar uma edição alterada (Apple HIG, Modality. Material 3, Dialogs).
- Legenda da linha tracejada só por cor (WCAG 1.4.1), texto do SVG sem acompanhar a fonte do sistema (WCAG 1.4.4), `zone0` claro sobre branco abaixo de 3:1 (WCAG 1.4.11).
- Seletor de data nativo no lugar de "AAAA-MM-DD" (Apple HIG, Pickers. Material 3, Date pickers).

## Rastreabilidade

ECL-01 a ECL-15: verificados. A tabela de `spec.md` continua em `Implementing`, e esta verificação não a alterou. Cabe ao responsável marcá-la como verificada depois de decidir sobre as lacunas 1 e 2.

## UAT interativo

Relatado pelo responsável (não conduzido por esta verificação): teste em iPhone em 2026-12-06 das visualizações novas e de salvar e excluir uma medição, tudo certo. Sem relato de Android (inclusive o voltar do sistema), offline, fonte grande, tema escuro e leitor de tela.

---

## Re-verificação independente (2026-12-07)

**Verifier**: sub-agente independente (autor != verificador), re-verificação restrita às lacunas abertas. HEAD `be1395b`. Gate na árvore real: typecheck 0, lint 0, 149 suítes e 2545 testes passaram, nenhum pulado. Mutantes em `git worktree` descartável, removido no fim. Nenhum código ou teste alterado.

| Lacuna da terceira rodada | Evidência agora | Situação |
| ------------------------- | --------------- | -------- |
| 1. Dois testes intermitentes | 60 de 60 execuções verdes de `use-update-delete-measurement.test.tsx`, 60 de 60 de `use-create-measurement.test.tsx`, 10 de 10 do conjunto de evolução | Fechada |
| 2. Ícone de "Sem treinos recentes" (R13) | `tests/evolution/copy-domain.test.ts` (`icon: 'pause'`): mutante morto | Fechada |
| 2. Glifo desenhado na tela (R15) | `high` desenhando `CircleCheck` sobrevive, e `pause` desenhando `CircleCheck` também. O `testID` `status-icon-<chave>` repete a chave do texto, não prova o glifo | **Aberta** |
| 3. Janela do 404 (R05) | sem `cancelQueries` no 404 o conjunto fica verde | **Aberta** |
| 4. Aspas duplas | `27bef5d`, texto normalizado idêntico | Fechada |
| 5. Leitura antiga após registrar | `3efeb35` com teste: retirar ou atrasar o cancelamento é morto (2 de 2) | Fechada |
| 6. Campos derivados no servidor | sem mudança, depende do backend | Aberta de propósito |

**Tarefas de teste**: (a) afirmar o componente de ícone renderizado em cada status, por exemplo com `lucide-react-native` simulado por ícone e (b) repetir o teste da leitura antiga com o `DELETE` respondendo 404. Já registradas como `L-039` e `L-040`.

**Aparelho**: só o iPhone relatado. Android (inclusive o voltar do sistema), offline, fonte grande, tema escuro e leitor de tela seguem sem relato.

**Rastreabilidade**: ECL-01 a ECL-15 marcados como `Verified` em `spec.md`.

---

## Rodada final (2026-12-07)

**Verifier**: o mesmo sub-agente independente (autor != verificador), só sobre o que restava. HEAD `09357c0`. Gate na árvore real: typecheck 0, lint 0, 149 suítes e 2557 testes passaram. Mutantes em `git worktree` descartável, removido no fim.

| Lacuna | Evidência | Situação |
| ------ | --------- | -------- |
| R15 (glifo na tela) | `09357c0`: `tests/support/named-icons.tsx` e "the glyph of each status (ECL-02)" em `training-view.test.tsx`. `high`, `pause` e `unknown` desenhando outro ícone são mortos | Fechada |
| R05 (janela do 404) | `use-update-delete-measurement.test.tsx` "on a 404, an older read that answers right after the stored copy was dropped is not stored again": morto 15 de 15 vezes | Fechada |

O arquivo do hook passou 60 de 60 vezes. A retirada do `View` em volta do ícone em `training-view.tsx` não muda comportamento nem os testes de ECL-02.

**Restam, fora do app ou com o responsável**: os campos derivados no `PUT` de composição corporal (backend, assunção do spec) e o teste em Android, offline, fonte grande, tema escuro e leitor de tela.

**Rastreabilidade**: ECL-02 passa a `Verified` sem ressalva.
