# evolution Validation

## Validation: evolution - PASS (re-verificação independente de 2026-12-07: G1 a G11 confirmadas, 17/17 mutantes mortos, teste em aparelho incompleto)

**Data**: 2026-12-06
**Spec**: `.specs/features/evolution/spec.md` (EVO-01..23), tarefas `tasks.md` (T1-T13)
**Faixa do diff**: `ba1adb3..41ef901` (15 commits de feature + docs; 37 arquivos: `src/` +1669/-1 em 18 arquivos, `tests/` +2566 em 15 arquivos, todos novos exceto `tests/routes/stack-roots.test.tsx` +10)
**Verifier**: sub-agente independente (autor != verificador). Sensor em `git worktree` descartável (`wt-evo`, removido com `git worktree remove --force` e `git worktree prune`). `git status --porcelain` do repositório real vazio antes e depois; sem `git stash`; nenhum código ou teste alterado. Contratos conferidos no código real do backend (`api/routes/charts.py`, `api/routes/body_composition.py`, `api/schemas/body_composition.py`, `api/mobile_auth/middleware.py`).

Veredito em uma linha: a feature cumpre a spec e os testes discriminam o comportamento central (período na chave, ordem, limites, mensagem de sucesso só após o 2xx, 404 não vira vazio, cópia só em rede/5xx); restam 3 ACs parciais por ligações de tela sem teste (cor da zona, alvo de 44 pt, corte de 120 pontos), 7 mutantes sobreviventes e uma fragilidade real: uma data fora de `AAAA-MM-DD` numa resposta "válida" derruba a tela.

---

## Task Completion

T1-T13 todas `**Status**: Done` em `tasks.md`, um commit atômico cada (`5f69c06` T1 ... `41ef901` T13). Nenhuma parcial ou bloqueada. Nenhum teste apagado: `git diff --numstat ba1adb3..41ef901 -- tests` só mostra arquivos novos, mais as 10 linhas acrescentadas a `tests/routes/stack-roots.test.tsx` (mocks de `charts` e a linha `['Evolução', '/evolucao', 'Evolução']` na tabela NAV-04; nada enfraquecido). Suítes de teste: 122 -> 136 (+14).

---

## Spec-Anchored Acceptance Criteria

Caminhos sob `tests/`. Resultado: ✅ = a asserção é o resultado do spec; ✅* = passa, com nota de precisão do spec; ⚠️ = parcial (parte do critério sem asserção).

| ID | Resultado do spec | `file:line` + asserção | Resultado |
| -- | ----------------- | ---------------------- | --------- |
| EVO-01 | aba depois do Diário; seletor Treino/Corpo (padrão Treino); período 7/30/90 (padrão 30) | `routes/evolucao.test.tsx:115` `labels toEqual ['Início','Treinos','Diário','Evolução']`; `:124-127` `tab Treino selected true`, `30 dias selected true`, `loadMock calledWith(30)`; `evolution/training-view.test.tsx:235-238` 3 tabs, `7 dias` não selecionada | ✅ |
| EVO-02 | linhas aguda e crônica; status do último dia em texto; ACWR 1 casa; aviso | `training-view.test.tsx:109-114` `'Zona ótima'`, `'ACWR 1,2'`, `ADVICE_TEXT`; `:149-155` ACWR nulo -> `'Sem referência'` e `queryByText(/ACWR/)` nulo; `:157-167` os 4 status; `ui/line-chart.test.tsx:57-66` duas linhas, a segunda tracejada; `api/charts-endpoints.test.ts:58-75` | ✅* (ver G8: "último dia" é o último dia com atividade) |
| EVO-03 | barras horizontais Zona 0 a 5, quantidade ao lado, cor do token `zoneN` | `evolution/charts-domain.test.ts:89-101` ordem e `[label,value]`; `training-view.test.tsx:117-125` rótulo longo e ordem Zona 1 < Zona 2; `ui/bar-list.test.tsx:70-74` `backgroundColor toBe palette.light.zone1/2` (componente genérico) | ⚠️ a ligação zona -> token na tela não tem asserção (M29 sobreviveu) |
| EVO-04 | barras empilhadas por zona com o total de TRIMP da semana | `charts-domain.test.ts:119-128` total 30 e 14,75, semanas em ordem; `training-view.test.tsx:131-132` `'30/11'`, `'12,0'`; `ui/stacked-bars.test.tsx:47-54` alturas, `:56-67` ordem e tokens | ✅ |
| EVO-05 | trocar período pede os 3 gráficos, mantém o atual até a resposta, nunca mistura; chave leva o período | `evolution/queries.test.tsx:102-123` `data toBeUndefined()` na chave nova e `getQueryData(30/90)` distintos; `training-view.test.tsx:249-274` chamadas com 90, conteúdo de 30 fica com `'nos últimos 30 dias'`, depois só o de 90 (`queryByLabelText('Aeróbico Leve (Zona 2): 4')` nulo); sonda do Verifier: 30 -> 90 -> 7 com a resposta de 90 chegando tarde nunca aparece (estado: conteúdo de 30 + indicador; depois só o de 7) | ✅ |
| EVO-06 | vazio com a mensagem exata; carregando com indicador; erro com "Tentar de novo", blocos independentes | `training-view.test.tsx:175-176` `getAllByText(EMPTY_TEXT) toHaveLength(3)` e texto literal; `:188` tudo zero = vazio (2); `:198-201` um carregando, um com erro, um desenhado, 1 "Tentar de novo"; `:211-216` repete só o bloco com erro | ✅ |
| EVO-07 | resumo em texto (período, extremos, último valor); zona não só por cor | `charts-domain.test.ts:163-197` textos exatos pt-BR dos 3 gráficos; `body-domain.test.ts:171-183`; `training-view.test.tsx:141-146` `accessibilityLabel` da imagem e dos cabeçalhos; `ui/line-chart.test.tsx:68-74`; `ui/bar-list.test.tsx:42-57` "Zona N" e quantidade em texto | ✅* (ver G9: barras não têm "extremos"/"último" por natureza) |
| EVO-08 | peso atual, variação "+1,5 kg"/"−2,0 kg", tendência em texto, gráfico | `evolution/body-view.test.tsx:87-88` `'+1,5 kg · subindo'`, `:94` `'−2,0 kg · descendo'`; `body-domain.test.ts:54-76`; `:113-116` rótulo do gráfico | ✅ |
| EVO-09 | lista da mais recente à mais antiga, rótulo de acessibilidade com todos os valores | `body-view.test.tsx:103` datas `['01/12/2026','15/11/2026','01/11/2026']`, `:104` valores extras; `:124-126` rótulos completos; `body-domain.test.ts:82-96` | ✅ |
| EVO-10 | vazio "Nenhuma medição registrada ainda." + botão; erro com "Tentar de novo" | `body-view.test.tsx:170-173`; `:176-189` 404 e `invalid_response` = erro, nunca o vazio, e o retry recupera | ✅ |
| EVO-11 | sem peso fora do gráfico e dentro da lista; ordenação no cliente por data e `id` | `body-domain.test.ts:21-31` ordem independente da recebida, empate por id; `:35-41` `weightSeries toEqual` sem os nulos; `body-view.test.tsx:112-116` `'Sem peso'` na lista e 2 pontos no gráfico | ✅ |
| EVO-12 | formulário: data (hoje), peso, gordura, cintura, teclado numérico, rótulos, "Salvar medição" | `evolution/measurement-form.test.tsx:79-86` data `'2026-12-06'`, `keyboardType 'decimal-pad'`, rótulos e botão; `routes/evolucao.test.tsx:273` data `'2026-12-04'` | ✅ (a data é campo de texto, desvio julgado abaixo) |
| EVO-13 | validação antes de enviar com erro junto do campo e sem envio; limites e vírgula/ponto | `body-domain.test.ts:122-135` peso vazio/0/negativo/500,1/texto; `:133` `'500'` e `'0,1'` válidos; `:137-150` gordura 0..100, cintura 301/300; `:152-155` data futura e hoje; `:157-159` datas inválidas; `measurement-form.test.tsx:106-124` mensagens junto do campo e `create not.toHaveBeenCalled` | ✅* (ver G7: cintura negativa sem teste; fuso da "data futura" não definido) |
| EVO-14 | um único POST (toque duplo ignorado, `loading`); "Medição registrada." só após o 2xx; fecha e recarrega | `use-create-measurement.test.tsx:94-106` `outcome undefined` com a chamada pendente, depois `{ok:true,message:'Medição registrada.'}`, `create calledTimes(1)` e `calledWith(REQUEST)`, histórico novo; `:155-161` segundo toque = `busy`; `measurement-form.test.tsx:174-181` `onRegistered not called` antes do `gate.resolve()`; `:184-197` toque duplo = 1 chamada; `routes/evolucao.test.tsx:280-285` | ✅ |
| EVO-15 | offline: botão desabilitado e "Registrar precisa de internet."; falha na rede mantém o formulário | `measurement-form.test.tsx:144-147` `disabled true` e texto; `:204-216` rede com mensagem exata e `value` dos campos preservado; `use-create-measurement.test.tsx:173-174` `create not.toHaveBeenCalled`; `routes/evolucao.test.tsx:304-305` | ✅ |
| EVO-16 | 404 / 422 com mensagens exatas, formulário mantido; 401 = renovação existente | `use-create-measurement.test.tsx:124-143` 404, 422, rede e 500 com `{ok:false,reason,message}` exatos; `measurement-form.test.tsx:200-217`; `api/body-composition-endpoints.test.ts:147-153` `{kind:'http',status}`; 401: `api/auth-interceptors-refresh.test.ts:65` (herdado, "nada de novo") | ✅* (404 de "Usuário não encontrado" e de "Perfil de estudante" caem na mesma mensagem) |
| EVO-17 | sem fila, SQLite, log, chave ou rota com os valores | `use-create-measurement.test.tsx:188-192` chaves, `getMutationCache()` vazio, `response_cache` e `console.*` sem `71.123/83.456`; `measurement-form.test.tsx:240-241`; `queries.test.tsx:202-207` chaves só com gráfico e período; varredura do Verifier: `grep` de `console.`, `router.`, `useLocalSearchParams`, `putResponse`, `SecureStore` em `src/features/evolution` e `src/components/charts` sem ocorrência | ✅ |
| EVO-18 | "Atualizado há" e "Tentar de novo" + banner; só rede e 5xx caem na cópia | `routes/evolucao.test.tsx:162-175` rótulo único `'Atualizado há 5 min'`, banner, some após o reload; `:177-183` online sem rótulo nem banner; `:195` rótulo da visão Corpo; `queries.test.tsx:125-137` rede e 503 = `source 'cache'`; `:158-167` 400/403/404/422 nunca servem a cópia e não repetem | ✅ |
| EVO-19 | puxar recarrega só a visão ativa e encerra com sucesso ou falha | `routes/evolucao.test.tsx:212-218` `refreshing true`, depois `false`, cada leitor 1x, `historyMock not called`; `:229-233` na Corpo só o histórico; `:239-243` falha encerra o indicador | ✅ |
| EVO-20 | sem dado do usuário anterior | `routes/evolucao.test.tsx:253-258` cópia do usuário 8 não aparece para o 7 (3 erros, sem "Zona ótima", sem rótulo); `queries.test.tsx:191-199`; limpeza em memória herdada de AUTH-36: `session/query-client.test.ts:39` | ✅* (o teste não faz uma troca real de usuário; ver G10) |
| EVO-21 | só tokens; alvos de 44 pt; `accessibilityRole` (`header`, `button`, `tab`); pt-BR | varreduras sem cor literal: `ui/line-chart.test.tsx:111-119`, `ui/stacked-bars.test.tsx:93`, `training-view.test.tsx:292-300`, `body-view.test.tsx:194-199`, `measurement-form.test.tsx:247-252`, `routes/evolucao.test.tsx:143-149` (e `grep` do Verifier: nenhuma cor literal em `src/components/charts`, `src/features/evolution`, `segmented-control.tsx`, `evolucao.tsx`); `tab`: `training-view.test.tsx:235`; `header`: `:145`, `routes/evolucao.test.tsx:123`; `button`: `body-view.test.tsx:151` | ⚠️ 44 pt sem teste (M33 sobreviveu) |
| EVO-22 | resposta validada por Zod; inválida = erro do bloco, sem dado parcial | `api/charts-endpoints.test.ts:97-105` `kind 'invalid_response'` e corpo não exposto, `:124-127`, `:146-149`; `api/body-composition-endpoints.test.ts:99-106`; `training-view.test.tsx:219-226` `findByRole('alert')` e nenhuma barra; `body-view.test.tsx:176-190`; `queries.test.tsx:169-179` | ✅ (ver G4: `date` aceita qualquer texto) |
| EVO-23 | mais de 120 pontos reduzidos a 120 mantendo o último | `charts-domain.test.ts:72-85` 0/1/120 intactos; 121 e 500 -> 120, primeiro 0, último n-1, ordem e unicidade; sonda do Verifier em 119..1000: sempre <=120, último mantido, estritamente crescente | ⚠️ só a função; a ligação nas telas não tem asserção (M30, M31 sobreviveram) |

**Status**: 20 ✅ (5 com nota de precisão), 3 ⚠️ parciais, 0 sem evidência. Lacunas de precisão do spec sinalizadas: EVO-02 (qual é o "último dia"), EVO-07 (barras sem "extremos"), EVO-13 (referência de fuso), EVO-16 (404 genérico), EVO-20 (o que prova a troca de usuário).

### Julgamento dos desvios do worker

| Desvio | Parecer |
| ------ | ------- |
| `SegmentedControl` compartilhado novo (`src/components/ui/segmented-control.tsx`) | Aceito: reutiliza o visual do seletor do Diário, `tab`, 44 pt por `minHeight`. Falta teste do alvo (G2). |
| Formulário inline com data em campo de texto `AAAA-MM-DD`, sem seletor de data | Aceito: sem dependência nativa nova; a validação cobre formato, data real (`2026-02-30` rejeitada, bissexto aceito) e futura. Sonda: `0000-01-01` rejeitada, `1900-01-01` aceita (servidor também aceita). Custo de usabilidade (digitar hífens) fica para o teste em aparelho. |
| Acessibilidade das barras pelo rótulo do cabeçalho do bloco | Aceito: o cabeçalho tem `accessibilityRole="header"` com "título. resumo" e cada barra mantém o próprio rótulo longo (`training-view.test.tsx:121-122`). Um nó de texto próprio seria mais claro, mas atende EVO-07. |
| Peso atual por `latest_weight`, com o último peso da série ordenada como reserva | Aceito: o servidor devolve `latest_weight = measurements[0].weight`, que é nulo se a medição mais recente não tem peso; a reserva evita um "Peso atual" vazio. Ramo sem teste (M32 sobreviveu, G6). |
| Sem refetch ao focar a aba | Aceito: o `QueryClient` do app não usa `focusManager`; há puxar para atualizar e o histórico recarrega após registrar. Dado de dispositivo só muda por sincronização na web. |
| Rótulo "Atualizado há" restrito às leituras do período atual da visão ativa | Aceito e discriminado (M15 e M18 mortos). Efeito colateral em G9. |
| Cada bloco mantém o último conteúdo com o próprio período até a nova resposta | Aceito e provado por sonda (30 -> 90 -> 7 com resposta tardia); o texto de acessibilidade carrega o período do conteúdo (M19 morto). Efeito visual em G9. |

---

## Contratos do backend (conferidos no código, não na spec)

| Endpoint | Real | App |
| -------- | ---- | --- |
| `GET /charts/calories-over-time?days` (`charts.py:97-221`) | `{period_days, data:[{date ISO, trimp_diario, carga_aguda, carga_cronica, acwr (nulo se `chronic`=0), status optimal/low/moderate/high/unknown}]}`; `days` 1..365; a série vai do primeiro ao último dia com atividade (não até hoje); o `except Exception` converte o 404 de usuário em 500 | `loadSeriesSchema` confere; `status` desconhecido vira `unknown` (`.catch`); 5xx cai na cópia |
| `GET /charts/intensity-distribution?days` (`:42-107`) | `{period_days, distribution:[6 x {zona, quantidade}]}` com nomes longos "... (Zona N)" | `intensitySchema` e `zoneIndex` (`/Zona ([0-5])\b/`) conferem; zona fora de 0-5 é descartada |
| `GET /charts/training-load?days&group_by=week` (`:269-352`) | `{data:[{date segunda-feira, zones:[6 x {zona, trimp}]}]}`; `group_by` só `day|week` | `weeklyLoadSchema` confere; o app envia `group_by: 'week'` (`charts-endpoints.test.ts:136`, M27 morto) |
| `GET /body-composition/history?limit` (`body_composition.py:146-214`) | `{total, measurements[] (mais recente primeiro), weight_trend up/down/stable/nulo, latest_weight, weight_change}`; `limit` 1..200; sem perfil de aluno devolve 200 vazio, só "usuário não encontrado" dá 404 | `bodyHistorySchema` confere; 404 vira erro, nunca vazio (`body-view.test.tsx:176-189`, M11 morto) |
| `POST /body-composition` (`:70-143`, schema `body_composition.py`) | 201; `weight` `gt=0, le=500`; `body_fat_percentage` e `waist_circumference` `ge=0` sem teto; 404 por usuário ou perfil ausente; `google_id` obrigatório na query, injetado por `MobileIdentityMiddleware` (`api/mobile_auth/middleware.py:31-34`) | corpo só com os campos do formulário e sem `google_id` (`body-composition-endpoints.test.ts:121-122`, M17 morto); limites do app (0-100, 0-300) são mais estritos que o servidor, coerente com o spec |

Nenhuma divergência de contrato encontrada.

---

## Discrimination Sensor

Profundidade: expandida (40 mutantes manuais de comportamento, em worktree descartável; cada um rodou `npx jest tests/api tests/evolution tests/ui tests/routes/evolucao.test.tsx tests/routes/stack-roots.test.tsx`, 28 suítes / 507 testes, verde sem mutação).

| # | Arquivo:linha | Mutação | Resultado |
| - | ------------- | ------- | --------- |
| M01 | `queries.ts:20` | período fora da chave da carga | ✅ morto (`queries.test`, `training-view.test`) |
| M02 | `domain/charts.ts:54` | linhas de intensidade em ordem Zona 5 -> 0 | ✅ morto |
| M03 | `domain/charts.ts:41` | `downsample` perde o último ponto | ✅ morto |
| M04 | `domain/body.ts:10` | medições em ordem crescente | ✅ morto |
| M05 | `domain/body.ts:104` | peso 0 aceito | ✅ morto |
| M06 | `domain/body.ts:104` | peso acima de 500 aceito (teto 600) | ✅ morto |
| M07 | `domain/body.ts:98` | data futura aceita | ✅ morto |
| M08 | `measurement-form.tsx:56` | "Medição registrada." antes da resposta | ✅ morto |
| M09 | `measurement-form.tsx:118` | botão não desabilitado offline | ✅ morto |
| M10 | `use-create-measurement.ts:39` | o hook envia offline | ✅ morto |
| M11 | `queries.ts:74` | 404 do histórico lido como vazio | ✅ morto |
| M12 | `domain/charts.ts:23-25` | textos Subcarga e Risco alto trocados | ✅ morto |
| M13 | `training-view.tsx:173` | ACWR exibido quando nulo | ✅ morto |
| M14 | `line-chart.tsx:100` | cor literal na linha | ✅ morto |
| M15 | `evolution-screen.tsx:43` | rótulo "Atualizado há" sempre | ✅ morto |
| M16 | `domain/body.ts:44` | sinal de menos descartado | ✅ morto |
| M17 | `body-composition.ts:49` | POST com `google_id` extra | ✅ morto |
| M18 | `evolution-screen.tsx:39` | rótulo lê as duas visões | ✅ morto |
| M19 | `training-view.tsx:67` | resumo com o período escolhido, não o do conteúdo | ✅ morto |
| M20 | `use-create-measurement.ts:54` | histórico não recarrega após o sucesso | ✅ morto |
| M21 | `use-create-measurement.ts:53` | cópia guardada não é apagada após o sucesso | ✅ morto |
| M22 | `domain/body.ts:114` | cintura negativa aceita | ❌ SOBREVIVEU |
| M23 | `domain/format.ts:6-7` | `-0,04` imprime sinal | ✅ morto |
| M24 | `domain/charts.ts:35` | "último dia" é o mais antigo | ✅ morto |
| M25 | `training-view.tsx:46` | falha do período novo mantém o conteúdo velho | ✅ morto |
| M26 | `use-create-measurement.ts:38` | guarda de toque duplo removida | ✅ morto |
| M27 | `charts.ts:54` | `group_by` = day | ✅ morto |
| M28 | `domain/charts.ts:76` | semanas sem ordenar | ✅ morto |
| M29 | `training-view.tsx:30` | cor da zona sempre `zone0` na tela | ❌ SOBREVIVEU |
| M30 | `training-view.tsx:170` | série de carga sem `downsample` na tela | ❌ SOBREVIVEU |
| M31 | `body-view.tsx:129` | série de peso sem `downsample` na tela | ❌ SOBREVIVEU |
| M32 | `body-view.tsx:81` | peso atual sem a reserva do cliente | ❌ SOBREVIVEU |
| M33 | `segmented-control.tsx:68` | alvo de 32 pt em vez de 44 | ❌ SOBREVIVEU |
| M34 | `segmented-control.tsx:32` | papel `button` em vez de `tab` | ✅ morto |
| M35 | `domain/charts.ts:51` | zona desconhecida mantida como Zona 0 | ✅ morto |
| M36 | `queries.ts:16` | período padrão 7 | ✅ morto |
| M37 | `training-view.tsx:68` | indicador "Atualizando" removido | ✅ morto |
| M38 | `domain/format.ts:7` | ponto decimal em vez de vírgula | ✅ morto |
| M39 | `use-create-measurement.ts:50` | 422 cai na mensagem genérica | ✅ morto |
| M40 | `domain/charts.ts:59` | total semanal sem arredondar | ❌ SOBREVIVEU |

**Sensor depth**: expandida (40 mutantes).
**Result**: 33/40 mortos (82,5%), 7 sobreviventes, todos de ligação de tela, limite de baixo risco ou arredondamento, nenhum de regra central; sem mutante equivalente descartado. Sobreviventes viram tarefas de correção em G1-G7.

---

## Sondas de risco do Verifier (isoladas, descartadas)

| Sonda | Achado |
| ----- | ------ |
| Troca rápida de período 30 -> 90 -> 7 com a resposta de 90 chegando depois | Nunca mistura: mostra o conteúdo de 30 com indicador, a resposta de 90 não aparece, a de 7 substitui; voltar a 90 mostra a cópia em memória |
| `downsample` em 119, 120, 121, 122, 239..241, 365 e 1000 pontos | Sempre <=120, primeiro e último mantidos, estritamente crescente e sem repetição |
| `formatNumber`: `-0`, `-0,04`, `-0,05`, `1,25`, `-1234567,89`, `-0,4` com 0 casas | `0,0`, `0,0`, `−0,1`, `1,3`, `−1.234.567,9`, `0`; `weightChangeText(-0,04)` = `sem variação`. `NaN`/`Infinity` imprimiriam como `NaN`/`Infinity`, mas o JSON do servidor não os carrega |
| `validateMeasurement`: `72,5`, `72.5`, `500`, `500,0`, `500,01`, `0,001`, `1e2`, `+72`, `72,`, `,5`, `1.234,5`, `-0` | 72,5 nas duas formas; 500 e 500,0 válidos; 500,01 erro; 0,001 válido; `1e2`, `+72`, `72,`, `,5`, `1.234,5` = "Peso inválido."; `-0` = erro de faixa |
| Data com o fuso de teste `America/New_York`: `localIsoDate` em 8/3 02:30 (hora inexistente), 1/11 01:30 (ambígua), 23:59:59 | `2026-03-08`, `2026-11-01`, `2026-12-06`: o formulário usa `getFullYear/getMonth/getDate` locais, sem aritmética de 24 h; sem risco de DST |
| `LineChart` com série plana, ponto único, zeros, mesmo dia repetido, 1e12, 1e-9, negativos | Nenhum `NaN`/`Infinity` em `cx/cy`; eixos legíveis (um eixo de 1e-9 mostra `0,0` em todos os rótulos, irrelevante para os dados reais) |
| `LineChart` com `x` fora de `AAAA-MM-DD` (`'abc'`) | **Quebra a tela**: `TypeError: Cannot read properties of undefined (reading 'x')` em `line-chart.tsx:63` (`dayNumber` dá `NaN`, `find` não acha) (G4) |
| Resposta de 200 pontos de carga na tela | Desenha 120 pontos (a ligação funciona hoje, só não está travada por teste) |
| Segredos: `console.`, `router.`, `useLocalSearchParams`, `putResponse`, SQLite, `SecureStore` em `src/features/evolution` e `src/components/charts` | Nenhuma ocorrência fora do `readThrough` (cópia de resposta de gráfico e de histórico, sem o formulário); cópia por usuário (`response_cache.user_id`, `queries.test.tsx:99`) |

---

## Edge Cases

- [x] Série com um único ponto: ponto sem linha (`ui/line-chart.test.tsx:76-82`, `body-view.test.tsx:138-144`).
- [x] `acwr` nulo no último dia: "Sem referência" sem número (`training-view.test.tsx:149-155`).
- [x] Quantidades de zona todas 0: vazio (`training-view.test.tsx:180-189`, `charts-domain.test.ts:112-115`).
- [x] Peso nulo: na lista, fora do gráfico (`body-view.test.tsx:107-117`).
- [x] 404 de "Usuário não encontrado" no histórico: erro do bloco, não vazio (`body-view.test.tsx:176-189`, `use-create-measurement.test.tsx:210-213`).
- [x] `72,5` e `72.5` enviam 72.5; texto dá erro de campo (`body-domain.test.ts:105-111,127`).
- [x] Data de hoje muda com o formulário aberto: mantém a data vista (`measurement-form.test.tsx:89-95`).

---

## Code Quality

| Princípio | Status |
| --------- | ------ |
| Mínimo de código, sem abstração de uso único | ✅ (`SegmentedControl` serve a duas telas; gráficos próprios, AD-006) |
| Mudanças cirúrgicas (só `_layout.tsx` e um teste pré-existente tocados) | ✅ |
| Segue os padrões do repositório (`readThrough`, `shouldRetry`, `StaleLabel`, `OfflineBanner`, `Button`, `TextField`, tokens, `AppApiError`) | ✅ |
| Sem cor literal, sem log, sem valor corporal em chave/rota/SQLite | ✅ (varredura e testes) |
| Corpo do formulário fora do `useMutation` (AD-002 por analogia) | ✅ (`use-create-measurement.ts`, `getMutationCache()` vazio no teste) |
| Camadas: domínio 1:1 com os ACs; rota cobre feliz, borda e erro | ✅ (rota sem teste de troca de usuário real, ver G10) |
| Testes mapeiam a ACs/edge cases | ✅ |
| Diretrizes documentadas seguidas: `CLAUDE.md` (tokens, `readThrough`, pt-BR), `tasks.md` regras globais | ✅ |
| Desempenho: sem `useMemo` nos blocos; cada render refaz ordenação e `downsample` (<=120 pontos, 2 séries) | ⚠️ aceitável (carga de 90 pontos); sem medição em aparelho |

---

## Gate Check

- **Gate command**: `npm run typecheck && npm run lint && npm test` (Full, `tasks.md`)
- **Result**: typecheck exit 0; lint exit 0 (sem avisos); jest: 136 suítes e 2248 testes passaram, 0 falharam, 0 ignorados
- **Test count before feature**: 122 suítes (136 - 14 novas)
- **Delta**: +14 suítes (`tests/api` 2, `tests/evolution` 7, `tests/ui` 4, `tests/routes/evolucao.test.tsx` 1)
- **Skipped tests**: nenhum
- **Failures**: nenhuma

---

## Fix Plans (lacunas ranqueadas)

| # | Gravidade | Lacuna | Evidência | Correção sugerida |
| - | --------- | ------ | --------- | ----------------- |
| G1 | Major | EVO-03: a cor do token por zona não é verificada na tela (a tela pode pintar tudo de `zone0`) | M29 sobreviveu; `training-view.tsx:30` | Em `tests/evolution/training-view.test.tsx` assertar `screen.getByTestId('bar-1').props.style.backgroundColor === palette.light.zone1` (e `bar-2`) com a intensidade de `intensity30` |
| G2 | Major | EVO-21: alvo de 44 pt sem teste no `SegmentedControl` e no "Cancelar" | M33 sobreviveu; `segmented-control.tsx:68`, `measurement-form.tsx:136` | Novo `tests/ui/segmented-control.test.tsx` com `toHaveStyle({ minHeight: 44 })` por opção e papéis `tablist`/`tab`, como `tests/ui/stack-header.test.tsx:61`; mesma asserção para `Cancelar` |
| G3 | Minor | EVO-23: o corte de 120 pontos não é verificado nas telas; com períodos <=90 e `limit=50` o corte hoje nunca dispara (guarda inalcançável) | M30, M31 sobreviveram; `training-view.tsx:170`, `body-view.tsx:129` | Um teste de `TrainingView` com 200 dias de carga (`getAllByTestId('point-Carga aguda')` com 120) e outro de `BodyView` com muitas medições; ou registrar no spec que a guarda é preventiva |
| G4 | Minor (real, baixa probabilidade) | EVO-22: `date`/`measurement_date` são `z.string()`; um texto fora de `AAAA-MM-DD` passa no Zod e derruba o `LineChart` (`TypeError` em `line-chart.tsx:63`), sem erro de bloco | sonda do Verifier; `charts.ts:10,30`, `body-composition.ts:10` | `z.string().regex(/^\d{4}-\d{2}-\d{2}/)` nos três schemas (vira `invalid_response`) e teste em `tests/api/*` com `date: 'abc'`; opcionalmente guardar `first/last` no `LineChart` |
| G5 | Minor | EVO-13: cintura negativa sem teste | M22 sobreviveu; `body.ts:114` | Acrescentar `waist: '-1'` em `tests/evolution/body-domain.test.ts:145-150` |
| G6 | Minor | Peso atual sem `latest_weight` (reserva do cliente) sem teste | M32 sobreviveu; `body-view.tsx:81` | `BodyView` com `latest_weight: null` e medições com peso: esperar o último peso como "Peso atual" |
| G7 | Minor | Total semanal sem arredondamento a 2 casas sem teste | M40 sobreviveu; `charts.ts:59` | Caso com `0.1 + 0.2` na mesma zona em `weeklyStacks` esperando `0.3` |
| G8 | Minor (precisão do spec) | EVO-02: o status mostrado é o do último dia com atividade (o servidor termina a série aí, `charts.py:176-181`) e a tela não diz a data; com treino parado há semanas o aluno vê "Zona ótima" sem contexto | `training-view.tsx:173-186` | Precisar o spec ("status do último dia com dados") e mostrar "em dd/mm" ao lado do status |
| G9 | Minor | (a) Durante a troca de período cada bloco pode estar em um período diferente, sem período visível no gráfico (só no texto de acessibilidade); (b) o rótulo "Atualizado há" some enquanto o conteúdo antigo, vindo da cópia, ainda é mostrado; (c) em 90 dias há 13-14 colunas e o total de TRIMP (ex.: `1.234,5`) pode ser truncado | `training-view.tsx:44-52`, `evolution-screen.tsx:38-43`, `stacked-bars.tsx:55` | (a) mostrar "últimos N dias" no título enquanto o bloco estiver em outro período; (b) incluir a leitura retida no cálculo do rótulo; (c) conferir em aparelho e, se truncar, girar ou omitir o total acima de 8 colunas |
| G10 | Minor | EVO-20: o teste nomeado "another user" prova a cópia por usuário, não uma troca real (7 -> 8 com cache de memória); a limpeza do `QueryClient` é herdada (AUTH-36) | `routes/evolucao.test.tsx:247-260` | Teste que abre como 7 com dados, chama `resetQueryCache()`, reabre como 8 e espera nenhum dado de 7 |
| G11 | Minor | `register` espera `invalidateQueries(... refetchType: 'all')`: com o histórico lento o botão fica em `loading` e "Cancelar" desabilitado depois do 2xx | `use-create-measurement.ts:54` | Não aguardar a recarga (`void client.invalidateQueries(...)`) ou limitá-la; a mensagem de sucesso já depende só do 2xx |

---

## Re-verificação das lacunas

**Data**: 2026-12-06. Autor das correções: worker de correção (não é o Verifier); os mutantes sobreviventes foram reexecutados pelo próprio worker, em edição direta e revertida (sem `git stash`), e todos morreram. Tarefas T14-T22 em `tasks.md` (`## Delta: verifier gaps`), um commit atômico cada, gate verde a cada uma. Gate final: 137 suítes, 2266 testes (antes 136 e 2248), typecheck e lint limpos.

| Lacuna | Fechada por | Mutante / sonda | Resultado |
| ------ | ----------- | --------------- | --------- |
| G1 | T17: cor de cada barra de intensidade (`bar-1`, `bar-2`) = token `zone1`, `zone2` | M29 | morto |
| G2 | T16: `tests/ui/segmented-control.test.tsx` (`tablist`, `tab`, `minHeight: 44`) e alvo de "Cancelar" (44 pt já estava no código) | M33 (32 pt no controle e no "Cancelar") | morto |
| G3 | T17: 200 pontos na carga e no peso na tela: 120 pontos, primeiro e último dia mantidos; `downsample` já estava ligado nas duas telas, sem mudança de código; spec registra o corte como preventivo | M30, M31 | mortos |
| G4 | T14: `isoDateSchema` (`^\d{4}-\d{2}-\d{2}`) nos três gráficos e no histórico (`invalid_response`); `LineChart` ignora ponto com data ilegível | sonda `x: 'abc'` | não quebra mais; 4 testes novos |
| G5 | T17: cintura `-1` rejeitada, total semanal `0,1 + 0,2 = 0,3` | M22, M40 | mortos |
| G6 | T17: `latest_weight` nulo cai no último peso do cliente | M32 | morto |
| G7 | T17 (junto de G5): arredondamento do total semanal | M40 | morto |
| G8 | T18: "em dd/mm" ao lado do status; EVO-02 emendado | teste de tela | coberto |
| G9a | T19: "Últimos N dias" por bloco, com o período do próprio conteúdo | teste de troca com um bloco respondido e dois não | coberto |
| G9b | T20: `TrainingView` desenha "Atualizado há" a partir do conteúdo mostrado (retido incluído); fica no topo da visão Treino, abaixo do seletor Treino/Corpo | leitura da cópia nas telas por período pedido | morto |
| G9c | T21: acima de 6 colunas só cada N-ésima escreve data e total (largura 56 pt, alinhada à esquerda, sem corte); textos de acessibilidade de todas as colunas intactos | `MAX_LABELED` alto | morto |
| G10 | T22: A com dados, `sessionManager.end('user')`, B entra: nada de A, B não recebe a cópia de A, cache do singleton vazio | cópia sem separar usuário; `resetCache` desligado | ambos mortos |
| G11 | T15: `register` responde no 2xx; recarga sem `await`; teste com recarga lenta | `await` de volta | morto (timeout) |

**Fora do código, ainda aberto**: G9c e as demais telas pedem teste manual em aparelho (iOS e Android, 90 dias, tema escuro, leitor de tela); o corte de rótulos foi decidido pela largura estimada das colunas, não medido. Nenhuma lacuna foi pulada.

**Veredito pós-correção**: as 11 lacunas estão fechadas e EVO-03, EVO-21 e EVO-23 passam de parcial a verificado; reverificação independente das mudanças (T18-T21 são comportamento novo) fica a critério do Verifier.

---

## Requirement Traceability Update

| Requirement | Previous Status | New Status |
| ----------- | --------------- | ---------- |
| EVO-01, 02, 04, 05, 06, 07, 08, 09, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22 | Implementing | ✅ Verified |
| EVO-03 | Implementing | ✅ Verified (lacuna G1 fechada, ver Re-verificação) |
| EVO-21 | Implementing | ✅ Verified (lacuna G2 fechada, ver Re-verificação) |
| EVO-23 | Implementing | ✅ Verified (lacuna G3 fechada, ver Re-verificação) |

---

## Summary

**Overall**: ⚠️ Issues (PASS-WITH-GAPS; nenhuma lacuna bloqueia o uso)

**Spec-anchored check**: 23/23 ACs com evidência `file:line`; 20 batem exatamente com o resultado do spec, 3 parciais (EVO-03, EVO-21, EVO-23); 5 lacunas de precisão do spec sinalizadas
**Sensor**: 33/40 mutantes mortos, 7 sobreviventes (M22, M29, M30, M31, M32, M33, M40)
**Gate**: 136 suítes, 2248 testes verdes; typecheck e lint limpos

**What works**: contratos de charts e body-composition conferem com o backend; períodos nunca se misturam (chave por período, conteúdo retido com o próprio período); ordenação, limites de validação, formatação pt-BR, mensagem de sucesso só após o 2xx, toque duplo, bloqueio offline, 404 como erro e cópia só em rede/5xx estão todos travados por testes; sem cor literal, log, chave ou rota com valores; gráficos sobrevivem a série plana, ponto único e valores extremos.

**Issues found**: G1-G11 acima; os dois primeiros (cor da zona na tela, alvo de 44 pt) pedem teste, G4 pede validação de data no Zod.

**Next steps**: fechar G1, G2, G4 (as demais são opcionais), re-verificar só os mutantes M29, M33 e o caso `date: 'abc'`; teste manual da Evolução no iOS e no Android conforme o Handoff (troca de período, colunas de 90 dias, formulário com teclado, tema escuro, leitor de tela).

---

## Re-verificação independente (2026-12-07)

**Verifier**: sub-agente independente (autor != verificador), re-verificação restrita às lacunas abertas. HEAD `be1395b`. Gate na árvore real: typecheck 0, lint 0, 149 suítes e 2545 testes passaram, nenhum pulado. Mutantes em `git worktree` descartável, removido no fim. Nenhum código ou teste alterado. Cobre as tarefas T14 a T22, antes conferidas só pelo autor das correções.

| Lacuna | Mutante reinjetado | Resultado |
| ------ | ------------------ | --------- |
| G1 | M29 (cor sempre `zone0`) | morto |
| G2 | M33 (32 pt no `SegmentedControl` e no "Cancelar") | 2 de 2 mortos |
| G3 | M30, M31 (sem `downsample` nas telas) | mortos |
| G4 | `isoDateSchema` aceitando qualquer texto, `LineChart` sem o filtro | mortos |
| G5, G6, G7 | M22, M32, M40 | mortos |
| G8 | status sem a data do último treino | morto (o texto atual é o de ECL-02) |
| G9a, G9b, G9c | conteúdo retido com o período pedido, selo pelas leituras pedidas, rótulo em todas as colunas | mortos |
| G10 | cache sem limpeza no fim da sessão, cópia sem separar usuário | mortos |
| G11 | `await` da recarga no registro | morto |

**Mudança nova sem regressão**: `use-create-measurement.ts` agora cancela a leitura em andamento antes de apagar a cópia (`3efeb35`). EVO-14 (resposta no 2xx sem esperar a recarga) segue travado, e uma sonda descartável mostrou que registrar com a primeira leitura pendente termina com a lista carregada. `d6fc9be` (botão com 44 pt) reforça EVO-21. `27bef5d` troca só aspas e quebras (texto normalizado idêntico).

**Restam (não bloqueiam)**: notas de precisão do spec em EVO-07 (barras sem extremos), EVO-13 (fuso da "data futura") e EVO-16 (404 genérico). EVO-02 a 04 são regidos por `evolution-clarity` onde divergem. Em aparelho, o responsável relatou apenas o iPhone (visualizações, salvar e excluir). Android, offline, fonte grande, tema escuro e leitor de tela não foram relatados.
