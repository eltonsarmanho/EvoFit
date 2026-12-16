# share-completed-workout Validation (iteração 3 de 3)

**Data**: 2026-12-16
**Spec**: `.specs/features/share-completed-workout/spec.md`
**Diff range**: `main..HEAD` (65411b5 a f63558c), branch `feat/share-completed-workout`
**Verifier**: sub-agente independente (autor diferente do verificador)

**Result**: FAIL

O comportamento está correto nos 26 requisitos, pelo que os testes e a medição no navegador conseguem ver. O defeito da iteração 2 foi corrigido. O que reprova é a prova: desfazer a redução do título ou do número grande do Performance sem relógio (o próprio caso da iteração 2) deixa a suíte verde e devolve o nome do aluno à faixa coberta. Falta só teste, cerca de 15 linhas, sem mudar o código do app.

Esta é a terceira e última iteração. A decisão sobe para o responsável.

---

## Histórico

| Iteração | Veredito | O que achou |
| -------- | -------- | ----------- |
| 1 | FAIL | Códigos internos no Treino Livre, atividades ausentes em dois modelos, "nenhum treino" sem busca, faixas cobertas do Stories, descrição diferente da arte, Diário e tela discordando, testes que não discriminavam. Corrigido em 93fbf4e, menos as faixas no Performance |
| 2 | FAIL | Performance em Stories empurrava o nome para fora (SHARE-18), testes cegos à posição, semana e cargas ilegíveis sem prova, espera do nome sem teste, dois botões primários. 38 de 42 mutantes mortos. Corrigido em f63558c |
| 3 | FAIL | Este relatório |

---

## Lacunas da iteração 2

| # | Lacuna | Situação | Prova |
| - | ------ | -------- | ----- |
| 1 | Performance em Stories empurrava o nome para fora | Corrigida no comportamento. Prova incompleta | 1704 casos desenhados sem nome fora da área. Três blocos numa fileira: `share-art.test.tsx:91`, G01 morto. Redução por tamanho do nome sem teste no caso sem relógio (G07, G08) |
| 2 | Testes não veem posição | Aceita como resíduo, com condição | Ver "Resíduo da posição" |
| 3 | Semana com um mês sem leitura | Fechada | `share-route.test.tsx:245-246`, G13 morto |
| 4 | Cargas ilegíveis no Diário | Fechada | `share-route.test.tsx:418`, G15 morto |
| 5 | Arte antes de ler a escolha do nome | Fechada | `share-route.test.tsx:272`, G14 morto |
| 6 | Segundo botão primário | Fechada | `share-route.test.tsx:288-289`, G02 e G03 mortos |

**Regressões do commit f63558c**: nenhuma encontrada. O `StaleLabel` sem `retryVariant` continua primário nas outras telas (`button.tsx` usa `primary` como padrão), inclusive no Diário.

---

## Spec-Anchored Acceptance Criteria

Caminhos de teste relativos a `tests/share/`.

| Req | Resultado esperado | Evidência (teste e asserção) | Resultado |
| --- | ------------------ | ---------------------------- | --------- |
| SHARE-01 | Botão abaixo de "Abrir treino" | `share-route.test.tsx:375` índice maior, `:379` `toHavePathname` | PASS |
| SHARE-02 | Concluído sem séries marcadas | `share-route.test.tsx:388`, `day-share.test.ts:47-48` | PASS |
| SHARE-03 | Prévia antes de qualquer envio | `share-composer.test.tsx:26-27` `not.toHaveBeenCalled` | PASS |
| SHARE-04 | 3 modelos em 2 formatos | `share-art.test.tsx:20`, `share-composer.test.tsx:35-37` | PASS |
| SHARE-05 | PNG 1080×1920 ou 1080×1080 e folha | `export.test.ts:28`, `:45`, `share-composer.test.tsx:116` | PASS |
| SHARE-06 | "Gerando imagem…" e sem segundo toque | `share-composer.test.tsx:76`, `:127` `toHaveBeenCalledTimes(1)` | PASS |
| SHARE-07 | Erro e "Tentar de novo" | `share-composer.test.tsx:79-83`, `export.test.ts:63-69` | PASS |
| SHARE-08 | Começa em Conquista, Stories | `share-composer.test.tsx:25` | PASS |
| SHARE-09 | Sem botão se falta exercício | `share-route.test.tsx:159-160`, `:396-397` | PASS |
| SHARE-10 | Offline usa a cópia guardada | `share-route.test.tsx:174-175` | PASS |
| SHARE-11 | Nome sai e a escolha é lembrada | `share-composer.test.tsx:58-60`, `:136-141`, `share-route.test.tsx:258` | PASS |
| SHARE-12 | Só o primeiro nome | `share-data.test.ts:46`, `share-art.test.tsx:22-23` | PASS |
| SHARE-13 | Dado ausente sem bloco | `share-data.test.ts:21-23` | PASS |
| SHARE-14 | Logo oficial sempre | `share-art.test.tsx:21` | PASS |
| SHARE-15 | Nunca carga, esforço, observação, bpm | `share-art.test.tsx:30-31` | PASS |
| SHARE-16 | Grava e diz "Imagem salva." | `share-composer.test.tsx:91-92`, `export.test.ts:77-78` | PASS |
| SHARE-17 | Explica e mantém o compartilhamento | `share-composer.test.tsx:101-106`, `export.test.ts:84-86` | PASS |
| SHARE-18 | Nome longo quebra e tudo fica dentro, até 255 | `share-art.test.tsx:59-65` só com `watched` e só o título, `share-data.test.ts:61` | **GAP de teste** (comportamento conferido no navegador) |
| SHARE-19 | Texto fixo e descrição do desenhado | `share-data.test.ts:71-80`, `tests/ui/large-font.test.tsx:73` | PASS |
| SHARE-20 | Atividades em português nos três modelos | `share-art.test.tsx:46-48`, `share-data.test.ts:80` | PASS |
| SHARE-21 | Minutos, kcal e zona, sem o relógio | `share-art.test.tsx:29-31`, `watch.test.ts:11` | PASS |
| SHARE-22 | Sem FC, sem zona | `watch.test.ts:19` `toBeNull` | PASS |
| SHARE-23 | Desligar tira da arte e da imagem | `share-composer.test.tsx:59`, `share-art.test.tsx:39-40` | PASS |
| SHARE-24 | Sem musculação, sem os três dados | `watch.test.ts:28-31` | PASS |
| SHARE-25 | A mais longa | `watch.test.ts:37` | PASS |
| SHARE-26 | Busca, atualiza e diz o motivo | `share-route.test.tsx:309-364`, `watch-search.test.ts:29-66` | PASS |

**Resultado**: 25 PASS, 1 com lacuna de teste (SHARE-18). Nenhum comportamento em falta.

**Nota de processo**: o texto de SHARE-06, 11, 18, 19, 20 e 26 mudou depois da aprovação da spec (93fbf4e e f63558c). As mudanças deixam os critérios mais precisos. Vale confirmar com o responsável.

---

## Medição do encaixe (sem aparelho)

O harness do autor (fora do repositório) foi lido e rodado numa cópia: 0 de 492 com problemas. Ele mede o que diz para texto e logo, mas não mede caixas pintadas, palavras quebradas, outras zonas, outras frases nem nomes próprios longos. Uma passada mais estrita, com essas medidas e valores maiores, desenhou 1704 casos no Chrome com as fontes carregadas.

- Nenhuma sobreposição, palavra quebrada ao meio, caixa fora da arte ou invasão da faixa escura do Conquista.
- Nenhum nome de treino, de 5 a 255 caracteres, tirou um bloco da arte ou da área segura do Stories.
- Os avisos de vazamento lateral vinham de espaços pendurados no fim da linha (conferido em 10 casos representativos, medindo só as palavras).
- Dois casos de borda, na lista de lacunas (2 e 3).

É uma aproximação do motor do React Native, não um teste em aparelho.

### Resíduo da posição

Aceitável deixar a conferência de posição fora do repositório: o Jest não calcula o desenho, e um navegador só para isso seria uma dependência desproporcional. A condição é o Jest fixar as escolhas de que o desenho depende (margens, fileira única, tamanhos por nome). Margens e fileira estão fixadas. Os tamanhos, só em parte (lacuna 1).

---

## Discrimination Sensor

Worktree temporária no scratchpad, removida ao fim. `git status --porcelain` e o hash do `git diff` da árvore real iguais antes e depois. Comando: `npx jest tests/share tests/diary tests/ui` (686 testes).

| # | Alvo | Falha injetada | Morto? |
| - | ---- | -------------- | ------ |
| G01 | `performance-art.tsx:112` | blocos voltam a duas fileiras | Sim |
| G02 | `compartilhar/[date].tsx:56` | sem `retryVariant` | Sim |
| G03 | `stale-label.tsx:28` | ignora `retryVariant` | Sim |
| G04 | `stale-label.tsx:28` | sempre secundário (atinge o Diário) | **Não** |
| G05-G06 | `share-data.ts` `byNameLength` | limite e última faixa | Sim (2) |
| G07 | `performance-art.tsx:25` | título sem redução, sem relógio | **Não** |
| G08 | `performance-art.tsx:28` | número grande sem redução | **Não** |
| G09 | `achievement-art.tsx:113` | anel sem redução | **Não** |
| G10 | `achievement-art.tsx:106` | frase sem redução | **Não** |
| G11-G12 | `achievement-art.tsx:53`, `minimal-art.tsx:17` | título sem redução no Stories | Sim (2) |
| G13 | `use-share-day.ts:119` | `weekKnown: true` | Sim |
| G14 | `use-share-day.ts:93` | arte antes da escolha do nome | Sim |
| G15 | `diario/[date].tsx:31` | cargas ilegíveis pedem para concluir | Sim |
| G16 | `share-art.tsx` | relógio desligado continua na arte | Sim |
| G17-G18 | `day-share.ts:60`, `watch.ts` | `some` no lugar de `every`, atividade curta | Sim (2) |

**Resultado**: 13 de 18 mortos, 5 sobreviventes.

Efeito dos sobreviventes, medido com o harness sobre o código mutado:

- G07: 28 de 82 casos do Performance em Stories quebram (nome do aluno coberto com 30 caracteres, fora da imagem com 77).
- G08: 8 de 164 casos do Performance quebram (nome do aluno na faixa coberta).
- G09 e G10: 0 de 82 casos do Conquista em Stories quebram. Não violam a spec.
- G04: muda só o estilo do botão nas outras telas, sem critério desta feature.

---

## Lacunas, por severidade

### 1. Bloqueia: a redução por tamanho do nome no Performance não é provada
- `tests/share/share-art.test.tsx:51-66` renderiza só `watched` e mede só o título. Código descoberto: `src/features/share/components/art/performance-art.tsx:21-28`.
- Cenário: alguém troca `fit([44, 30, 24, 19, 15])` por `44` ou fixa o número grande. A suíte fica verde e o aluno sem relógio, com um treino de 30 caracteres, publica um Stories com o nome coberto pelo campo de resposta.
- Correção (conferida só na worktree: passa no código atual, mata G07 e G08): no teste do Performance, repetir com `workout` e `watched`, nos dois formatos, e afirmar que o título e, no Stories, o número grande (`'7'`) diminuem com o nome longo.

### 2. Não bloqueia: Conquista em Feed no Treino Livre cheio encosta no topo
- `src/features/share/components/art/achievement-art.tsx:106-112`. O nome "Treino Livre" é curto, então nada encolhe quando as atividades ocupam três linhas.
- Cenário: "Treino intervalado (HIIT)", "Tênis ou beach tennis", "Treino de equilíbrio", "Treino funcional" e mais uma, com a frase "Fui sem vontade. Fiz mesmo assim.". A caixa da frase começa em y -1 de 360 e a margem de cima some. Nada aparece cortado no navegador. Conferir no aparelho.

### 3. Não bloqueia: primeiro nome de 24 letras sem espaço passa da borda
- `src/features/share/components/art/achievement-art.tsx`, linha do nome na faixa escura. No navegador, "mariafernandaalbuquerque" vai até x 366 de 360. No aparelho o motor provavelmente quebra a palavra. Caso improvável.

### 4. Não bloqueia: anel e frase sem teste de redução
- `achievement-art.tsx:106-120` (G09, G10). Não quebraram o encaixe nos casos medidos.

### 5. Não bloqueia: botão primário padrão do `StaleLabel` sem asserção
- `src/features/diary/components/stale-label.tsx:28` (G04).

---

## Code Quality

| Princípio | Status |
| --------- | ------ |
| Código mínimo e mudanças cirúrgicas | OK |
| Sem escopo extra | OK |
| Segue os padrões | OK |
| Dados por usuário | OK (`response_cache` com `user_id`) |
| Asserções iguais à spec | OK, menos a profundidade de SHARE-18 |
| Diretrizes seguidas | `CLAUDE.md`, `tasks.md` (matriz de testes) |

---

## Edge Cases

- [x] SHARE-18, nome longo: comportamento conferido no navegador, teste incompleto (lacuna 1)
- [x] SHARE-19, fonte grande e leitor de tela
- [x] SHARE-20, Treino Livre nos três modelos

---

## Gate Check

- **Comando**: `npm run typecheck && npm run lint && npm test`
- **Saída**: typecheck e lint sem erro, 201 suítes, 3445 testes passaram, 0 falhas, 0 pulados
- **Antes da feature**: 3324. **Iteração 1**: 3406. **Iteração 2**: 3440. **Agora**: 3445

---

## Sem teste em aparelho (não contam como falha)

Captura nativa (tamanho em pixels, fontes, SVG e logo na imagem), folha de compartilhamento, gravação na galeria, iOS e as faixas reais cobertas por cada rede. No navegador, a menor folga do Performance em Stories é de 0,4 unidade acima da faixa de baixo (com relógio). Vale olhar o nome do aluno num Android, onde a fonte ganha respiro próprio.

---

## Requirement Traceability Update

| Requirement | Status |
| ----------- | ------ |
| SHARE-01 a SHARE-17 | Verified |
| SHARE-18 | Needs Fix (teste) |
| SHARE-19 a SHARE-26 | Verified |

---

## Summary

**Geral**: comportamento pronto, prova incompleta em um ponto.

**Próximo passo**: o responsável decide entre aplicar o teste da lacuna 1 (recomendado) ou aceitar o resíduo.
