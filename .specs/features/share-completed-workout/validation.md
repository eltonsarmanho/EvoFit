# share-completed-workout Validation

**Data**: 2026-12-16
**Spec**: `.specs/features/share-completed-workout/spec.md`
**Diff range**: incremento `4fb6a74..6015e07` (T9 a T13, correções `c0cf32f` e dados do relógio `6015e07`), com regressão de SHARE-01 a SHARE-26
**Verifier**: sub-agente independente (autor diferente do verificador), rodada 2 de 3

**Result**: FAIL

O gate passa e a maior parte das lacunas da rodada 1 fechou. Reprova porque a lacuna 1 continua aberta, duas correções de `c0cf32f` trouxeram defeitos novos, `6015e07` trouxe outro na busca do relógio e um teste da rodada 1 (M37) segue sem provar nada.

---

## Histórico

| Rodada | Veredito | O que achou |
| ------ | -------- | ----------- |
| 1 a 3 (SHARE-01 a SHARE-26) | FAIL | Fechadas pela mudança de texto do SHARE-18 |
| 1 (feature inteira) | FAIL | 3 defeitos visíveis e 11 faltas injetadas vivas |
| 2 (esta) | FAIL | Este relatório |

## Lacunas da rodada 1

| # | Lacuna | Situação |
| - | ------ | -------- |
| 1 | Nome do aluno na faixa coberta (Performance, Stories) | **Aberta** (lacuna 1 abaixo). Os três nomes citados cabem, outros não |
| 2 | "Imagem salva." sobre foto não salva | Fechada nos casos citados (`share-photo.test.tsx:104-126`). Sobra a lacuna 4 |
| 3 | Moldura em Stories | Fechada: 0 problemas no navegador |
| 4 | Rolagem no Android | Fechada no código (`share-photo.test.tsx:239-255`). Falta aparelho |
| 5 | Testes que não discriminam | Parcial: M05, M08, M11 a M13, M16, M18, M21, M22 e M29 mortos. **M37 vivo** |
| 6 | Imagem gerada no cache | Fechada (`share-photo.test.tsx:128-147`). Sobra a lacuna 6 |
| 7 | Corte do nome longo | Os três exemplos fecharam. Trouxe a lacuna 2 |
| 8 | Carimbo anda menos que o dedo | Fechada (`share-photo.test.tsx:257-274`) |
| 9 | Foto que não decodifica | Fechada (`share-photo.test.tsx:162-171`) |
| Obs | Botões durante a geração, ponto e vírgula, junção repetida, rastreabilidade, texto do SHARE-35 | Fechadas |

---

## Lacunas, por severidade

### 1. Alta, regressão do incremento: nome do aluno na faixa coberta
- `src/features/share/components/art/performance-art.tsx:28`, `heroSize` sem relógio é `fit([112, 96])`. Em 4fb6a74 um nome de 25 a 45 letras usava 80.
- Entrada: "HIPERTROFIA MÁXIMA DE MEMBROS SUPERIORES" ou "MEMBROS SUPERIORES COMPLETO EM CIRCUITO", Performance, Stories, sem relógio. O nome ocupa y 558 a 578 (limite 569). Em 4fb6a74 os dois cabem.
- Correção conferida no navegador: `fit([112, 80])` deixa dentro todos os 16 nomes testados.

### 2. Média, regressão de `c0cf32f`: lista separada por " / " deixou de ser lista
- `src/features/share/domain/share-data.ts:84`. A barra só separa quando vêm logo dois caracteres sem espaço.
- Entrada: "Costas / Bíceps / Abdômen / Lombar / Antebraço" vira "Costas / Bíceps / Abdômen / Lombar /…". Esperado (SHARE-18): "Costas, Bíceps, Abdômen +2", que era o resultado antes.
- A barra solta no fim vem de `share-data.ts:105`, que não a remove.
- Nenhum teste separa por barra (N27 vivo).

### 3. Média, novo em `6015e07`: a busca diz "Nenhum dado" quando o Diário não foi lido
- `src/features/share/use-share-day.ts:135-136`. Só a leitura das atividades decide se a busca falhou, e agora kcal e zona vêm do calendário.
- Entrada reproduzida (teste de rota): relógio conectado, "Buscar dados do relógio", atividades respondem e `calendar/month` responde 500. Aparece "Nenhum dado do relógio nesta data." e não "Não foi possível buscar os dados do relógio. Tente de novo." (SHARE-26).

### 4. Média: a mensagem do resultado some quando não devia e fica quando não devia
- `src/features/share/components/share-composer.tsx:99-116`.
- Some (regressão de `c0cf32f`): tocar em "Compartilhar", trocar para "Feed 1:1" durante "Gerando imagem…" e a captura falhar. Não aparece erro nem "Tentar de novo" (SHARE-07). O mesmo apaga "Imagem salva." (SHARE-16).
- Fica: salvar, depois "Buscar dados do relógio" trazer os dados. A arte muda e "Imagem salva." continua, porque `drawn` não inclui `data`.

### 5. Média-baixa: a Capa escreve as séries duas vezes
- `src/features/share/domain/photo.ts:140`. `highlight` cai em `numbers[0]`, que são as séries.
- Entrada: sem relógio, nenhuma carga subiu e semana desconhecida (mês do calendário ilegível). A Capa desenha "7 EXERCÍCIOS · 24 SÉRIES" e embaixo "24 SÉRIES" (SHARE-35).

### 6. Baixa: sair durante a geração deixa a imagem com a foto no cache
- `src/features/share/export.ts:48` e `share-composer.tsx:110`. A limpeza roda antes de a captura terminar.
- Entrada reproduzida: "Compartilhar" com foto e voltar antes do fim. `releaseCapture` nunca é chamado e a folha de compartilhamento abre depois da saída (SHARE-39).

### 7. Média (testes): o que a suíte não pega
- `tests/share/photo-art.test.tsx:115`: `drawn()` inclui o `accessibilityLabel`, que já diz "Zona 3". A zona pode sumir do Rodapé com a suíte verde (M37, pela segunda rodada).
- Na aba "Arte EvoFit" nada testa a limpeza da mensagem por formato, modelo, frase ou relógio, nem pelo carimbo na foto (N03, N05, N06, N07, N09).
- Ver as demais no Sensor.

### 8. Baixa
- `share-data.ts:4` ainda diz "strength activity".
- `tests/share/share-photo.test.tsx:28` usa ponto e vírgula entre frases.
- Parênteses dentro de parênteses: "Pernas (quadríceps (vasto) e posterior) e panturrilha completa" vira "Pernas, posterior) +1".
- Duas atividades com a mesma FC média e máxima: os minutos são os da mais longa, que pode não ser a do Diário (`watch.ts:30`, W03 vivo).

---

## Spec-Anchored Acceptance Criteria

Caminhos relativos a `tests/share/`.

| Req | Resultado esperado | Evidência | Resultado |
| --- | ------------------ | --------- | --------- |
| SHARE-01 | Botão abaixo de "Abrir treino" | `share-route.test.tsx:397` | PASS |
| SHARE-02 | Concluído sem séries | `share-route.test.tsx:408`, `day-share.test.ts:47` | PASS |
| SHARE-03 | Prévia antes de enviar | `share-composer.test.tsx:22`, `share-route.test.tsx:126` | PASS |
| SHARE-04 | 3 modelos, 2 formatos | `share-art.test.tsx:16`, `share-composer.test.tsx:30` | PASS |
| SHARE-05 | PNG nos tamanhos e folha | `export.test.ts:28`, `share-composer.test.tsx:109` | PASS |
| SHARE-06 | "Gerando imagem…" sem segundo toque | `share-composer.test.tsx:69`, `:119` | PASS |
| SHARE-07 | Erro e "Tentar de novo" | `share-composer.test.tsx:69` | Lacuna 4 |
| SHARE-08 | Conquista em Stories | `share-composer.test.tsx:22` | PASS |
| SHARE-09 | Sem botão se falta exercício | `share-route.test.tsx:156`, `:416` | PASS |
| SHARE-10 | Offline usa a cópia | `share-route.test.tsx:165` | PASS |
| SHARE-11 | Nome sai e a escolha fica | `share-composer.test.tsx:50`, `share-route.test.tsx:253` | PASS |
| SHARE-12 | Só o primeiro nome | `share-data.test.ts`, `photo-art.test.tsx:57` | PASS |
| SHARE-13 | Dado ausente sem bloco | `photo-art.test.tsx:183` | PASS |
| SHARE-14 | Logo sempre | `share-art.test.tsx:16`, `photo-art.test.tsx:57` | PASS |
| SHARE-15 | Nunca carga, esforço, bpm | `share-art.test.tsx:26`, `photo-art.test.tsx:69` | PASS |
| SHARE-16 | Grava e diz "Imagem salva." | `share-composer.test.tsx:86`, `share-photo.test.tsx:80` | PASS (lacuna 4) |
| SHARE-17 | Explica e mantém o envio | `share-composer.test.tsx:95` | PASS |
| SHARE-18 | Principais e "+N", ou corte com "…" | `share-data.test.ts`, `photo-art.test.tsx:91` | Lacuna 2 |
| SHARE-19 | Texto fixo e descrição do desenhado | `photo-art.test.tsx:82`, `:223` | PASS |
| SHARE-20 | Atividades em português | `share-art.test.tsx:43`, `photo-art.test.tsx:166` | PASS |
| SHARE-21 | Minutos, kcal, zona do Diário | `watch.test.ts:10`, `share-route.test.tsx:139` `toContain('52 minutos, 386 kcal, Zona 3 moderada')` | PASS |
| SHARE-22 | Sem FC, sem zona | `watch.test.ts:14` `zone: null` | PASS |
| SHARE-23 | Desligar tira da arte e da imagem | `share-composer.test.tsx:50` | PASS |
| SHARE-24 | Sem dados no Diário, sem bloco | `watch.test.ts:26`, `share-route.test.tsx:296`, `:306` | PASS |
| SHARE-25 | kcal e zona do Diário, minutos da mesma atividade | `watch.test.ts:34` | PASS (W03 vivo) |
| SHARE-26 | Oferece a busca e diz o motivo | `share-route.test.tsx:322-391` | Lacuna 3 |
| SHARE-27 | 3 principais e "+N" | `day-share.test.ts:79`, `share-data.test.ts` | PASS |
| SHARE-28 | Duas opções, começa na arte | `share-photo.test.tsx:47` | PASS |
| SHARE-29 | Duas fontes, sem enviar | `share-photo.test.tsx:55`, `:173` | PASS |
| SHARE-30 | Rodapé e 4 estilos | `share-photo.test.tsx:68`, `:182` | PASS |
| SHARE-31 | Arrasta e pinça de 1 a 3 | `share-photo.test.tsx:230`, `:276`, `photo.test.ts` | PASS |
| SHARE-32 | Botões e ações do leitor | `share-photo.test.tsx:329`, `:344` | PASS |
| SHARE-33 | Carimbo dentro das faixas | `photo-art.test.tsx:207`, `share-photo.test.tsx:301`, `:372` | PASS |
| SHARE-34 | "Trocar frase" e 3 cores | `share-photo.test.tsx:397` | PASS |
| SHARE-35 | Só os dados permitidos por estilo | `photo-art.test.tsx:112`, `:177`, `:223` | Lacuna 5 e M37 |
| SHARE-36 | Mesmos tamanhos | `share-photo.test.tsx:80` | PASS |
| SHARE-37 | Explica, "Abrir ajustes", galeria | `share-photo.test.tsx:424` | PASS |
| SHARE-38 | Desistir mantém, falha avisa | `share-photo.test.tsx:162`, `:443` | PASS |
| SHARE-39 | Sem envio e cópias apagadas | `share-photo.test.tsx:456-500`, `:136` | Lacuna 6 |
| SHARE-40 | "Trocar foto" e "Remover foto" | `share-photo.test.tsx:456` | PASS |

---

## Discrimination Sensor

Worktrees temporárias no scratchpad, removidas ao fim. `git status --porcelain` e o hash do `git diff` da árvore real iguais antes e depois. Comando: `npx jest tests/share tests/diary tests/ui`.

47 faltas, **34 mortas e 13 vivas**: FAIL.

| Sobrevivente | Arquivo | Falta injetada |
| ------------ | ------- | -------------- |
| M37 | `photo-art.tsx` | Zona some do Rodapé |
| N03, N05, N06, N07 | `share-composer.tsx:99` | `drawn` sem formato, relógio, frase ou modelo |
| N09 | `share-composer.tsx:99` | `drawn` sem o carimbo |
| N27 | `share-data.ts:84` | Barra nunca separa |
| W03 | `watch.ts` | FC máxima não comparada |
| N18, N19, N20, N24 | arte | Tamanhos e janela da Moldura de volta aos valores com defeito (só o navegador vê) |
| N26 | `share-composer.tsx` | Estilos sem a grade em duas linhas |

---

## Encaixe no navegador (sem aparelho)

- 13 608 variantes em `c0cf32f` (os arquivos da arte não mudaram em `6015e07`), com nomes, atividades, relógio até 599 minutos, frases e molduras escolhidos pelo verificador: 3 com problema, todas na lacuna 1.
- Moldura, Capa, Rodapé, Carimbo, Conquista e Minimalista: sem sobreposição e sem nada nas faixas cobertas.
- É react-native-web no Chrome, não o motor do aparelho.

## Code Quality

| Princípio | Status |
| --------- | ------ |
| Mínimo e cirúrgico | OK |
| Sem escopo extra | OK |
| Segue os padrões | OK, salvo a lacuna 8 |
| Asserções iguais à spec | Ver M37 |
| Testes ligados a requisitos | OK |
| Diretrizes | `CLAUDE.md` e `tasks.md`. A regra "58 em cima e 71 embaixo" é quebrada pela lacuna 1 |

## Edge Cases

- [ ] SHARE-18, corte do nome (lacuna 2)
- [x] SHARE-19, fonte grande e descrição
- [x] SHARE-20, Treino Livre
- [x] SHARE-27, 3 principais

## Gate Check

- **Comando**: `npm run typecheck && npm run lint && npm test`
- **Saída**: sem erro, 204 suítes, 3571 testes passaram, 0 falhas, 0 pulados (3445 antes do incremento)

## Sem teste em aparelho

Captura da foto e do `TextPath`, nitidez com zoom, gestos contra rolagem e voltar pela borda, câmera, folha de compartilhamento, galeria, TalkBack, VoiceOver, fonte entre 1,2 e 1,4 e, para `6015e07`, um dia real com atividade "HIIT". O build precisa ser refeito por causa dos módulos novos.

## Requirement Traceability

| Requirement | Status |
| ----------- | ------ |
| SHARE-07, SHARE-18, SHARE-26, SHARE-35, SHARE-39 | Needs Fix (lacunas 4, 2, 3, 5 e 6) |
| Margens do Stories (premissa) | Needs Fix (lacuna 1) |
| Demais de SHARE-01 a SHARE-40 | Verified |

## Próximo passo

Corrigir as lacunas 1 a 5 com um teste para cada e trocar a asserção de M37 por uma busca de texto. A rodada 3 é a última antes de levar ao responsável.
