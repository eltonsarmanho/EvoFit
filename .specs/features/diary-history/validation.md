# diary-history Validation

## Validação: diary-history - PASS (rodada final de 2026-12-07: D22-B5 e D22-B6 mortos, contraste corrigido)

**Data**: 2026-12-05
**Spec**: `.specs/features/diary-history/spec.md` (DIARY-01..39)
**Faixa do diff re-verificado**: `f8509f6..84d401c` (T31-T37: `2e5d1c4..84d401c`, 8 commits; 16 arquivos, +437/-12: `src/features/diary/domain/loads.ts`, `src/features/diary/components/progression-list.tsx`, spec, tasks e testes). Feature completa: `ca0f732^..84d401c`.
**Verifier**: sub-agente independente (autor != verificador). Sensor em `git worktree` descartável (removido, `git worktree prune`). `git status --porcelain` real igual antes e depois (só `.specs/LESSONS.md` e `.specs/lessons.json`, não tocados). Nenhum código ou teste alterado.

Veredito em uma linha: todas as lacunas da iteração 1 foram fechadas com teste que discrimina (comprovado por mutante); os gates estão verdes e sem aviso de worker. Resta um mutante sobrevivente menor (selo "Atualizado há" durante o carregamento da progressão) e uma pergunta ao usuário já registrada no spec (DIARY-22).

---

## Task Completion

tasks.md: T1-T37, todos `**Status**: Done` (`tasks.md:966-1165` para T31-T37), um commit cada. Branch `main`, sem stash.

---

## Lacunas da iteração 1: re-verificação

| # | Lacuna anterior | Evidência agora (`file:line`) | Mutante | Situação |
| - | --------------- | ----------------------------- | ------- | -------- |
| Fix 1 | `topLoad` aceitava qualquer texto com dígito (`"3x12"` -> 12) | `src/features/diary/domain/loads.ts:3,10-12` só aceita `n`, `n-n[-n]`, decimal `,`/`.`, com ou sem `kg`, após `trim`; `tests/diary/loads.test.ts:15-23` (`'40'`, `'42,5'`, `'42.5'`, `'40 kg'`, `'40KG'`, `' 10-20-30kg '`, `'10-20-30'`), `:31-37` `null` para `'3x12'`, `'3 x 12'`, `'12 reps'`, `'elástico 2'`, `'40kg 3x12'`, `'-40kg'`, `'40-kg'`; `tests/diary/use-progression.test.tsx:188-202` sessão `'3x12'` exibida como veio, `variation: null` nas duas | N2, N3, N4, N5, N6, N7 mortos | Fechada |
| Fix 2 | FC sem arredondamento fixado (M16) | `tests/diary/heart-rate-block.test.tsx:21-25` `142.6/170.4` -> `'FC média 143 bpm · máxima 170 bpm'`; spec DIARY-21 cita o arredondamento | M16, N1 mortos | Fechada |
| Fix 3 | "Treino agendado" ausente (DIARY-05) | Spec DIARY-05 reescrito (ponto decorativo; o rótulo da célula anuncia o treino); `tests/diary/day-cell.test.tsx:31-38` ponto sem `accessibilityLabel`, sem texto "Treino agendado", rótulo `${LONG}, Treino A` | N15, N16 mortos | Fechada |
| Fix 4 | Dois "Tentar de novo" na progressão | `progression-list.tsx:92,113`: com selo, só o botão do selo (recarrega tudo); sem selo, o botão de falha parcial (`retryFailed`). `tests/diary/progression-list.test.tsx:187-206` (selo + falha: 1 botão, `retryFailed` não chamado, recarga); `:166-183` (falha sem selo: botão presente, `retryFailed` 1x) | N8, N9, N10 mortos | Fechada (ver combinações abaixo) |
| Fix 5a | DIARY-34 sem o indicador | `progression-list.tsx:101` `testID="progression-loading"`; `progression-list.test.tsx:143` presente ao carregar, `:146-153` ausente ao terminar | N12 morto | Fechada |
| Fix 5b | DIARY-26 só por inspeção | `tests/routes/diario-date.test.tsx:187-219`: espiões em `console.log/info/warn/error/debug` durante falha, retry e recarga com `AppApiError` cuja mensagem tem carga e token; nada casa `/40-45|a\.b\.c|88kg|77kg/`; tela sem o texto do erro (`:212-218`). `grep console.` em `src/features/diary` e `src/app/(tabs)/diario`: nada | N14 morto | Fechada |
| Fix 5c | "Voltar" sem teste | `diario-date.test.tsx:222-246` com histórico -> `back` 1x, sem `replace`; sem histórico -> `replace('/diario')`, sem `back` | N13 morto | Fechada |
| Fix 6 | Aviso "worker failed to exit gracefully" | `client.clear()` em `afterEach` (`diario-index`, `diario-date`, `use-progression`, `use-diary-queries`) + `tests/support/unref-query-timers.ts` em 7 arquivos; 3 rodadas completas sem aviso (abaixo) | - | Fechada |
| Fix 7 | Decisões omissas fora do spec | `spec.md:58-67` (resumo do mês, idade do selo, atividade sem FC, zona fora de 0-5, ordem das mensagens, Voltar, erro da progressão, FC arredondada); DIARY-30 por treino (`spec.md:136`); Open questions (`spec.md:67`) mantém só DIARY-22 | - | Fechada |

**`topLoad`, entradas pedidas** (sonda com o regex de `loads.ts:3`): `"3x12"`, `"3 x 12"`, `"12 reps"`, `"10x"`, `"40kg 3x"` -> `null`; `"1-2"` -> 2 (aceito como pirâmide pela convenção `n-n`); `"42,5"` -> 42,5; `"10,20"` -> 10,2. `"10x"`, `"1-2"` e `"40kg 3x"` não estão na tabela de testes (cobertos por `'40kg 3x12'` e pelo âncora `$`, N6/N7).

**Progressão, combinações selo x falha** (`progression-list.tsx:92-115`): selo + falha -> 1 botão (selo, recarrega tudo, falhas inclusas); sem selo + falha -> 1 botão (`retryFailed`, continua recuperável); selo sem falha -> 1 botão; carregando (selo oculto) + falha -> 1 botão (`retryFailed`); nada -> 0. Nunca dois.

---

## Spec-Anchored Acceptance Criteria

Caminhos de teste sob `tests/`. As linhas das linhas não re-verificadas são as da iteração 1 (commit `5c50885`); onde o arquivo ganhou linhas, o teste é o mesmo e foi conferido pelo nome. PASS = a asserção é o resultado do spec.

| ID | Resultado do spec | Evidência | Resultado |
| -- | ----------------- | --------- | --------- |
| DIARY-01 | GET do mês local; semanas Dom-Sáb | `diary/calendar.test.ts:6-35`; `diary/month-grid.test.tsx:14-34`; `routes/diario-index.test.tsx` `getMonth toHaveBeenCalledWith(2026, 12)` | PASS |
| DIARY-02 | "Dezembro de 2026", botões | `diary/calendar.test.ts:38-58`; `diary/month-header.test.tsx:12-18` | PASS |
| DIARY-03 | limites 24 antes / 12 depois | `diary/calendar.test.ts:75-87`; `diary/month-header.test.tsx:33-63` | PASS |
| DIARY-04 | só o último mês escolhido | `routes/diario-index.test.tsx` (resposta atrasada de novembro); `diary/use-diary-queries.test.tsx` | PASS |
| DIARY-05 | ponto decorativo; nome do treino no rótulo | `diary/day-cell.test.tsx:31-38` | PASS (era PARTIAL) |
| DIARY-06 | check + "Treino concluído" | `diary/day-cell.test.tsx`; `diary/done-dates.test.ts:25` | PASS |
| DIARY-07 | Z0..Z5, S/FC | `diary/zones.test.ts:7-25`; `diary/zone-chip.test.tsx:10-28` | PASS |
| DIARY-08 | só tokens, sem `zone_color` | `diary/zone-chip.test.tsx:31-45`; `api/diary-calendar-endpoints.test.ts:68` | PASS |
| DIARY-09 | hoje destacado; rótulo completo | `diary/day-cell.test.tsx` (rótulo `..., Treino A, Treino concluído, Zona 3`) | PASS |
| DIARY-10 | "Treinos agendados: N", "Atividades: M" | `diary/month-summary.test.tsx:6-32` | PASS (zeros registrados no spec) |
| DIARY-11 | rota `diario/<data>` | `diary/day-cell.test.tsx`; `routes/diario-index.test.tsx` params `{date}` | PASS |
| DIARY-12 | erro sem cópia + "Tentar de novo" | `routes/diario-index.test.tsx`; `integration/diary-offline.test.tsx` | PASS |
| DIARY-13 | sem `scheduled_dates`: sem checks, sem erro | `routes/diario-index.test.tsx`; `diary/done-dates.test.ts:45-66` | PASS |
| DIARY-14 | "Data inválida.", sem chamada | `routes/diario-date.test.tsx` (`2026-13-45`, `abc`, `2026-02-30`) | PASS |
| DIARY-15 | dois GETs, ordem por `order` | `routes/diario-date.test.tsx`; `diary/use-day-detail.test.tsx` | PASS |
| DIARY-16 | "Carga registrada: <w>", séries, "Peso corporal" | `diary/exercise-load-row.test.tsx:9-29`; `diary/loads.test.ts` | PASS |
| DIARY-17 | "Sem carga registrada" | `diary/exercise-load-row.test.tsx:44-49` | PASS |
| DIARY-18 | `weight` sugerido nunca como registrado | `diary/use-day-detail.test.tsx`; `routes/diario-date.test.tsx` (`88kg`/`77kg` ausentes) | PASS |
| DIARY-19 | rascunho pendente + "Pendente de envio" | `diary/use-day-detail.test.tsx` (8 casos) | PASS |
| DIARY-20 | 404/vazio: "Nenhum treino agendado para este dia." | `diary/use-day-detail.test.tsx`; `routes/diario-date.test.tsx` | PASS |
| DIARY-21 | FC média/máxima arredondadas, zona, kcal | `diary/heart-rate-block.test.tsx:11-25` | PASS (era PASS com M16 vivo) |
| DIARY-22 | "Atividade registrada sem frequência cardíaca" | `diary/heart-rate-block.test.tsx` | PASS (definição de "atividade" a confirmar com o usuário, `spec.md:60,67`) |
| DIARY-23 | "Abrir treino" -> `training/<date>` | `routes/diario-date.test.tsx` (`/training/2025-01-05`) | PASS |
| DIARY-24 | cargas falham: mensagem + retry | `routes/diario-date.test.tsx`; `diary/day-detail.test.tsx` | PASS |
| DIARY-25 | dia falha sem cópia | `routes/diario-date.test.tsx`; `diary/day-detail.test.tsx` | PASS |
| DIARY-26 | nada sensível em rota, chave, log, erro | `routes/diario-date.test.tsx:187-219` + chaves e pathname (teste da iteração 1) | PASS (era PARTIAL) |
| DIARY-27 | alternância Calendário/Progressão | `routes/diario-index.test.tsx` | PASS |
| DIARY-28 | ciclo, período, "<nome> — C de A concluídos" | `diary/progression-list.test.tsx:72-86` | PASS |
| DIARY-29 | "Disponível depois da atualização do servidor." | `diary/progression-list.test.tsx:89-96` | PASS |
| DIARY-30 | "Nenhum ciclo ativo."; por treino "Nenhuma carga registrada neste ciclo ainda." | `diary/progression-list.test.tsx:98-111` (`:108` 1 ocorrência, só no treino sem data) | PASS (spec agora diz "por treino") |
| DIARY-31 | só datas concluídas, no máximo 3; "dd/mm — w" | `diary/use-progression.test.tsx` (`peak toBe(3)`); `diary/progression-list.test.tsx` | PASS |
| DIARY-32 | "+2,5 kg", "−5 kg", "igual"; sem número/formato desconhecido sem variação | `diary/loads.test.ts:3-40`; `diary/use-progression.test.tsx:188-202` | PASS (caso de borda agora atendido) |
| DIARY-33 | mantém carregadas, "Não foi possível carregar N sessões.", retry só das falhas | `diary/progression-list.test.tsx:166-206`; `diary/use-progression.test.tsx` (`getDay.mock.calls toEqual([['2026-12-09']])`) | PASS |
| DIARY-34 | indicador + "Carregando sessão X de Y" | `diary/progression-list.test.tsx:137-153` | PASS (era PARTIAL) |
| DIARY-35 | cópia por usuário e chave | `diary/use-diary-queries.test.tsx`; `integration/diary-offline.test.tsx` | PASS |
| DIARY-36 | rede/5xx com cópia: cópia + "Atualizado há" + retry | `integration/diary-offline.test.tsx`; `diary/stale-label.test.tsx:16-36` | PASS |
| DIARY-37 | 4xx nunca usa a cópia | `integration/diary-offline.test.tsx`; M8 (iteração 1) morto | PASS |
| DIARY-38 | cópia inválida ignorada | `integration/diary-offline.test.tsx`; `diary/use-diary-queries.test.tsx` | PASS |
| DIARY-39 | outro usuário nunca vê a cópia | `integration/diary-offline.test.tsx`; `diary/use-day-detail.test.tsx` | PASS |

**Status**: 39/39 com resultado exato do spec. Lacuna de precisão restante: DIARY-22 (definição de "atividade", registrada como pergunta ao usuário).

---

## Edge Cases

- [x] Meses de 28/29/30/31 dias: `diary/calendar.test.ts:6-35`
- [x] Dia ausente de `days[]`: `diary/month-grid.test.tsx:47`
- [x] "Hoje" pela data local: `routes/diario-index.test.tsx` (`localIsoDate`)
- [x] `avg_hr`/`max_hr` nulos: `diary/heart-rate-block.test.tsx`
- [x] Formato desconhecido de `actual_weight`: exibido como veio e sem variação (`loads.test.ts:31-37`, `use-progression.test.tsx:188-202`). Observação: `"1-2"` é lido como pirâmide (2) e `"10 - 20kg"` (com espaços) vira desconhecido; ambos seguem a convenção `"10-20-30kg"` do CLAUDE.md
- [x] Voltar do treino recarrega o dia: `routes/diario-date.test.tsx` (teste da iteração 1)

---

## Discrimination Sensor

Scratch: `git worktree` de `84d401c` em scratchpad, `node_modules` por symlink; cada mutante aplicado, testes do alvo rodados, arquivo restaurado com `git checkout`. Profundidade: expandida (17 mutantes nas áreas corrigidas e vizinhas).

| # | Arquivo | Mutação | Morto? |
| - | ------- | ------- | ------ |
| M16 | `components/heart-rate-block.tsx:23` | FC média sem `Math.round` (reinjetado) | ✅ (1 falha) |
| N1 | `heart-rate-block.tsx:24` | FC máxima sem `Math.round` | ✅ |
| N2 | `domain/loads.ts:3` | aceita `\s*x\s*\d+` no fim (`"3x12"` vira carga) | ✅ (3) |
| N3 | `loads.ts:3` | decimal só com ponto (vírgula quebrada) | ✅ (4) |
| N4 | `loads.ts:12` | sem `replace(',', '.')` (`42,5` -> NaN) | ✅ (4) |
| N5 | `loads.ts:10` | sem `trim` | ✅ (1) |
| N6 | `loads.ts:3` | sem âncora `^` | ✅ (6) |
| N7 | `loads.ts:3` | separador da pirâmide aceita `x` e espaço | ✅ (2) |
| N8 | `components/progression-list.tsx:113` | botão da falha parcial sempre (dois "Tentar de novo") | ✅ |
| N9 | `progression-list.tsx:113` | botão da falha parcial nunca (falha sem selo irrecuperável) | ✅ |
| N10 | `progression-list.tsx:97` | botão do selo não recarrega | ✅ |
| N11 | `progression-list.tsx:92` | selo exibido também durante o carregamento (`&& !loading` removido) | ❌ Sobreviveu |
| N12 | `progression-list.tsx:99` | indicador sempre visível | ✅ |
| N13 | `src/app/(tabs)/diario/[date].tsx:13` | `canGoBack` invertido | ✅ (2) |
| N14 | `components/exercise-load-row.tsx:12` | `console.log` da carga | ✅ |
| N15 | `components/day-cell.tsx:46` | ponto com rótulo "Treino agendado" | ✅ |
| N16 | `day-cell.tsx:26` | nome do treino fora do rótulo | ✅ (5) |

**Resultado**: 16/17 mortos. Iteração 1: 19/20 (M16 vivo, agora morto). Worktree removido e `git worktree prune`; `git status --porcelain` real idêntico ao inicial. (Um worktree alheio, `verifier-wt2`, de outra sessão, já existia e não foi tocado.)

---

## Gate Check

- **Comandos** (árvore real, sem pipes, sem `;`): `npm run typecheck` exit 0; `npm run lint` exit 0; `npm test` 3 vezes, exit 0 nas 3.
- **Resultado**: 109 suítes, 1673 passaram, 0 falharam, 0 pulados, em cada rodada.
- **Aviso de worker** ("failed to exit gracefully"/open handles): 0 ocorrências em 3/3 rodadas (antes: 7/7).
- **Contagem**: antes da feature 1371; iteração 1: 1650; agora 1673 (+23 em T31-T36). Nenhum teste removido ou enfraquecido (diff só adiciona asserções e `client.clear()`).
- `npx expo-doctor`: 20/20 checks passed.

### Parecer sobre `tests/support/unref-query-timers.ts`

Troca, por arquivo de teste (registro de módulos do Jest é por arquivo), o provider do `timeoutManager` do TanStack (5.108.4) por um idêntico ao padrão (`node_modules/@tanstack/query-core/build/modern/timeoutManager.js:2-7`, que também resolve `setTimeout` global na chamada) mais `unref()`. É chamado no topo do módulo, antes de qualquer timer, então o aviso de troca de provider (`timeoutManager.js:49`) não dispara.

- **Não mascara asserções**: `unref` só decide se o timer segura o processo; durante um teste o loop está vivo (timeout do teste, `waitFor`), então gc/retry disparam como antes. Um teste que não espera o retry passa ou falha igual com ou sem `unref`.
- **Timers falsos**: o provider lê o `setTimeout` global na hora da chamada, como o padrão; com `jest.useFakeTimers` os timers continuam falsos (`unref?.()` é opcional). Os arquivos com timers falsos passaram 3/3.
- **Risco residual**: esconde o sintoma de um timer do TanStack que sobra depois do teste (por exemplo, o sono de retry que `client.clear()` não cancela) e que poderia disparar no teste seguinte do mesmo arquivo. Mitigado pelo `client.clear()` em `afterEach` e por clientes com `retry: false` nas rotas. Timers do app (fora do TanStack) não são afetados, então vazamentos do código de produção continuam visíveis. Não toca código de produção.
- **Julgamento**: aceitável. Alternativa mais estrita (não exigida): `retry: false` também em `use-diary-queries`/`use-progression` quando o teste não testa retry.

---

## Code Quality

| Princípio | Status |
| --------- | ------ |
| Mudança mínima e cirúrgica (2 arquivos de `src`, +13/-4) | ✅ |
| Segue padrões (`day-detail.tsx:60` já escondia o retry duplicado com selo) | ✅ |
| Cores só por tokens | ✅ |
| Resultado do spec nas asserções | ✅ (1 lacuna de precisão: DIARY-22) |
| Todo teste novo mapeia AC/caso de borda/Done-when | ✅ |
| `CLAUDE.md`, `AGENTS.md` | ✅ |

---

## Fix Plans (propostos; não aplicados pelo Verifier)

### Fix A: Fixar o selo oculto durante o carregamento da progressão (Minor; mata N11)
- **What**: teste em `tests/diary/progression-list.test.tsx` com `progressionOf({ loading: true, source: 'cache', failed: ['2026-12-02'] })` afirmando `queryByText(/Atualizado há/)` nulo, indicador presente e exatamente um "Tentar de novo" (`retryFailed`).
- **Where**: só teste; `progression-list.tsx:92` já se comporta assim.
- **Done when**: N11 morre.

### Fix B: Confirmar a definição de "atividade sem FC" (DIARY-22; decisão do usuário)
- Já registrada em `spec.md:60,67`; depois da resposta, ajustar o spec e, se mudar, `heart-rate-block.tsx:28` com teste.

### Fix C (opcional, Cosmetic): completar a tabela de `topLoad`
- Adicionar `'10x'`, `'40kg 3x'` (nulos) e `'1-2'` (2, pirâmide) a `tests/diary/loads.test.ts` para documentar as entradas discutidas.

---

## Requirement Traceability Update

| Requisito | Antes (iteração 1) | Agora |
| --------- | ------------------ | ----- |
| DIARY-01..04, 06..20, 23..25, 27..31, 33, 35..39 | ✅ Verified | ✅ Verified |
| DIARY-05, DIARY-26, DIARY-34 | ⚠️ Evidência parcial | ✅ Verified |
| DIARY-21 | ✅ (M16 vivo) | ✅ Verified (M16 morto) |
| DIARY-32 (caso de borda) | ❌ Needs fix | ✅ Verified |
| DIARY-22 | ✅ (lacuna de spec) | ✅ Verified; definição a confirmar (Fix B) |

---

## Histórico

- **Iteração 1** (commit `f8509f6`, faixa `ca0f732^..5c50885`, T1-T30): PASS-WITH-GAPS. 39/39 citados, 3 PARTIAL (DIARY-05, 26, 34); `topLoad` aceitava qualquer texto com dígito (defeito do caso de borda DIARY-32); M16 (FC sem arredondamento) sobreviveu (19/20); dois "Tentar de novo" na progressão; "Voltar" sem teste; aviso de worker em 7/7 rodadas; decisões omissas fora do spec. Gate 1650/1650. Viraram as fix tasks T31-T37.
- **Iteração 2** (este relatório, faixa `f8509f6..84d401c`): todas as 7 lacunas fechadas; 16/17 mutantes mortos; gate 1673/1673 x3 sem aviso.

---

## Summary

**Overall**: ⚠️ PASS-WITH-GAPS (gaps menores, sem defeito funcional aberto)

**Spec-anchored check**: 39/39 exatos; 1 lacuna de precisão (DIARY-22, pergunta ao usuário)
**Sensor**: 16/17 mortos (N11 sobreviveu: selo durante o carregamento não fixado)
**Gate**: typecheck, lint, 1673/1673 testes x3, 0 avisos de worker, expo-doctor 20/20

**Next steps**: Fix A (um teste) e resposta do usuário sobre DIARY-22 (Fix B); Fix C opcional. Depois disso o veredito pode subir para PASS.

---

## Re-verificação independente (2026-12-07)

**Verifier**: sub-agente independente (autor != verificador), re-verificação restrita às lacunas abertas. HEAD `be1395b`. Gate na árvore real: typecheck 0, lint 0, 149 suítes e 2545 testes passaram, nenhum pulado. Mutantes em `git worktree` descartável, removido no fim. Nenhum código ou teste alterado.

| Item aberto | Evidência agora | Situação |
| ----------- | --------------- | -------- |
| Fix A (N11, selo durante o carregamento) | `tests/diary/progression-list.test.tsx` "copy and failure while still loading": N11 morto | Fechada |
| Fix B (DIARY-22, definição) | Decisão do responsável em 2026-12-07: "Atividade sem FC significa que usuario Treinou porem nao uso relogio. Isso pode ser cenario normal para quem nao tem relogio. Nesse caso nem Zona será registrada." Implementada em `be1395b` | Fechada |
| Fix C (tabela de `topLoad`) | `tests/diary/loads.test.ts` com `'1-2'`, `'10x'`, `'40kg 3x'` | Fechada |

### DIARY-22 no commit `be1395b`

| Regra | `file:line` + asserção | Resultado |
| ----- | ---------------------- | --------- |
| Carga registrada ou pendente sem FC mostra a mensagem | `tests/diary/day-detail.test.tsx` "DIARY-22: a workout done without a watch" (`getByText(MESSAGE)`) | PASS |
| Sem carga, ou carga desconhecida, não afirma treino | mesmo bloco (`queryByText(MESSAGE)).toBeNull()`) | PASS |
| Sem zona nem kcal quando não há relógio | `tests/diary/heart-rate-block.test.tsx` "a workout registered without a watch" | PASS |
| Com FC mostra os números, não a mensagem | mesmo arquivo | PASS |

O backend devolve um item de `days[]` para cada dia do mês, então o bloco aparece mesmo para quem não tem relógio (conferido no código do backend, só leitura).

**Sensor**: N11 e 6 mutantes novos, 5 mortos, 2 sobreviventes:

- D22-B5: `rows.some` trocado por `rows.every` em `day-detail.tsx`. Falta um caso com linhas mistas (uma registrada, uma sem carga). O código atual está certo.
- D22-B6: a zona vazando no ramo sem FC. O teste usa um dia sem zona, então não detecta. Com o servidor atual o caso não ocorre (sem FC a zona é nula ou "Sem FC"). Falta um caso com `intensity_zone: 'Zona 2'` e `has_heart_rate_data: false`.

**Defeito encontrado (Minor, acessibilidade, DIARY-24)**: "Não foi possível carregar as cargas registradas." usa `warning` claro `#D97706` como texto: 3,19:1 sobre `surface`, abaixo de 4,5:1 (WCAG 1.4.3).

**Documentação**: a linha de premissa 'Botão "Voltar" em `diario/[date]`' do spec descreve o desenho anterior, substituído por `navigation-ux`.

**Rastreabilidade**: DIARY-01 a DIARY-39 marcados como `Verified` em `spec.md`.

---

## Rodada final (2026-12-07)

**Verifier**: o mesmo sub-agente independente (autor != verificador), só sobre o que restava. HEAD `09357c0`. Gate na árvore real: typecheck 0, lint 0, 149 suítes e 2557 testes passaram. Mutantes em `git worktree` descartável, removido no fim.

| Lacuna | Evidência | Situação |
| ------ | --------- | -------- |
| D22-B5 (`some` para `every`) | `tests/diary/day-detail.test.tsx` "one registered exercise among others is enough to count as trained": morto | Fechada |
| D22-B6 (zona exibida sem FC) | mesmo arquivo, "shows no zone for it, even if one came with the day": morto | Fechada |
| Contraste do aviso de cargas (DIARY-24) | `181f3ff`, `#B45309` com teste de 4,5:1. Voltar a `#D97706` é morto | Fechada |

**Resta (documentação, baixa)**: a premissa 'Botão "Voltar" em `diario/[date]`' do spec ainda descreve o desenho anterior a `navigation-ux`.

---

## DIARY-40: treino concluído só com todos os exercícios (2026-12-07)

**Verifier**: sub-agente independente (autor != verificador). App `5a9c05c`, servidor no commit que acrescenta `completed` em `scheduled_dates`.

**Veredito da primeira rodada**: reprovada. O que mudou depois está na segunda rodada, no fim deste arquivo.

O defeito relatado (7 de 8 marcava o dia) está corrigido no servidor e no app. A reprovação é por falhas injetadas que sobreviveram em cláusulas do próprio critério e pelos casos abaixo.

### Evidência

| Parte do critério | `file:line` e asserção | Resultado |
| ----------------- | ---------------------- | --------- |
| Um exercício a menos não conclui | `src/features/diary/domain/done-dates.ts:12-14`, `tests/diary/done-dates.test.ts` (A01 morta). Servidor: `test_cycle_trainings_dates.py`, "um a menos" morta | PASS |
| Calendário, Início e Progressão | `tests/diary/use-done-dates.test.tsx`, `tests/home/today.test.ts`, `tests/diary/progression-list.test.tsx` (A02, A03, A09, A11, A20 mortas) | PASS |
| Treinos | `training-detail.tsx:36-38` segue a regra, mas a fiação não tem teste (A07) | PASS no código, sem proteção |
| Iniciado continua protegido contra remoção | `removal.ts:33` usa `has_executions`, sem caso iniciado e não concluído nos testes (A17) | PASS no código, sem proteção |
| Só no aparelho, sem internet | Sonda com as rotas reais: 1 de 2 mostra "Continuar treino", 2 de 2 mostra "Treino de hoje concluído" | PASS |

Telas conferidas: calendário e dia do Diário, Progressão, os três blocos do Início, detalhe em Treinos e a tela do treino (que exige todos os envios confirmados).

### Lacunas, em ordem de impacto

1. **Editar o treino muda o passado** (servidor, `api/routes/diary.py`, cálculo de `completed` contra o treino atual). Sonda: um dia concluído vira não concluído quando o professor acrescenta um exercício, e um dia incompleto vira concluído quando o exercício que faltava é removido. O critério não diz qual versão do treino vale. Decisão do responsável
2. **Falhas que sobreviveram no app**: Treinos voltando à regra antiga (`training-detail.tsx:37`, A07), proteção do Diário usando `completed` (`removal.ts:33`, A17), "Últimos treinos" listando os só iniciados (`use-home.ts:81`, A19), ícone de incompleto trocado pelo de concluído (`week-card.tsx:84`, A15)
3. **Sem `completed`, Treinos afirma que o treino está incompleto**: `training-detail.tsx:36-38` e `scheduled-dates.tsx:35-38`. Com uma cópia guardada antes da mudança (sem internet), ou um servidor antigo, um treino feito por inteiro mostra "Treino iniciado. Não pode ser removido.", e o Início oferece "Continuar treino" para o de hoje. Um texto que não afirme o que o app não sabe resolve
4. **Falhas que sobreviveram no servidor**: treino sem exercícios contado como concluído, e contagem no lugar do conjunto de exercícios
5. **Baixa**: o aparelho compara quantidades por data (`drafts-repo.ts:109-115`), não os exercícios do treino. Com 7 de 8 feitos, se o professor remove um dos feitos, o aparelho mostra concluído e o servidor não
6. **Documentação**: DIARY-30 e DIARY-31 ainda falam só em datas concluídas (a Progressão agora abre também as iniciadas), a premissa de "concluído" deste spec e as de `diary-unschedule` e `training-adjustments` descrevem a regra antiga, e o `CLAUDE.md` ainda diz que a Progressão abre só as concluídas e cita o aviso antigo do dia

### Sensor e gates

App: 21 falhas, 17 mortas, 4 sobreviventes. Servidor: 6 falhas, 4 mortas, 2 sobreviventes. Cópias isoladas, removidas depois. App: typecheck 0, lint 0, 169 suítes e 2857 testes. Servidor: 389 testes e 42 subtestes aprovados.

Falta testar no aparelho. O repositório do servidor registrou a publicação durante esta verificação, o que não conferi.

### Segunda rodada (2026-12-07)

**Verifier**: o mesmo sub-agente independente, só sobre as correções. App `40d94a2`, servidor `a0740e64` (só testes).

**Result**: PASS (DIARY-40, com os dois resíduos abaixo. As DIARY-01 a 39 seguem como acima)

| Lacuna | Situação | Evidência |
| ------ | -------- | --------- |
| 1. Editar o treino muda o passado | Não alterada, decisão do responsável | Segue como na primeira rodada |
| 2. Falhas sobreviventes no app | Fechada | A07 morta (`training-detail.test.tsx`), A17 (`removal.test.ts`), A19 (`use-home.test.tsx`). A15, trocar só o desenho do ícone mantendo o `testID`, ainda sobrevive. A troca do marcador inteiro pelo de concluído é morta |
| 3. Sem `completed`, o app afirmava treino incompleto | Corrigida | `scheduled-dates.tsx` diz "Este treino já tem registros." e `use-home.ts` só marca como iniciado com `completed` falso. Voltar atrás em qualquer um é morto |
| 4. Falhas sobreviventes no servidor | Fechada | Treino sem exercícios e contagem no lugar do conjunto agora são mortas |
| 5. O aparelho compara quantidades por data | Resíduo aceito | Segue como na primeira rodada |
| 6. Documentação | Fechada, com duas sobras | `diary-unschedule/spec.md:79` ainda cita o aviso antigo, e o UNSCH-05 não menciona o texto usado quando o servidor não informa |

Aparelho: o responsável testou no Android que 7 de 8 não conclui e 8 de 8 conclui. iOS não foi testado.

Gates: app com typecheck 0, lint 0, 169 suítes e 2864 testes. Servidor com 391 testes e 42 subtestes aprovados. Falhas repetidas em cópias isoladas, removidas depois.
