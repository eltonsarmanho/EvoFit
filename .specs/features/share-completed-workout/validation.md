# share-completed-workout Validation

**Data**: 2026-12-16
**Spec**: `.specs/features/share-completed-workout/spec.md`
**Diff range**: incremento `4fb6a74..771dec7` (T9 a T13 e as correções `c0cf32f`, `6015e07` e `771dec7`), com regressão de SHARE-01 a SHARE-26
**Verifier**: sub-agente independente (autor diferente do verificador), rodada 3 de 3

**Result**: FAIL

As lacunas da rodada 2 fecharam e o gate passa. Resta **um** defeito que impede o PASS, trazido pela correção da barra em `771dec7`. Como esta é a última rodada, a decisão vai ao responsável.

---

## Bloqueia o PASS

### 1. "p/" e "c/" viram separador de lista (SHARE-18), regressão de `771dec7`
- `src/features/share/domain/share-data.ts:84`. O `\s*` antes dos dois caracteres faz "p/ iniciantes" e "c/ halteres" dividirem o nome. São abreviações comuns de "para" e "com".
- Entradas (nomes com mais de 40 letras), reproduzidas:

| Nome | A arte mostra |
| ---- | ------------- |
| "Adaptação p/ iniciantes com ênfase em core" | "Adaptação p +1" |
| "Treino de força p/ membros inferiores e glúteos" | "Treino de força p, membros inferiores +1" |
| "Peito e tríceps c/ drop set e bi-set final" | "Peito, tríceps c, drop set +1" |
| "SUPERIORES c/ HALTERES E MÁQUINAS - SÉRIE B" | "SUPERIORES c, HALTERES, MÁQUINAS +1" |

- Esperado pela spec: corte numa palavra com "…" quando não é uma lista. Em `6015e07` o primeiro nome não se dividia.
- Correção: não separar quando há uma só letra antes da barra. A regra `(?<!(?:^|\s)[a-zà-ú])\/` foi conferida em Node (cobre "p/", "c/", "e/ou", "A/B" e mantém " / "). Falta conferir o `lookbehind` no Hermes. Pede um teste com "p/".

## Melhorias opcionais (não bloqueiam)

- Salvar na aba "Arte EvoFit" e abrir "Minha foto" durante "Salvando…": "Imagem salva." aparece sob a foto, que não foi salva. É consequência da escolha registrada no design, e a spec não trata disso. Desativar as escolhas durante a exportação resolveria.
- `CLAUDE.md` ainda diz que a mensagem pertence à imagem de que falou, e o design agora diz que ela aparece quando a exportação termina.
- Na busca do relógio, a falha do mês anterior (só usado na contagem da semana) também diz "Não foi possível buscar".
- Sair durante "Salvando…" com a galeria falhando deixa o arquivo no cache até a próxima saída da tela de compartilhar.
- Testes: barra deixada no corte (F13) e barra antes de número (F16) sem teste.
- Testes: tamanhos e janela da Moldura só são vistos no navegador (N18, N19, N20, N24, F15).

---

## Lacunas da rodada 2

| # | Lacuna | Situação e evidência |
| - | ------ | -------------------- |
| 1 | Nome na faixa coberta (Performance) | Fechada: `performance-art.tsx:28` `fit([112, 80])`, 0 problemas em 26 460 variantes |
| 2 | Lista com " / " | Fechada: `share-data.test.ts:76-77`. Trouxe a falha acima |
| 3 | "Nenhum dado" com o calendário falhando | Fechada: `use-share-day.ts:137`, `share-route.test.tsx:349`, F07 morto |
| 4 | Mensagem que some ou fica | Fechada: `share-photo.test.tsx:142-211`, F01 e F02 mortos |
| 5 | Capa com as séries duas vezes | Fechada: `photo-art.test.tsx:184`, F14 morto |
| 6 | Sair durante a geração | Fechada: `export.ts:64`, `share-photo.test.tsx:167`, F03 a F06 mortos. Conferido também saindo antes da captura: nenhuma folha abre e o arquivo sai |
| 7 | M37, N03, N05, N06, N07, N09, N26, N27, W03 | Todos mortos |
| 8 | Comentário, ponto e vírgula, parênteses aninhados, atividade errada | Fechada: `share-data.test.ts:78-79`, `watch.test.ts:39-42`, F08 a F11 mortos |

---

## Spec-Anchored Acceptance Criteria

Caminhos relativos a `tests/share/`.

| Req | Resultado esperado | Evidência | Resultado |
| --- | ------------------ | --------- | --------- |
| SHARE-01 | Botão abaixo de "Abrir treino" | `share-route.test.tsx:409` | PASS |
| SHARE-02 | Concluído sem séries | `share-route.test.tsx:420`, `day-share.test.ts:47` | PASS |
| SHARE-03 | Prévia antes de enviar | `share-composer.test.tsx:22`, `share-route.test.tsx:126` | PASS |
| SHARE-04 | 3 modelos, 2 formatos | `share-art.test.tsx:16`, `share-composer.test.tsx:30` | PASS |
| SHARE-05 | PNG nos tamanhos e folha | `export.test.ts:28`, `share-composer.test.tsx:109` | PASS |
| SHARE-06 | "Gerando imagem…" sem segundo toque | `share-composer.test.tsx:69`, `:119` | PASS |
| SHARE-07 | Erro e "Tentar de novo" | `share-composer.test.tsx:69`, `share-photo.test.tsx:142` | PASS |
| SHARE-08 | Conquista em Stories | `share-composer.test.tsx:22` | PASS |
| SHARE-09 | Sem botão se falta exercício | `share-route.test.tsx:156`, `:428` | PASS |
| SHARE-10 | Offline usa a cópia | `share-route.test.tsx:165` | PASS |
| SHARE-11 | Nome sai e a escolha fica | `share-composer.test.tsx:50`, `share-route.test.tsx:253` | PASS |
| SHARE-12 | Só o primeiro nome | `share-data.test.ts`, `photo-art.test.tsx:57` | PASS |
| SHARE-13 | Dado ausente sem bloco | `photo-art.test.tsx:192` | PASS |
| SHARE-14 | Logo sempre | `share-art.test.tsx:16`, `photo-art.test.tsx:57` | PASS |
| SHARE-15 | Nunca carga, esforço, bpm | `share-art.test.tsx:26`, `photo-art.test.tsx:69` | PASS |
| SHARE-16 | Grava e diz "Imagem salva." | `share-composer.test.tsx:86`, `share-photo.test.tsx:80`, `:154` | PASS |
| SHARE-17 | Explica e mantém o envio | `share-composer.test.tsx:95` | PASS |
| SHARE-18 | Principais e "+N", ou corte com "…" quando não é lista | `share-data.test.ts:68-84`, `photo-art.test.tsx:91` | **FALHA** com "p/" e "c/" |
| SHARE-19 | Texto fixo e descrição do desenhado | `photo-art.test.tsx:82`, `:232` | PASS |
| SHARE-20 | Atividades em português | `share-art.test.tsx:43`, `photo-art.test.tsx:167` | PASS |
| SHARE-21 | Minutos, kcal, zona do Diário | `watch.test.ts:10`, `share-route.test.tsx:139` | PASS |
| SHARE-22 | Sem FC, sem zona | `watch.test.ts:14` | PASS |
| SHARE-23 | Desligar tira da arte e da imagem | `share-composer.test.tsx:50` | PASS |
| SHARE-24 | Sem dados no Diário, sem bloco | `watch.test.ts:26`, `share-route.test.tsx:296`, `:306` | PASS |
| SHARE-25 | kcal e zona do Diário, minutos da mesma atividade | `watch.test.ts:34-42` | PASS |
| SHARE-26 | Oferece a busca e diz o motivo | `share-route.test.tsx:322` | PASS |
| SHARE-27 | 3 principais e "+N" | `day-share.test.ts:79`, `share-data.test.ts` | PASS |
| SHARE-28 | Duas opções, começa na arte | `share-photo.test.tsx:47` | PASS |
| SHARE-29 | Duas fontes, sem enviar | `share-photo.test.tsx:55`, `:269` | PASS |
| SHARE-30 | Rodapé e 4 estilos | `share-photo.test.tsx:68`, `:278` | PASS |
| SHARE-31 | Arrasta e pinça de 1 a 3 | `share-photo.test.tsx:326`, `:372`, `photo.test.ts` | PASS |
| SHARE-32 | Botões e ações do leitor | `share-photo.test.tsx:425`, `:440` | PASS |
| SHARE-33 | Carimbo dentro das faixas | `photo-art.test.tsx:216`, `share-photo.test.tsx:397`, `:468` | PASS |
| SHARE-34 | "Trocar frase" e 3 cores | `share-photo.test.tsx:493` | PASS |
| SHARE-35 | Só os dados permitidos por estilo | `photo-art.test.tsx:112-116`, `:178`, `:184`, `:232` | PASS |
| SHARE-36 | Mesmos tamanhos | `share-photo.test.tsx:80` | PASS |
| SHARE-37 | Explica, "Abrir ajustes", galeria | `share-photo.test.tsx:520` | PASS |
| SHARE-38 | Desistir mantém, falha avisa | `share-photo.test.tsx:258`, `:539` | PASS |
| SHARE-39 | Sem envio e cópias apagadas | `share-photo.test.tsx:167`, `:224`, `:552-586` | PASS |
| SHARE-40 | "Trocar foto" e "Remover foto" | `share-photo.test.tsx:552` | PASS |

---

## Discrimination Sensor

Worktree temporária no scratchpad, removida ao fim. `git status --porcelain` e o hash do `git diff` da árvore real iguais antes e depois. Comando: `npx jest tests/share tests/diary tests/ui` (828 testes).

61 faltas, **54 mortas e 7 vivas**. As 11 vivas da rodada 2 que têm efeito testável morreram. Sobrevivem:

| Sobrevivente | Falta injetada | Natureza |
| ------------ | -------------- | -------- |
| N18, N19, N20, N24, F15 | Tamanhos de texto e janela da Moldura de volta aos valores com defeito | Posição, que o Jest não vê |
| F13 | Barra deixada no fim do corte | Teste que falta |
| F16 | Barra antes de número separa | Teste que falta |

---

## Encaixe no navegador

- 26 460 variantes em `771dec7` (30 nomes de treino, atividades longas, relógio até 599 minutos, frases, molduras, 3 nomes de aluno): **0 problemas** de sobreposição ou faixa coberta.
- É react-native-web no Chrome, não o motor do aparelho.

## Code Quality

| Princípio | Status |
| --------- | ------ |
| Mínimo e cirúrgico | OK |
| Sem escopo extra | OK |
| Segue os padrões | OK |
| Testes ligados a requisitos | OK |
| Diretrizes | `CLAUDE.md` e `tasks.md` |

## Edge Cases

- [ ] SHARE-18, corte do nome ("p/" e "c/")
- [x] SHARE-19, fonte grande e descrição
- [x] SHARE-20, Treino Livre
- [x] SHARE-27, 3 principais

## Gate Check

- **Comando**: `npm run typecheck && npm run lint && npm test`
- **Saída**: sem erro, 204 suítes, 3587 testes passaram, 0 falhas, 0 pulados (3445 antes do incremento)

## Teste em aparelho

O responsável testou no Expo Go: tirar e escolher a foto funcionaram e os dados do relógio apareceram corretos. Não foram relatados a folha de compartilhamento, a gravação na galeria e os gestos. Seguem sem teste a captura do `TextPath`, TalkBack, VoiceOver e a fonte entre 1,2 e 1,4. O build precisa ser refeito por causa dos módulos novos.

## Requirement Traceability

| Requirement | Status |
| ----------- | ------ |
| SHARE-18 | Needs Fix |
| Demais de SHARE-01 a SHARE-40 | Verified |

## Próximo passo

Levar ao responsável. A correção é de uma regra e um teste, conferidos pelos testes de nome em `tests/share/share-data.test.ts`.
