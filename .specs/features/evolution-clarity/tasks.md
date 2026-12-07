# Clareza da Evolução e edição de medições (evolution-clarity) — Tasks

**Spec**: `.specs/features/evolution-clarity/spec.md`
**Status**: Approved (escopo médio: sem design.md; o desenho está nos campos "What" e "Where")

## Test Coverage Matrix

> Guidelines found: `CLAUDE.md` (typecheck, lint e testes antes de concluir; testes em `tests/`; só tokens de tema), `jest.config.js` (jest-expo, `tests/**/*.test.ts?(x)`, fuso `America/New_York` por `tests/global-setup.js`).

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Endpoints | unit | Contrato, patch exato, erros | `tests/api/*.test.ts` | `npx jest tests/api` |
| Domínio puro (`features/evolution/domain`) | unit | Tabela por critério, textos exatos | `tests/evolution/*.test.ts` | `npx jest tests/evolution` |
| Hooks | unit | Cada ramo do spec via `renderHook` | `tests/evolution/*.test.tsx` | `npx jest tests/evolution` |
| Componentes | component | Texto, acessibilidade e interação por critério | `tests/ui/*.test.tsx`, `tests/evolution/*.test.tsx` | `npx jest tests/ui tests/evolution` |
| Rota | integration | Fluxos editar e excluir de ponta a ponta | `tests/routes/evolucao.test.tsx` | `npx jest tests/routes` |

## Gate Check Commands

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | Tasks com testes unitários/componente | `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>` |
| Full | Rota e fim | `npm run typecheck && npm run lint && npm test` |

Global rules: a suíte inteira continua verde ao fim de cada task; nenhum teste é apagado ou enfraquecido (testes existentes só mudam nos textos que o spec reescreveu, sem enfraquecer asserções); sem push; comandos nunca encadeados com `;`; só tokens de tema; valores corporais nunca em log, chave de consulta, rota nem SQLite; ações do corpo são funções assíncronas com estado local, sem `useMutation`.

---

## Execution Plan

### Fase 1: Domínio e contratos

```
T1 → T2 → T3
```

### Fase 2: Componentes

```
T3 → T4 → T5
```

### Fase 3: Treino

```
T5 → T6
```

### Fase 4: Corpo

```
T6 → T7 → T8
```

### Fase 5: Documentação

```
T8 → T9
```

---

## Task Breakdown

### T1: Textos e domínio de leitura simples

**What**: Em `src/features/evolution/domain/`: tabela de status (`statusCopy(status)` com título, frase, ícone e token de cor para `optimal|low|moderate|high|unknown`), `ratioText(acwr)` ("1,5× o seu habitual", `null` quando nulo), `zoneName(index)` (0 Repouso, 1 Muito leve, 2 Leve, 3 Moderada, 4 Forte, 5 Máxima) e `zoneTitle(index)` ("Zona 3 · Moderada"), os textos de "Como ler" de cada bloco, `integerTicks(min, max, count)` para o eixo Y, `weekRange(isoStart)` ("23/11 a 29/11"), `weekDetail(week, today)` (total, linhas por zona com valor, `inProgress` quando a semana contém hoje) e os rótulos de acessibilidade com unidade. Os textos exatos são os da tabela de assunções do spec.
**Where**: `src/features/evolution/domain/copy.ts, src/features/evolution/domain/charts.ts`
**Depends on**: None
**Requirement**: ECL-01, ECL-02, ECL-03, ECL-04, ECL-06, ECL-07
**Test file**: tests/evolution/copy-domain.test.ts

**Done when**:

- [x] Os cinco status e o desconhecido com título, frase, ícone e token; "Risco alto" e "ACWR" ausentes de todos os textos de tela
- [x] Seis zonas com nome e título; razão nula omitida e razão com vírgula
- [x] `integerTicks` e `weekRange` (virada de mês e de ano); `weekDetail` com semana em andamento e zona sem pontos omitida
- [x] Rótulos de acessibilidade com o termo completo e a unidade
- [x] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(evolution): add plain-language copy and week detail domain`
**Status**: Done

---

### T2: Endpoints de edição e exclusão

**What**: Em `src/services/endpoints/body-composition.ts`: `updateMeasurement(id, patch)` (`PUT /body-composition/{id}`, só os campos do patch, `null` permitido, corpo da resposta ignorado) e `deleteMeasurement(id)` (`DELETE`, 204). Erros viram `AppApiError` (AD-003); o corpo nunca vai a log.
**Where**: `src/services/endpoints/body-composition.ts`
**Depends on**: T1
**Requirement**: ECL-10, ECL-12
**Test file**: tests/api/body-composition-endpoints.test.ts

**Done when**:

- [x] `PUT` envia exatamente o patch (incluindo `null` e `bmi: null`) e nenhum `google_id`
- [x] `DELETE` aceita 204; 404 e 422 chegam com `status`
- [x] Parâmetro de rota é só o id numérico
- [x] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(evolution): add the update and delete measurement endpoints`
**Status**: Done

---

### T3: Domínio da edição

**What**: Em `src/features/evolution/domain/body.ts`: `measurementPatch(original, input)` devolve só os campos alterados (opcional esvaziado vira `null`; peso alterado inclui `bmi: null`) ou `null` se nada mudou; `editInitial(measurement)` preenche o formulário (números em texto pt-BR); reaproveita `validateMeasurement`.
**Where**: `src/features/evolution/domain/body.ts`
**Depends on**: T2
**Requirement**: ECL-09, ECL-10
**Test file**: tests/evolution/body-edit-domain.test.ts

**Done when**:

- [x] Sem alteração devolve `null`; cada campo alterado isolado; opcional esvaziado vira `null`
- [x] Peso alterado inclui `bmi: null`; peso igual não inclui
- [x] Preenchimento inicial com vírgula decimal e campos nulos vazios
- [x] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(evolution): add the measurement edit domain`
**Status**: Done

---

### T4: Gráficos legíveis

**What**: `LineChart`: eixo Y com marcas inteiras e a unidade no topo (prop `unit`); `StackedBars`: sem números sobre as barras, eixo Y com 3 marcas e unidade, eixo X "semana de dd/mm", barras tocáveis (prop `selectedIndex` e `onSelect`, `accessibilityState.selected`, destaque por contorno além da cor, alvo mínimo de toque), rótulos de acessibilidade com a unidade. Só tokens de tema.
**Where**: `src/components/charts/line-chart.tsx, src/components/charts/stacked-bars.tsx`
**Depends on**: T3
**Requirement**: ECL-01, ECL-05, ECL-06, ECL-07
**Test file**: tests/ui/line-chart.test.tsx, tests/ui/stacked-bars.test.tsx

**Done when**:

- [x] Marcas inteiras e unidade visível no Y dos dois gráficos
- [x] Nenhum texto numérico sobre as barras em 7, 30 e 90 dias; eixo X com início da semana
- [x] Tocar numa barra chama `onSelect(index)`; a selecionada tem `selected` e destaque não só de cor
- [x] Sem cor literal no código-fonte
- [x] Gate (quick) e commit atômico, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(ui): make the charts readable with units and selectable weeks`
**Status**: Done

---

### T5: Explicação "Como ler"

**What**: `src/components/ui/how-to-read.tsx`: botão "Como ler" que expande e recolhe o texto recebido, começa recolhido, `accessibilityState.expanded`, alvo de 44 pt, só tokens de tema.
**Where**: `src/components/ui/how-to-read.tsx`
**Depends on**: T4
**Requirement**: ECL-03
**Test file**: tests/ui/how-to-read.test.tsx

**Done when**:

- [x] Recolhido por padrão; tocar expande e recolhe
- [x] `expanded` correto e alvo mínimo de 44 pt
- [x] Texto longo quebra linha sem cortar
- [x] Gate (quick) e commit atômico, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(ui): add the expandable how-to-read help`
**Status**: Done

---

### T6: Visão Treino em linguagem simples

**What**: `training-view.tsx`: bloco "Esforço dos seus treinos" (subtítulo, legendas "Últimos 7 dias" e "Média de 4 semanas", status com ícone, título, frase, data, razão e orientação, "Como ler"), bloco de intensidade com `zoneTitle`, "sessões" e "Como ler" (definição e faixas), bloco "Esforço por semana" com subtítulo, `StackedBars` selecionável (semana mais recente selecionada, seleção volta à mais recente ao trocar o período) e o cartão de detalhe da semana. Remove "Risco alto", "ACWR" e "Carga aguda/crônica" da tela.
**Where**: `src/features/evolution/components/training-view.tsx`
**Depends on**: T5
**Requirement**: ECL-01, ECL-02, ECL-03, ECL-04, ECL-05, ECL-06, ECL-07
**Test file**: tests/evolution/training-view.test.tsx

**Done when**:

- [x] Títulos, subtítulos, legendas, unidades e frases exatos do spec; as palavras proibidas ausentes fora de "Como ler"
- [x] Os cinco status com ícone, título e frase; razão omitida quando nula
- [x] Tocar numa semana muda o cartão; mais recente selecionada por padrão e ao trocar o período; semana em andamento indicada
- [x] Testes existentes seguem verdes ou são atualizados só nos textos que o spec mudou, sem enfraquecer asserções
- [x] Gate (quick) e commit atômico, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(evolution): explain the training charts in plain language`
**Status**: Done

---

### T7: Hooks de edição e exclusão

**What**: `src/features/evolution/use-update-measurement.ts` e `use-delete-measurement.ts` (funções assíncronas com estado local, sem `useMutation`): uma chamada por vez, toque duplo ignorado, mensagens do spec (404, 422, falha, rede), sucesso confirma antes da recarga, apaga a cópia `body-composition:history` do usuário e recarrega o histórico sem esperar; offline não chama.
**Where**: `src/features/evolution/use-update-measurement.ts, src/features/evolution/use-delete-measurement.ts`
**Depends on**: T6
**Requirement**: ECL-10, ECL-12, ECL-13, ECL-14, ECL-15
**Test file**: tests/evolution/use-update-delete-measurement.test.tsx

**Done when**:

- [x] Sucesso de cada ação: uma chamada, mensagem só depois do 2xx, cópia apagada, recarga sem `await`
- [x] 404, 422, falha e rede com as mensagens exatas; toque duplo ignorado; offline sem chamada
- [x] Nada do payload em chave de consulta, log ou rota
- [x] Gate (quick) e commit atômico, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(evolution): add the update and delete measurement flows`
**Status**: Done

---

### T8: Editar e excluir na visão Corpo

**What**: `body-view.tsx` e `measurement-form.tsx`: cada linha da lista vira botão ("Editar medição de {data}"); o formulário ganha o modo edição (título "Editar medição", "Salvar alterações" desabilitado sem mudança, "Cancelar", "Excluir medição" destrutivo), o alerta "Excluir medição?" com data e peso, mensagens "Medição atualizada." e "Medição excluída.", texto offline "Editar e excluir precisam de internet." e o fechamento se a medição some. Abrir o registro novo depois sempre limpo.
**Where**: `src/features/evolution/components/body-view.tsx, src/features/evolution/components/measurement-form.tsx`
**Depends on**: T7
**Requirement**: ECL-08, ECL-09, ECL-10, ECL-11, ECL-12, ECL-13, ECL-14
**Test file**: tests/evolution/body-view.test.tsx, tests/evolution/measurement-form.test.tsx, tests/routes/evolucao.test.tsx

**Done when**:

- [x] Fluxo editar: abrir preenchido, salvar só o alterado, mensagem e lista atualizada
- [x] Fluxo excluir: alerta com texto exato, Cancelar não chama a API, Excluir chama uma vez e a linha some
- [x] Offline desabilita os dois botões com o texto; 404 e 422 com as mensagens; medição que some fecha o formulário
- [x] Registro novo continua igual e abre limpo depois de uma edição
- [x] Gate (full) e commit atômico, sem push

**Tests**: integration
**Gate**: full
**Commit**: `feat(evolution): edit and delete body measurements`
**Status**: Done

---

### T9: Documentação

**What**: Atualiza `CLAUDE.md` (a convenção da Evolução: textos em linguagem simples, "Como ler", semana selecionável, editar e excluir só com conexão), `STATE.md` (Handoff para o Verifier de `evolution-clarity`) e o spec da `evolution` (nota de que EVO-02..04 foram reescritos e a exclusão saiu de fora de escopo).
**Where**: `CLAUDE.md, .specs/STATE.md, .specs/features/evolution/spec.md`
**Depends on**: T8
**Requirement**: ECL-01..15
**Test file**: none

**Done when**:

- [x] Convenção curta no `CLAUDE.md`
- [x] Nota de delta no spec da `evolution`
- [x] Rastreabilidade do `evolution-clarity` em `Implementing`
- [x] Gate (full) e commit atômico, sem push

**Tests**: none
**Gate**: full
**Commit**: `docs(evolution): record the clarity pass and measurement editing`
**Status**: Done

---

## Delta: verifier gaps

Correções da primeira verificação (`validation.md`), em ordem. A lacuna 5 (campos derivados) fica como item aberto no backend.

### F1: Status só com treino recente

**Where**: `training-view.tsx, domain/copy.ts`
**Requirement**: ECL-02, ECL-03 (lacuna 1)
**Test file**: tests/evolution/training-view.test.tsx, tests/evolution/copy-domain.test.ts

**Done when**:

- [x] Mais de 7 dias sem registro: estado neutro; até 7 dias: status com "até o seu último treino"
- [x] "Como ler" diz até onde vai a comparação e as primeiras semanas
- [x] Gate (full) e commit atômico, sem push

**Commit**: `fix(evolution): hide the rhythm status after a week without records`
**Status**: Done

---

### F2: Razão com duas casas

**Where**: `domain/copy.ts`
**Requirement**: ECL-02, ECL-03 (lacuna 2)
**Test file**: tests/evolution/copy-domain.test.ts

**Done when**:

- [x] "1,46× o seu habitual"; limites da ajuda iguais aos do servidor
- [x] Gate (full) e commit atômico, sem push

**Commit**: `fix(evolution): show the load ratio with two decimals`
**Status**: Done

---

### F3: Linha de orientação e texto de vazio

**Where**: `training-view.tsx`
**Requirement**: ECL-02, EVO-06 (lacuna 10)
**Test file**: tests/evolution/training-view.test.tsx

**Done when**:

- [x] ";" na orientação, sem repetição em `high`; "para ver seu esforço"
- [x] Gate (full) e commit atômico, sem push

**Commit**: `fix(evolution): tidy the advice line and the empty training text`
**Status**: Done

---

### F4: Explicação honesta das zonas

**Where**: `domain/copy.ts`
**Requirement**: ECL-04 (lacunas 7 e 10)
**Test file**: tests/evolution/copy-domain.test.ts

**Done when**:

- [x] Máxima do próprio treino, só atividades do relógio, nomes técnicos
- [x] Gate (full) e commit atômico, sem push

**Commit**: `fix(evolution): explain what the heart-rate zones really compare`
**Status**: Done

---

### F5: Semanas sem treino no gráfico

**Where**: `domain/charts.ts, training-view.tsx`
**Requirement**: ECL-06 (lacuna 6)
**Test file**: tests/evolution/charts-domain.test.ts, tests/evolution/training-view.test.tsx

**Done when**:

- [x] Barras zero até hoje (cópia: até o dia dela); cartão "0 pontos" com a frase
- [x] Gate (full) e commit atômico, sem push

**Commit**: `fix(evolution): show the weeks without training as empty bars`
**Status**: Done

---

### F6: Sempre três marcas no eixo

**Where**: `components/charts/scale.ts`
**Requirement**: ECL-01, ECL-05 (lacuna 8)
**Test file**: tests/ui/chart-scale.test.ts

**Done when**:

- [x] `[0, passo, 2 × passo]` para qualquer máximo, testado com 450
- [x] Gate (full) e commit atômico, sem push

**Commit**: `fix(ui): keep three value marks for any chart maximum`
**Status**: Done

---

### F7: Formulário preso durante a chamada

**Where**: `evolution-screen.tsx, measurement-form.tsx, segmented-control.tsx`
**Requirement**: ECL-13 (lacuna 3)
**Test file**: tests/routes/evolucao.test.tsx

**Done when**:

- [x] Seletor e voltar não saem; falha aparece; um só envio
- [x] Gate (full) e commit atômico, sem push

**Commit**: `fix(evolution): keep the form open while a save or delete runs`
**Status**: Done

---

### F8: Lista ajustada no 2xx

**Where**: `use-measurement-action.ts, domain/body.ts`
**Requirement**: ECL-10, ECL-12 (lacuna 4)
**Test file**: tests/evolution/use-update-delete-measurement.test.tsx, tests/routes/evolucao.test.tsx

**Done when**:

- [x] Recarga que falha não mostra a linha excluída; resumo não inventado
- [x] Gate (full) e commit atômico, sem push

**Commit**: `fix(evolution): apply a confirmed change to the list at once`
**Status**: Done

---

### F9: Testes que faltavam

**Where**: `tests/`
**Requirement**: ECL-14, ECL-15 (lacuna 9)
**Test file**: tests/routes/evolucao.test.tsx, tests/evolution/measurement-form.test.tsx, tests/api/body-composition-endpoints.test.ts

**Done when**:

- [x] Matam M17, M19 e M22
- [x] Gate (full) e commit atômico, sem push

**Commit**: `test(evolution): cover the stored copy, logging and scroll cases`
**Status**: Done

---

## Delta 2: second verification gaps

Correções da segunda verificação (`validation.md`). A lacuna dos ícones de status na tela fica aberta.

### G1: "Como ler" completo

**Where**: `domain/copy.ts`
**Requirement**: ECL-02, ECL-03
**Test file**: tests/evolution/copy-domain.test.ts

**Done when**:

- [x] Diz o que cada status sugere e que no limite o número arredondado pode parecer da faixa ao lado; ícones asseridos
- [x] Gate (full) e commit atômico, sem push

**Commit**: `fix(evolution): complete the load help`
**Status**: Done

---

### G2: Leitura antiga não volta

**Where**: `features/training/queries.ts, evolution/queries.ts, use-measurement-action.ts`
**Requirement**: ECL-12, ECL-15
**Test file**: tests/evolution/use-update-delete-measurement.test.tsx

**Done when**:

- [x] Leitura cancelada não grava a cópia nem chega à tela, também no 404
- [x] Gate (full) e commit atômico, sem push

**Commit**: `fix(evolution): keep a cancelled history read out of the stored copy`
**Status**: Done

---

### G3: Travas durante a chamada cobertas

**Where**: `tests/`
**Requirement**: ECL-13
**Test file**: tests/routes/evolucao.test.tsx

**Done when**:

- [x] "Cancelar" e "Salvar alterações" desabilitados durante a chamada; seletor liberado depois do sucesso
- [x] Gate (full) e commit atômico, sem push

**Commit**: `test(evolution): cover the locks of a running call`
**Status**: Done

---

### G4: Passo do eixo igual no spec e no código

**Where**: `spec.md`
**Requirement**: ECL-01, ECL-05
**Test file**: tests/ui/chart-scale.test.ts (já fixa os passos)

**Done when**:

- [x] O spec lista os passos do código (1, 2, 2,5, 3, 4, 5, 10), mantidos como testados no iPhone
- [x] Gate (full) e commit atômico, sem push

**Commit**: `docs(evolution): allow steps 3 and 4 on the value axis`
**Status**: Done
