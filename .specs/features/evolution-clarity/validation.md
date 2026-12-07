# evolution-clarity Validation

## Validation: evolution-clarity - FAIL

**Verdict**: FAIL
**Data**: 2026-12-06 (segunda rodada)
**Spec**: `.specs/features/evolution-clarity/spec.md` (ECL-01..15, texto atual)
**Faixa do diff**: `05b0dd0..041a338` (`a1c898b` só altera `CLAUDE.md`); correções F1-F9 em `6a15b1a..041a338`
**Verifier**: sub-agente independente (autor != verificador). Sensor em `git worktree` descartável (removido). `git status --porcelain` do repositório real vazio antes e depois do sensor. Só este arquivo e os de lições foram escritos por esta verificação.

**Atenção, fora da faixa verificada**: depois do sensor apareceram alterações não commitadas, feitas por outra origem, em `src/features/evolution/components/training-view.tsx` e `tests/evolution/training-view.test.tsx` (quase só formatação). Entre elas `ADVICE_TEXT` passou de ";" para ":", o que contraria ECL-02 e a assunção 54. Não foram avaliadas nem revertidas; as citações `arquivo:linha` abaixo valem para o commit `041a338`.

Veredito em uma linha: o gate está verde e quase todas as lacunas da primeira rodada fecharam, mas duas frases que o spec exige no "Como ler" faltam, uma medição excluída ainda pode voltar à lista numa corrida (reproduzida), o passo do eixo não segue a assunção confirmada e 10 mutantes sobrevivem, um deles capaz de travar o seletor Treino/Corpo para sempre.

**ACs**: 13 PASS, 2 GAP (ECL-03, ECL-12). Duas assunções confirmadas não cumpridas (linhas 40 e 53 do spec).
**Sensor**: 34 mutantes, 24 mortos, 10 sobreviventes.
**Gate**: `npm run typecheck && npm run lint && npm test` verde; 141 suítes, 2428 testes, nenhum pulado (antes da feature: 137 e 2266; primeira rodada: 2399).

---

## Tasks

T1 a T9 e F1 a F9 marcadas `Done`, um commit por task.

---

## Critérios de aceite (evidência ou zero)

Caminhos: `copy` = `tests/evolution/copy-domain.test.ts`; `tv` = `tests/evolution/training-view.test.tsx`; `sb` = `tests/ui/stacked-bars.test.tsx`; `lc` = `tests/ui/line-chart.test.tsx`; `cs` = `tests/ui/chart-scale.test.ts`; `dom` = `tests/evolution/body-edit-domain.test.ts`; `bv` = `tests/evolution/body-view.test.tsx`; `form` = `tests/evolution/measurement-form.test.tsx`; `hook` = `tests/evolution/use-update-delete-measurement.test.tsx`; `rota` = `tests/routes/evolucao.test.tsx`.

| AC | Resultado esperado pelo spec | Evidência (arquivo:linha e asserção) | Situação |
| -- | ---------------------------- | ------------------------------------ | -------- |
| ECL-01 | Título, subtítulo, legendas, 3 marcas inteiras, unidade | `tests/evolution/training-view.test.tsx:663` títulos, subtítulos e `expect(unit.props.content).toBe("pontos de esforço")`; `:195-196` legendas; `tests/ui/line-chart.test.tsx:108` `['0','10','20']` | PASS |
| ECL-02 | Status até 7 dias com ícone, título, frase, data, razão com duas casas, cor, orientação (fora `high`); depois disso "Sem treinos recentes"; sem "Risco alto"/"ACWR" | `copy:18` textos e tokens; `copy:52` `'1,46× o seu habitual'`; `tv:274` frase, razão e `toHaveLength(status === "high" ? 0 : 1)`; `tv:292` estado neutro e `textMuted`; `tv:308` 7 dias exatos; `tv:684` termos proibidos; `tv:699` ícone e borda | PASS (qual ícone é desenhado não é afirmado: N05-N07) |
| ECL-03 | "Como ler" recolhido com `expanded`; pontos, duas linhas, até o último treino, primeiras semanas, faixas, sentido de "Ainda sem referência" e "Sem treinos recentes", **o que cada status sugere** | `tests/ui/how-to-read.test.tsx:13`, `:22`; `tv:720`; `copy:91` faixas exatas; `copy:103` | **GAP**: `copy.ts:109` não diz o que "Abaixo do seu ritmo" nem "Ritmo equilibrado" sugerem; falta também a frase de limite da assunção 53; sugestões e "Ainda sem referência" sem asserção (N09-N11) |
| ECL-04 | "Zona N · {nome}", subtítulo, "sessões", definição, seis faixas, nomes técnicos, avisos | `copy:63`, `:110`, `:117`, `:130`; `tv:198` | PASS |
| ECL-05 | Título, subtítulo, 3 marcas `0, passo, 2×passo` cobrindo o máximo, unidade, "semana de dd/mm", sem números nas barras | `tests/ui/chart-scale.test.ts:83` varredura de 0 a 5000; `sb:61`, `:68`, `:76`, `:179`; `tv:865` | PASS no AC; o passo contraria a assunção 40 (lacuna 4) |
| ECL-06 | Seleção, `selected`, cartão, linhas por zona, "em andamento", mais recente, semanas vazias até hoje (cópia: até o dia dela) | `tv:746`, `:757`, `:773`, `:805`, `:819` `columns()` igual a 16/11 e 23/11, `:842`; `sb:146`; `tests/evolution/charts-domain.test.ts:154`; `copy:166` | PASS |
| ECL-07 | Rótulos com termo completo e unidade; legenda em texto | `tv:830`; `sb:119`, `:127` | PASS |
| ECL-08 | Linha é botão "Editar medição de {data}"; formulário preenchido e três ações | `bv:123`, `:137`; `form:300`; `rota:384` | PASS |
| ECL-09 | Regras de EVO-13; salvar desabilitado sem mudança | `form:313`, `:324`; `dom:78`, `:108` | PASS |
| ECL-10 | Um `PUT` só com o alterado, `null`, `bmi: null`; mensagem após 2xx sem esperar a recarga | `form:335` `toHaveBeenCalledWith(9, { weight: 71.5, bmi: null, waist_circumference: null })`; `hook:106`, `:137` | PASS |
| ECL-11 | Alerta com texto e botões exatos, `cancelable`; cancelar não chama | `form:358` | PASS |
| ECL-12 | Um `DELETE`, `loading`, toque duplo ignorado; a medição some no 2xx **mesmo que a recarga falhe** | `form:386`; `hook:159`, `:177`, `:235`; `rota:403` | **GAP**: reproduzido que a linha excluída volta (lacuna 2); `hook:177` não exercita essa janela |
| ECL-13 | Offline desabilita com o texto; falha mantém o formulário; nada fecha ou troca o formulário durante a chamada | `form:406`, `:418`; `hook:215`, `:253`; `rota:510` | PASS (testes incompletos: N21-N23) |
| ECL-14 | 404 mensagem e recarga; 422 mensagem e formulário | `hook:199`; `form:440`; `rota:422` | PASS |
| ECL-15 | Nada em fila, SQLite, logs, chaves ou rota; cópia apagada | `hook:266`; `hook:106` cópia apagada; `rota:482`; `tests/api/body-composition-endpoints.test.ts:184` | PASS (na corrida da lacuna 2 a cópia é regravada com a linha excluída) |

## Casos de borda do spec

| Caso | Evidência | Situação |
| ---- | --------- | -------- |
| Medição some do histórico recarregado | `form:450`; `rota:435`; negativa com cópia guardada `rota:449` | PASS |
| Semana selecionada deixa de existir ao trocar o período | `tv:842` | PASS |
| Só a semana atual tem dados | `tv:792` | PASS |
| Única semana com dados é anterior à atual | `tv:805` | PASS |
| Nenhum ponto: vazio, sem barras zero | `tv:358`, `:375`; `tests/evolution/charts-domain.test.ts:168` | PASS |
| Zona sem pontos omitida | `copy:175` | PASS |
| Registro novo limpo depois de uma edição | `rota:496` | PASS |
| Campos da web intactos (exceto `bmi`) | `dom:68` | PASS no que o app envia |

---

## Lacunas da primeira rodada

| # | Lacuna | Situação |
| - | ------ | -------- |
| 1 | Status e janelas não valiam para todo histórico | Fechada no app (F1). Série até hoje e `unknown` com pouco histórico seguem como melhoria do backend |
| 2 | Razão e status se contradiziam | **Parcial**: duas casas e faixas corretas; falta a frase sobre o limite (assunção 53). O servidor classifica o valor sem arredondar |
| 3 | Falha silenciosa e envio duplo ao sair durante a chamada | Fechada (F7); testes incompletos (N21-N23) |
| 4 | Excluída continuava na lista se a recarga falhava | Fechada no caso relatado (F8); resta a corrida da lacuna 2 abaixo |
| 5 | Campos derivados velhos no servidor | **Aberta de propósito** (backend; assunção 58) |
| 6 | Semanas sem treino sumiam | Fechada (F5) |
| 7 | Nome da zona exagerava | Fechada (F4); nomes mantidos pelo responsável |
| 8 | "3 marcas" não garantidas | Contagem fechada (F6); o conjunto de passos diverge da assunção 40 |
| 9 | Mutantes M17, M19, M22 | Fechada (N31, N32, N33, N34 mortos) |
| 10 | ":" e ";", nomes técnicos, "treinador" duas vezes | Fechada (F3, F4) |

---

## Asserções de testes alteradas ou removidas

| Mudança | Julgamento |
| ------- | ---------- |
| Razão "1,5×" para "1,50×"; "em 02/12" para "até o seu último treino, em 02/12"; ":" para ";" | Exigido por ECL-02 e assunção 33 |
| `LOAD_HELP`: três trechos para quatro faixas exatas | Mais forte |
| `integerTicks`: assinatura nova, marcas `['0','1']` para `['0','1','2']`, varredura de máximos | Exigido por ECL-05; mais forte. `cs:74` fixa `[0,3,6]`, que a assunção 40 não permite |
| Datas das séries e relógio falso movidos para o arquivo todo | Necessário pela regra dos 7 dias; nada enfraquecido |
| Período 90 dias: "sem 30/11" virou "sem 30/11 com 12" mais "30/11: 0 pontos" | Exigido pelas barras zero; equivalente |
| Removido "uma gravação que termina depois de sair do formulário não fecha o próximo" | ECL-13 agora proíbe sair durante a chamada; substituído por `rota:510` |
| "sua carga" para "seu esforço" no vazio | Exigido pelo EVO-06 emendado |
| Primeira rodada (textos antigos, `stacked-bars` reescrito, rótulo da linha em `accessibilityValue`) | Exigido por ECL-01..08 |

Cosmético: o título de `tv:180` ainda diz "with one decimal".

---

## Sensor de discriminação

Profundidade ampliada (apaga dados do aluno). Cada mutante rodou `tests/evolution`, `tests/ui`, o teste de endpoints e o de rota (445 testes, linha de base verde).

| # | Arquivo:linha | Falha injetada | Resultado |
| - | ------------- | -------------- | --------- |
| N01 | `src/features/evolution/domain/charts.ts:30` | 7 dias exatos viram "sem treinos recentes" | morto |
| N02 | `src/features/evolution/domain/charts.ts:30` | 8 dias ainda é recente | morto |
| N03 | `src/features/evolution/components/training-view.tsx:362` | Razão sem treinos recentes | morto |
| N04 | `src/features/evolution/components/training-view.tsx:387` | Orientação sem treinos recentes | morto |
| N05 | `src/features/evolution/domain/copy.ts:60` | "Sem treinos recentes" com o ícone de "equilibrado" | **sobreviveu** |
| N06 | `src/features/evolution/components/training-view.tsx:342` | Desenho do ícone de pausa trocado | **sobreviveu** |
| N07 | `src/features/evolution/components/training-view.tsx:340` | Ícone de alerta (`high`) vira o de confirmação | **sobreviveu** |
| N08 | `src/features/evolution/domain/copy.ts:67` | Razão com uma casa | morto |
| N09 | `src/features/evolution/domain/copy.ts:109` | Ajuda sem a sugestão de "Esforço subindo" | **sobreviveu** |
| N10 | `src/features/evolution/domain/copy.ts:109` | Ajuda sem "considere aliviar" | **sobreviveu** |
| N11 | `src/features/evolution/domain/copy.ts:110` | Ajuda sem o sentido de "Ainda sem referência" | **sobreviveu** |
| N12 | `src/features/evolution/domain/charts.ts:83` | Semana que começa hoje não é preenchida | morto |
| N13 | `src/features/evolution/components/training-view.tsx:316` | Cópia preenchida até hoje | morto |
| N14 | `src/features/evolution/components/training-view.tsx:465` | Semana vazia sem a frase | morto |
| N15 | `src/features/evolution/domain/charts.ts:80` | Bloco vazio ganha barra zero | morto |
| N16 | `src/components/charts/scale.ts:37` | Sem os passos 2,5, 3 e 4 | morto |
| N17 | `src/components/charts/scale.ts:43` | Passo estritamente maior que a metade | morto |
| N18 | `src/features/evolution/components/evolution-screen.tsx:159` | Seletor livre durante a chamada | morto |
| N19 | `src/features/evolution/components/evolution-screen.tsx:109` | Voltar do Android fecha durante a chamada | morto |
| N20 | `src/features/evolution/components/measurement-form.tsx:290` | "Cancelar" livre durante salvar e excluir | morto |
| N21 | `src/features/evolution/components/measurement-form.tsx:189` | "Cancelar" livre durante registrar | **sobreviveu** |
| N22 | `src/features/evolution/components/measurement-form.tsx:126` | Estado ocupado não liberado ao desmontar (conferido: depois de salvar com sucesso o seletor fica travado) | **sobreviveu** |
| N23 | `src/features/evolution/components/measurement-form.tsx:288` | "Salvar alterações" livre durante a exclusão | **sobreviveu** |
| N24 | `src/features/evolution/components/measurement-form.tsx:296` | "Excluir" livre durante salvar | morto |
| N25 | `src/features/evolution/domain/body.ts:84` | Mudar só a data mantém o resumo | morto |
| N26 | `src/features/evolution/domain/body.ts:85` | Resumo velho mantido | morto |
| N27 | `src/features/evolution/domain/body.ts:83` | Total não ajustado | morto |
| N28 | `src/features/evolution/use-measurement-action.ts:67` | Leitura em andamento não cancelada (conferido: a linha excluída volta) | **sobreviveu** |
| N29 | `src/features/evolution/use-measurement-action.ts:70` | Lista não ajustada no 2xx | morto |
| N30 | `src/features/evolution/use-measurement-action.ts:52` | Cópia apagada depois de a recarga começar | morto |
| N31 | `src/features/evolution/components/evolution-screen.tsx:121` | Cópia guardada prova que a medição sumiu | morto |
| N32 | `src/features/evolution/components/measurement-form.tsx:246` | `console.log` do patch | morto |
| N33 | `src/features/evolution/components/evolution-screen.tsx:88` | Sem volta ao topo ao abrir | morto |
| N34 | `src/features/evolution/components/evolution-screen.tsx:94` | Sem volta ao topo ao fechar | morto |

---

## Lacunas em ordem de prioridade

1. **Média - "Como ler" do esforço incompleto** (ECL-03, assunção 53). `src/features/evolution/domain/copy.ts:102-114`. Com razão 1,3004 a tela mostra "1,30× o seu habitual" sob "Esforço subindo" e a ajuda diz que "Ritmo equilibrado" vai "de 0,8× a 1,3×", sem a frase sobre o limite. "Abaixo do seu ritmo" não traz sugestão ("pode retomar aos poucos") e "Ritmo equilibrado" também não. Correção: acrescentar as frases e afirmar cada uma em `copy`.
2. **Média - medição excluída pode voltar** (ECL-12, ECL-15). `src/features/evolution/use-measurement-action.ts:67-72` com `src/features/training/queries.ts:72-76`. Reproduzido: puxar para atualizar, excluir antes da resposta; a resposta antiga chega depois do 2xx e regrava a cópia guardada (cancelar a consulta não interrompe a leitura); a recarga falha por rede ou 5xx, cai nessa cópia e a linha reaparece com "Atualizado há". Janela estreita. Correção: não gravar a cópia de uma leitura iniciada antes da última mudança confirmada.
3. **Média - travas do envio sem teste** (ECL-13, assunção 56). `measurement-form.tsx:126`, `:189`, `:288`. N22: sem a limpeza, o seletor Treino/Corpo fica desabilitado depois de salvar e a suíte passa. Correção: afirmar o seletor liberado após o sucesso, "Cancelar" desabilitado ao registrar e "Salvar alterações" desabilitado ao excluir com um campo alterado.
4. **Baixa - passo do eixo fora da assunção 40**. `src/components/charts/scale.ts:37` inclui 3 e 4, não listados; 334 dos máximos inteiros de 1 a 5000 diferem (550 dá 0, 300, 600; o spec pede 0, 500, 1.000). O eixo atual é mais justo: emendar a assunção ou o código e o teste `cs:74`.
5. **Baixa - outros sobreviventes**: N28 (fazer a resposta antiga chegar enquanto a cópia é apagada), N05-N07 (afirmar qual ícone cada estado desenha), N09-N11 (uma asserção por frase da ajuda).

---

## Qualidade do código

| Princípio | Situação |
| --------- | -------- |
| Mudança mínima, sem escopo extra, padrões do repositório | OK |
| Asserções iguais ao que o spec define | Exceto assunção 40 (`cs:74`) |
| Desvios marcados (`SPEC_DEVIATION`) | Nenhum marcado; o da assunção 40 não está declarado |
| Diretrizes seguidas | `CLAUDE.md` (tokens, `AppApiError`, sem `useMutation`, só com conexão). O trecho da Evolução no `CLAUDE.md` não descreve o que F1-F8 mudaram (status após 7 dias, semanas vazias, formulário preso, lista ajustada no 2xx) |

---

## Ideias de melhoria de UX (com evidência)

- "Cancelar" desabilitado tem a mesma aparência do habilitado (`measurement-form.tsx:98-115`): dar estado visual (Apple HIG, Buttons; Material 3, estados desabilitados).
- O preenchimento de semanas usa o relógio atual para dados de rede guardados em memória (`training-view.tsx:315-317`): usar sempre `fetchedAt` evita afirmar "0 pontos" sobre dias não lidos quando o app volta dias depois.
- "Sem treinos recentes" vindo de uma cópia antiga afirma o último registro sem dizer "até a última atualização" (`training-view.tsx:358`).
- O alerta de exclusão arredonda o peso para uma casa e o formulário mostra até duas (`measurement-form.tsx:253`): quem digitou 72,55 deve ler 72,55 no alerta.
- A semana mais recente, selecionada por padrão, costuma ficar sem data no eixo (Material 3, data visualization) e no começo da semana abre em "0 pontos": ancorar o rótulo no fim.
- Anunciar troca de semana e resultado com `AccessibilityInfo.announceForAccessibility`: `accessibilityLiveRegion` só vale no Android (React Native, Accessibility).
- Avisar antes de descartar uma edição alterada (Apple HIG, Modality; Material 3, Dialogs).
- Legenda da linha tracejada ainda só por cor (WCAG 1.4.1); texto do SVG não acompanha a fonte do sistema (WCAG 1.4.4); `zone0` claro sobre branco abaixo de 3:1 (WCAG 1.4.11).
- Seletor de data nativo no lugar de "AAAA-MM-DD" (Apple HIG, Pickers; Material 3, Date pickers).

## Rastreabilidade

ECL-01, 02, 04..11, 13..15: verificados. ECL-03 e ECL-12: precisam de correção. (`spec.md` não foi alterado por esta verificação.)

## UAT interativo

Não realizado. Fica com o responsável o teste em iOS e Android.
