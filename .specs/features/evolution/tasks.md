# Aba Evolução (evolution) — Tasks

**Spec**: `.specs/features/evolution/spec.md`
**Status**: Approved (desenho nos campos "What" e "Where"; decisão de biblioteca em AD-006)

## Test Coverage Matrix

> Guidelines found: `CLAUDE.md` (typecheck, lint e testes antes de concluir; testes em `tests/`; só tokens de tema), `jest.config.js` (jest-expo, `tests/**/*.test.ts?(x)`, fuso `America/New_York` por `tests/global-setup.js`).

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Endpoints (`services/endpoints`) | unit | Contrato real, resposta inválida, parâmetros | `tests/api/*.test.ts` | `npx jest tests/api` |
| Domínio puro (`features/evolution/domain`) | unit | Tabela por critério, limites e pt-BR | `tests/evolution/*.test.ts` | `npx jest tests/evolution` |
| Hooks e consultas | unit | Cada ramo do spec via `renderHook` com QueryClient novo | `tests/evolution/*.test.tsx` | `npx jest tests/evolution` |
| Componentes (`components/charts`, `features/evolution/components`) | component | Texto, acessibilidade e interação por critério | `tests/ui/*.test.tsx`, `tests/evolution/*.test.tsx` | `npx jest tests/ui tests/evolution` |
| Rota (`src/app/(tabs)/evolucao.tsx`) | integration | Abas, offline, refresh, formulário | `tests/routes/evolucao.test.tsx` | `npx jest tests/routes` |

## Gate Check Commands

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | Tasks com testes unitários/componente | `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>` |
| Full | Rota e fim | `npm run typecheck && npm run lint && npm test` |

Global rules: a suíte inteira continua verde ao fim de cada task; nenhum teste é apagado ou enfraquecido; sem push; comandos nunca encadeados com `;`; reaproveitar `readThrough`, `shouldRetry`, `StaleLabel`, `OfflineBanner`, `useIsOnline`, `Button`, `TextField`, `useTheme` e os tokens `zone0..zone5`; nenhuma cor fixa; valores corporais nunca em log, chave de consulta, rota nem SQLite (EVO-17); dados do corpo não passam por `useMutation` (AD-002 por analogia: fluxo com estado local).

---

## Execution Plan

### Fase 1: Contratos e domínio

```
T1 → T2 → T3 → T4
```

### Fase 2: Gráficos

```
T4 → T5 → T6
```

### Fase 3: Dados

```
T6 → T7 → T8
```

### Fase 4: Interface

```
T8 → T9 → T10 → T11 → T12
```

### Fase 5: Documentação

```
T12 → T13
```

---

## Task Breakdown

### T1: Endpoints de gráficos

**What**: Em `src/services/endpoints/charts.ts`: schemas Zod e chamadas `getLoadSeries(days)` (`/charts/calories-over-time`: `data[]` com `date`, `trimp_diario`, `carga_aguda`, `carga_cronica`, `acwr` anulável e `status` em `optimal|low|moderate|high|unknown`), `getIntensity(days)` (`/charts/intensity-distribution`: `distribution[]` com `zona`, `quantidade`) e `getWeeklyLoad(days)` (`/charts/training-load` com `group_by=week`: `data[]` com `date` e `zones[]` de `zona`, `trimp`). Respostas inválidas viram `AppApiError('invalid_response')` pelo `parse` existente; campos extras são ignorados.
**Where**: `src/services/endpoints/charts.ts`
**Depends on**: None
**Requirement**: EVO-02, EVO-03, EVO-04, EVO-22
**Test file**: tests/api/charts-endpoints.test.ts

**Done when**:

- [x] Os três schemas aceitam o contrato real do servidor (incluindo `acwr: null`, listas vazias e `status` desconhecido caindo em `unknown`)
- [x] Resposta inválida vira `invalid_response` sem expor o corpo
- [x] Query `days` e `group_by=week` enviados; nenhum `google_id`
- [x] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(evolution): add the chart endpoints`
**Status**: Done

---

### T2: Endpoints de composição corporal

**What**: Em `src/services/endpoints/body-composition.ts`: schema de `GET /body-composition/history?limit=50` (`total`, `measurements[]` com `id`, `measurement_date`, `weight`, `body_fat_percentage`, `muscle_mass`, `waist_circumference`, todos anuláveis exceto id e data; `weight_trend`, `latest_weight`, `weight_change`) e `createMeasurement({ measurement_date, weight, body_fat_percentage?, waist_circumference? })` por `POST /body-composition` (201). Só os campos do spec; o corpo da requisição nunca vai a log.
**Where**: `src/services/endpoints/body-composition.ts`
**Depends on**: T1
**Requirement**: EVO-08, EVO-14, EVO-22
**Test file**: tests/api/body-composition-endpoints.test.ts

**Done when**:

- [x] Schema aceita histórico vazio, medições com campos nulos e a resposta real
- [x] `createMeasurement` envia só os campos informados, sem `google_id`, e aceita o 201
- [x] 404 e 422 chegam como `AppApiError` com `status` (AD-003)
- [x] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(evolution): add the body composition endpoints`
**Status**: Done

---

### T3: Domínio dos gráficos de treino

**What**: Funções puras em `src/features/evolution/domain/charts.ts`: `zoneIndex(nome)` e `zoneLabel` ("Zona 0" a "Zona 5", a partir do nome longo do servidor), `loadStatusText(status)`, `latestLoad(series)`, `downsample(points, 120)` (uniforme, mantém o último ponto), `intensityRows(distribution)` (ordenado Zona 0 a 5, ignora zona desconhecida, vazio quando tudo é 0), `weeklyStacks(data)` e os resumos de texto de acessibilidade dos três gráficos, com números em pt-BR.
**Where**: `src/features/evolution/domain/charts.ts`
**Depends on**: T2
**Requirement**: EVO-02, EVO-03, EVO-04, EVO-07, EVO-23
**Test file**: tests/evolution/charts-domain.test.ts

**Done when**:

- [x] Mapeamento das seis zonas e de nome desconhecido; os cinco status e o desconhecido
- [x] `downsample` de 0, 1, 120, 121 e 500 pontos mantém primeiro, último e ordem
- [x] `intensityRows` ordenado, tudo zero vira vazio; `weeklyStacks` soma por semana
- [x] Resumos de acessibilidade com período, extremos e último valor, em pt-BR
- [x] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(evolution): add the training chart domain`
**Status**: Done

---

### T4: Domínio da composição corporal e do formulário

**What**: Funções puras em `src/features/evolution/domain/body.ts`: `sortMeasurements` (data decrescente, `id` decrescente em empate), `weightSeries` (só medições com peso, ordem crescente), `weightChangeText` ("+1,5 kg", "−2,0 kg", "sem variação") e `trendText`, `measurementLabel` de acessibilidade e `validateMeasurement(input, today)` que devolve erros por campo (peso obrigatório > 0 e ≤ 500, gordura 0 a 100, cintura 0 a 300, data não futura, vírgula ou ponto) e o payload numérico.
**Where**: `src/features/evolution/domain/body.ts`
**Depends on**: T3
**Requirement**: EVO-09, EVO-11, EVO-13
**Test file**: tests/evolution/body-domain.test.ts

**Done when**:

- [x] Ordenação independente da ordem recebida, com empate por `id`
- [x] Peso nulo sai da série e continua na lista
- [x] Validação: vazio, 0, 500,1, "72,5", "72.5", texto, gordura 100,1, cintura 301, data futura e válido
- [x] Textos de variação e tendência em pt-BR com sinal correto
- [x] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(evolution): add the body composition and form domain`
**Status**: Done

---

### T5: Gráfico de linhas em SVG

**What**: `src/components/charts/line-chart.tsx` sobre `react-native-svg`: uma ou duas séries com eixo X por data e Y com escala "agradável", pontos, linha só com 2 ou mais pontos, um ponto isolado desenhado, cores apenas por `useTheme`, `accessibilityRole="image"` com `accessibilityLabel` recebido e legenda em texto (nome de cada série). Funções de escala puras em `src/components/charts/scale.ts`.
**Where**: `src/components/charts/line-chart.tsx, src/components/charts/scale.ts`
**Depends on**: T4
**Requirement**: EVO-02, EVO-07, EVO-08, EVO-21
**Test file**: tests/ui/line-chart.test.tsx, tests/ui/chart-scale.test.ts

**Done when**:

- [x] Escala: mínimo igual ao máximo, valores negativos, zero e série de um ponto
- [x] Uma e duas séries, legenda em texto, rótulo de acessibilidade presente
- [x] Nenhuma cor literal no arquivo (varredura do código-fonte)
- [x] Gate (quick) e commit atômico, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(ui): add an svg line chart`
**Status**: Done

---

### T6: Barras horizontais e barras empilhadas

**What**: `src/components/charts/bar-list.tsx` (uma barra por linha com rótulo, valor e cor de token) e `src/components/charts/stacked-bars.tsx` (uma coluna por semana, segmentos por zona, total no topo e legenda em texto), com `accessibilityLabel` por barra e alvo mínimo quando o valor é maior que 0, só tokens de tema.
**Where**: `src/components/charts/bar-list.tsx, src/components/charts/stacked-bars.tsx`
**Depends on**: T5
**Requirement**: EVO-03, EVO-04, EVO-07, EVO-21
**Test file**: tests/ui/bar-list.test.tsx, tests/ui/stacked-bars.test.tsx

**Done when**:

- [x] Largura proporcional ao maior valor, zero sem barra mas com rótulo, tudo zero tratado pelo chamador
- [x] Cada barra com o rótulo "Zona N" e a quantidade em texto (não só cor)
- [x] Colunas empilhadas na ordem das zonas e total por semana
- [x] Gate (quick) e commit atômico, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(ui): add bar list and stacked bars charts`
**Status**: Done

---

### T7: Consultas dos gráficos de treino

**What**: `src/features/evolution/queries.ts`: `useLoadSeries(days)`, `useIntensity(days)` e `useWeeklyLoad(days)` com `readThrough` (chaves de cópia `charts:<endpoint>:<days>`, chaves de consulta com o período), `networkMode: 'always'` e `shouldRetry`, sem `keepPreviousData` que misture períodos: o componente decide manter a tela anterior até a resposta nova.
**Where**: `src/features/evolution/queries.ts`
**Depends on**: T6
**Requirement**: EVO-05, EVO-06, EVO-18, EVO-22
**Test file**: tests/evolution/queries.test.tsx

**Done when**:

- [x] Período na chave: 30 e 90 não compartilham dado
- [x] Rede e 5xx caem na cópia (`source: 'cache'`); 4xx e resposta inválida nunca
- [x] Cópia de outro usuário nunca é lida
- [x] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(evolution): read the training charts through the stored copy`
**Status**: Done

---

### T8: Consultas e registro da composição corporal

**What**: Em `src/features/evolution/queries.ts` e `src/features/evolution/use-create-measurement.ts`: `useBodyHistory()` (`readThrough`, chave `body-composition:history`) e `useCreateMeasurement()` (função assíncrona com estado local, sem `useMutation` para dados do corpo; 404, 422 e falha de rede mapeados às mensagens do spec; toque duplo ignorado; sucesso recarrega o histórico e apaga a cópia guardada).
**Where**: `src/features/evolution/use-create-measurement.ts`
**Depends on**: T7
**Requirement**: EVO-14, EVO-15, EVO-16, EVO-17
**Test file**: tests/evolution/use-create-measurement.test.tsx

**Done when**:

- [x] Sucesso: uma única chamada, "Medição registrada." só depois do 2xx, histórico recarregado
- [x] 404, 422 e rede com as mensagens exatas; formulário não é limpo
- [x] Toque duplo ignorado; sem conexão nenhuma chamada
- [x] Nada do payload em chave de consulta ou log
- [x] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(evolution): read and register body measurements`
**Status**: Done

---

### T9: Visão Treino

**What**: `src/features/evolution/components/training-view.tsx`: seletor de período (7, 30, 90), blocos "Carga de treino" (linhas aguda e crônica, status do último dia, ACWR e aviso), "Intensidade" e "Carga por semana", cada um com carregamento, erro com "Tentar de novo", vazio com a mensagem do spec e o resumo de acessibilidade. Troca de período mantém o conteúdo anterior até a resposta nova chegar, sem misturar.
**Where**: `src/features/evolution/components/training-view.tsx`
**Depends on**: T8
**Requirement**: EVO-02, EVO-03, EVO-04, EVO-05, EVO-06, EVO-07
**Test file**: tests/evolution/training-view.test.tsx

**Done when**:

- [x] Cada bloco nos quatro estados, independentes entre si
- [x] Trocar o período não mostra dado de outro período e mantém a tela até chegar
- [x] Textos exatos: status, ACWR, aviso e vazio
- [x] Bloco com resposta inválida mostra erro, nunca gráfico parcial
- [x] Gate (quick) e commit atômico, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(evolution): add the training view`
**Status**: Done

---

### T10: Visão Corpo

**What**: `src/features/evolution/components/body-view.tsx`: peso atual, variação e tendência, gráfico de linha do peso, lista de medições com rótulo de acessibilidade, vazio com "Registrar medição" e erro com "Tentar de novo"; botão "Registrar medição" no topo.
**Where**: `src/features/evolution/components/body-view.tsx`
**Depends on**: T9
**Requirement**: EVO-08, EVO-09, EVO-10, EVO-11
**Test file**: tests/evolution/body-view.test.tsx

**Done when**:

- [x] Estados: carregando, erro, vazio, com dados e com medição sem peso
- [x] Lista da mais recente à mais antiga mesmo com a resposta fora de ordem
- [x] Peso atual, variação e tendência em pt-BR
- [x] Gate (quick) e commit atômico, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(evolution): add the body view`
**Status**: Done

---

### T11: Formulário de medição

**What**: `src/features/evolution/components/measurement-form.tsx`: campos data (hoje), peso, gordura e cintura com teclado numérico, rótulos visíveis, erros por campo, "Salvar medição" (desabilitado offline com "Registrar precisa de internet.", `loading` no envio), erros do servidor do spec e fechamento com "Medição registrada." no sucesso. Usa `validateMeasurement` e `useCreateMeasurement`.
**Where**: `src/features/evolution/components/measurement-form.tsx`
**Depends on**: T10
**Requirement**: EVO-12, EVO-13, EVO-14, EVO-15, EVO-16, EVO-17
**Test file**: tests/evolution/measurement-form.test.tsx

**Done when**:

- [x] Valores inválidos mostram o erro do campo e não chamam a API
- [x] Offline: botão desabilitado e texto visível
- [x] Sucesso, 404, 422 e falha de rede com as mensagens exatas e o formulário preservado
- [x] Toque duplo envia uma vez
- [x] Gate (quick) e commit atômico, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(evolution): add the measurement form`
**Status**: Done

---

### T12: Tela e aba Evolução

**What**: `src/app/(tabs)/evolucao.tsx` (ou pasta) e a entrada em `src/app/(tabs)/_layout.tsx` (ícone `TrendingUp`, título "Evolução"): seletor "Treino | Corpo" (`tab`), `OfflineBanner`, `StaleLabel` com "Atualizado há", pull to refresh que recarrega só a visão ativa, formulário aberto a partir do Corpo. A aba raiz não tem barra nativa (NAV-04).
**Where**: `src/app/(tabs)/evolucao.tsx`
**Depends on**: T11
**Requirement**: EVO-01, EVO-18, EVO-19, EVO-20, EVO-21
**Test file**: tests/routes/evolucao.test.tsx

**Done when**:

- [x] Aba na barra, seletor com `tab` e padrão "Treino"
- [x] Offline com cópia: rótulo e banner; refresh termina em sucesso e em falha
- [x] Troca de usuário nunca mostra dados do anterior
- [x] Sem barra nativa e sem cor literal
- [x] Gate (full) e commit atômico, sem push

**Tests**: integration
**Gate**: full
**Commit**: `feat(evolution): add the Evolução tab`
**Status**: Done

---

### T13: Documentação

**What**: Atualiza `CLAUDE.md` (status, convenção da aba, gráficos em SVG próprios e o gráfico de FC fora), `STATE.md` (AD-006 e Handoff) e a rastreabilidade do spec.
**Where**: `CLAUDE.md, .specs/STATE.md, .specs/features/evolution/spec.md`
**Depends on**: T12
**Requirement**: EVO-01..23
**Test file**: none

**Done when**:

- [x] Convenção curta da Evolução no `CLAUDE.md`
- [x] AD-006 registrada: gráficos próprios em SVG, sem biblioteca
- [x] Handoff aponta o Verifier de `evolution`
- [x] Gate (full) e commit atômico, sem push

**Tests**: none
**Gate**: full
**Commit**: `docs(evolution): record the Evolução tab`
**Status**: Done

---

---

## Delta: verifier gaps

Fix tasks from the independent verification (`validation.md`, G1-G11). One atomic commit each, gate green after each.

- **T14** (G4, EVO-22): `date` and `measurement_date` must look like `YYYY-MM-DD` (otherwise `invalid_response`); `LineChart` leaves out a point whose date cannot be read. **Status**: Done
- **T15** (G11, EVO-14): `register` returns the success at the 2xx; the history reload runs afterwards without holding `pending`, and a reload failure never turns a confirmed save into an error. **Status**: Done
- **T16** (G2, EVO-21): `tests/ui/segmented-control.test.tsx` (tablist, tab state, 44 pt) and a "Cancelar" 44 pt test; no component change needed (both targets were already 44). **Status**: Done
- **T17** (G1, G3, G5, G6, EVO-03/13/09/04/23): tests for the token of each intensity bar, the 120-point cap of the load and weight charts on screen (last day kept), a negative waist, `latest_weight` null falling back to the client's latest weight, and the rounded weekly total; the screens already applied `downsample`, so no source change. **Status**: Done
- **T18** (G8, EVO-02): the load status shows the date of the last day with data ("em dd/mm") beside it. **Status**: Done
- **T19** (G9a, EVO-05): each training block shows "Últimos N dias" for the period of its own content. **Status**: Done
- **T20** (G9b, EVO-18): the "Atualizado há" label of Treino is drawn by `TrainingView` from the content actually shown (held content included) and stays while any of it comes from the stored copy. **Status**: Done
- **T21** (G9c, EVO-04/18): with more than 6 weekly columns (90 days) only every Nth writes its label and total, at a width wider than the column so none is cut; every column keeps its full text for the screen reader. **Status**: Done
- **T22** (G10, EVO-20): route test with a real user switch (A with data, sign-out through the session manager, B signs in): nothing of A is rendered, B's reads are not served from A's stored copy, and the singleton query cache is empty after the sign-out. **Status**: Done
