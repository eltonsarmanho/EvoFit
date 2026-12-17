# share-completed-workout Validation

**Data**: 2026-12-16
**Spec**: `.specs/features/share-completed-workout/spec.md`
**Diff range**: incremento `4fb6a74..b6ee68a` (T9 a T13), com regressão de SHARE-01 a SHARE-26
**Verifier**: sub-agente independente (autor diferente do verificador)

**Result**: FAIL

Os 40 requisitos funcionam no caminho principal e o gate passa. Reprova por três defeitos que o aluno vê (um deles é regressão deste incremento) e por 11 faltas injetadas que a suíte não pega.

---

## Histórico

| Rodada | Veredito | O que achou |
| ------ | -------- | ----------- |
| 1 a 3 (SHARE-01 a SHARE-26) | FAIL | Na última, só faltava teste do antigo SHARE-18. O texto do requisito mudou e a falta está fechada (M30 a M34 mortos) |
| Esta (feature inteira) | FAIL | Este relatório |

---

## Lacunas, por severidade

### 1. Alta, regressão: Performance em Stories empurra o nome do aluno para a faixa coberta
- `src/features/share/components/art/performance-art.tsx:24` (`fit([44, 34])`, antes 30 para nomes de 25 a 45).
- Cenário: treino "Treino de Membros Superiores e Abdômen" (38 caracteres), sem relógio, Stories. O título quebra em 4 linhas e o nome "Maximiliano" termina em y 574, abaixo do limite 569. Em 4fb6a74 terminava em 568. O mesmo com "Treino de Membros Inferiores e Glúteos".
- Correção: voltar o segundo tamanho a 30 e conferir no navegador.
- Junto, anterior a este incremento (igual em 4fb6a74) e não visto nas rodadas 1 a 3: "OMBROS E COSTAS COM CORE" (24 caracteres, maiúsculas) leva o nome a y 587 sem relógio e 590 com relógio, porque `byNameLength` conta letras e não largura.

### 2. Alta: "Imagem salva." continua sobre uma foto que não foi salva
- `src/features/share/components/share-composer.tsx:82`, `:106-108` (o resultado só é limpo ao trocar de aba).
- Cenário reproduzido: salvar a foto A, "Trocar foto" para B. "Imagem salva." aparece sob B. Também depois de "Remover foto" e nova foto, e ao trocar de estilo. O aluno acha que B está na galeria.
- Correção: limpar o resultado ao chegar ou remover foto e ao trocar de estilo, modelo ou formato.

### 3. Média: Moldura em Stories não limita o bloco de texto
- `src/features/share/components/art/photo/photo-art.tsx:256-264`.
- Cenário: Treino Livre com "Treino intervalado (HIIT)", "Tênis ou beach tennis", "Treino de equilíbrio" e mais duas, frase "Fui sem vontade. Fiz mesmo assim.". As linhas descem até y 572 (limite 569) e o nome do aluno fica sobre a linha das atividades (6 unidades, 40 de largura com "Maximiliano"). Visto em captura do navegador.
- Correção: reduzir a foto da Moldura ou a frase, ou ancorar o bloco de texto acima da linha do nome.

### 4. Média, a conferir no Android: a rolagem nativa pode tomar o arrasto da foto
- `src/features/share/components/photo-stage.tsx:46-53`, `:77`. `grab` devolve `undefined`, então o React Native não bloqueia o respondedor nativo. Só `scrollEnabled={false}`, que chega depois de um novo desenho, segura a `ScrollView`.
- Cenário: arrasto vertical rápido na foto rola a página e a foto não se move.
- Correção: `return true` em `grab` e testar no aparelho.

### 5. Média: testes que não discriminam (ver Sensor)
- As margens de cima do Stories em Rodapé, Capa e Moldura podem ir para 14 a 20 unidades com a suíte verde. `tests/share/photo-art.test.tsx:104` só mede a de baixo.

### 6. Baixa: a imagem gerada, com a foto, fica no cache
- `src/features/share/export.ts:29` (`result: 'tmpfile'`, sem `releaseCapture`). SHARE-39 fala em "a cópia dela". A foto escolhida é apagada, o PNG composto não (no Android a biblioteca limpa ao encerrar o app).

### 7. Baixa: o corte do nome longo estraga alguns nomes
- `src/features/share/domain/share-data.ts:83`.
- "Série 3 x 12,5 com intervalo curto para força máxima geral" vira "Série 3 x 12 +1". "Membros inferiores (quadríceps, posterior, glúteos) e panturrilha" vira "Membros inferiores (quadríceps +3". "Treino A/B ..." vira "Treino A, B ...".

### 8. Baixa: o carimbo pode andar menos que o dedo
- `photo-stage.tsx:60` usa `look.stampAt` do último desenho, enquanto a foto usa atualização funcional. Com dois eventos antes de um desenho, o dedo anda 60 e o carimbo 30.

### 9. Baixa: foto que não decodifica não avisa
- `photo-art.tsx:104`, `Image` sem `onError`. A arte sai escura e "Compartilhar" continua ativo (SHARE-38 cobre só a falha do seletor).

### Observações sem severidade
- "Trocar foto" e "Remover foto" seguem ativos durante "Gerando imagem…" (`share-composer.tsx:184`).
- `photo-panel.tsx:78` usa ponto e vírgula entre frases, contra a regra do projeto.
- `domain/photo.ts` (`photoLines`) repete a junção "3 itens e +N" de `subtitle`.
- A tabela de rastreabilidade da spec ainda diz "Pending" para SHARE-27 a SHARE-40.

---

## Spec-Anchored Acceptance Criteria

Caminhos relativos a `tests/share/`.

| Req | Resultado esperado | Evidência | Resultado |
| --- | ------------------ | --------- | --------- |
| SHARE-01 | Botão abaixo de "Abrir treino" | `share-route.test.tsx:375`, `:379` | PASS |
| SHARE-02 | Concluído sem séries marcadas | `share-route.test.tsx:388`, `day-share.test.ts:47-48` | PASS |
| SHARE-03 | Prévia antes de qualquer envio | `share-composer.test.tsx:26-27` `not.toHaveBeenCalled` | PASS |
| SHARE-04 | 3 modelos em 2 formatos | `share-art.test.tsx:20`, `share-composer.test.tsx:35-37` | PASS |
| SHARE-05 | PNG nos dois tamanhos e folha | `export.test.ts:28`, `:45`, `share-composer.test.tsx:116` | PASS |
| SHARE-06 | "Gerando imagem…" sem segundo toque | `share-composer.test.tsx:76`, `:127` | PASS |
| SHARE-07 | Erro e "Tentar de novo" | `share-composer.test.tsx:79-83`, `export.test.ts:63-69` | PASS |
| SHARE-08 | Começa em Conquista, Stories | `share-composer.test.tsx:25` | PASS |
| SHARE-09 | Sem botão se falta exercício | `share-route.test.tsx:159-160`, `:396-397` | PASS |
| SHARE-10 | Offline usa a cópia | `share-route.test.tsx:174-175` | PASS |
| SHARE-11 | Nome sai e a escolha fica | `share-composer.test.tsx:58-60`, `:136-141`, `share-route.test.tsx:258` | PASS |
| SHARE-12 | Só o primeiro nome | `share-data.test.ts:48-51`, `share-art.test.tsx:22-23` | PASS |
| SHARE-13 | Dado ausente sem bloco | `share-data.test.ts:21-23`, `photo-art.test.tsx` `photoLines(bare)` | PASS |
| SHARE-14 | Logo sempre | `share-art.test.tsx:21`, `photo-art.test.tsx:56-65` | PASS |
| SHARE-15 | Nunca carga, esforço, observação, bpm | `share-art.test.tsx:30-31`, `photo-art.test.tsx` variantes | PASS |
| SHARE-16 | Grava e diz "Imagem salva." | `share-composer.test.tsx:91-92`, `share-photo.test.tsx:90-91` | PASS com defeito (lacuna 2) |
| SHARE-17 | Explica e mantém o envio | `share-composer.test.tsx:101-106`, `export.test.ts:84-86` | PASS |
| SHARE-18 | Até 40 inteiro, acima os principais ou corte com "…" | `share-data.test.ts:73-80`, `share-art.test.tsx:55-68`, `:91`, `photo-art.test.tsx:90` | PASS (limite 41 sem prova, M29) |
| SHARE-19 | Texto fixo e descrição do desenhado | `share-data.test.ts:87`, `photo-art.test.tsx:81`, `:206` | PASS |
| SHARE-20 | Atividades em português | `share-art.test.tsx:46-48` | PASS |
| SHARE-21 | Minutos, kcal, zona, sem relógio | `share-art.test.tsx:29-31`, `watch.test.ts:11` | PASS |
| SHARE-22 | Sem FC, sem zona | `watch.test.ts:19` | PASS |
| SHARE-23 | Desligar tira da arte e da imagem | `share-composer.test.tsx:59`, `share-photo.test.tsx:269` | PASS |
| SHARE-24 | Sem musculação, sem dados | `watch.test.ts:28-31` | PASS |
| SHARE-25 | A mais longa | `watch.test.ts:37` | PASS |
| SHARE-26 | Busca e diz o motivo | `share-route.test.tsx:309-364`, `watch-search.test.ts:29-66` | PASS |
| SHARE-27 | 3 principais e "+N", por número de exercícios | `share-data.test.ts:42-45`, `day-share.test.ts:79-83` | PASS |
| SHARE-28 | Duas opções, começa na arte | `share-photo.test.tsx:49-51` | PASS |
| SHARE-29 | Duas fontes, aviso, sem enviar | `share-photo.test.tsx:58-64` | PASS (fonte grande sem prova, M18) |
| SHARE-30 | Rodapé e 4 estilos nos 2 formatos | `share-photo.test.tsx:70-76` | PASS |
| SHARE-31 | Arrasta e pinça de 1 a 3, sem vão | `photo.test.ts:16`, `:49`, `share-photo.test.tsx:118-135` | PASS (lacuna 4) |
| SHARE-32 | Botões e ações do leitor | `share-photo.test.tsx:182-218` | PASS |
| SHARE-33 | Carimbo dentro das faixas, mudar, trocar, cor | `photo-art.test.tsx:190-204`, `share-photo.test.tsx:155-163`, `:230-243` | PASS |
| SHARE-34 | "Trocar frase" e 3 cores | `share-photo.test.tsx:248-259` | PASS |
| SHARE-35 | Só os dados que a arte pode mostrar, por estilo | `photo-art.test.tsx:160`, `:206-219` | Precisão da spec: Rodapé e Capa também mostram cargas e semana sem relógio. Zona desenhada no Rodapé sem prova (M37) |
| SHARE-36 | Mesmos tamanhos | `share-photo.test.tsx:85-88` | PASS |
| SHARE-37 | Explica, "Abrir ajustes", galeria | `share-photo.test.tsx:281-289`, `photo.test.ts:74` | PASS |
| SHARE-38 | Desistir mantém, falha avisa | `share-photo.test.tsx:297-302` | PASS (lacuna 9) |
| SHARE-39 | Sem envio e cópia apagada | `share-photo.test.tsx:317-349`, `photo.test.ts:91-96` | PASS (lacuna 6). "Sem envio" conferido por leitura: nenhum código da foto importa `services/api` |
| SHARE-40 | "Trocar foto" e "Remover foto" | `share-photo.test.tsx:311`, `:326-327` | PASS |

---

## Discrimination Sensor

Worktree temporária no scratchpad, removida ao fim. `git status --porcelain` e o hash do `git diff` da árvore real iguais antes e depois. Comando: `npx jest tests/share tests/diary tests/ui` (788 testes).

Mortos (24): M01 apagar fora do cache, M02 câmera negada, M03 EXIF, M04 cópia antiga mantida, M06, M07, M09 zoom 4, M10 faixa do carimbo, M14 rodapé da Moldura, M15 relógio desligado, M17 exportar a arte errada, M19, M20, M23 área do carimbo, M25, M26 ordem dos grupos, M27 quatro itens, M28 sem corte, M30 a M34 tamanhos por nome, M36 corte no meio da palavra.

| Sobrevivente | Arquivo | Falha |
| ------------ | ------- | ----- |
| M05 | `use-student-photo.ts:64` | Foto nova herda o enquadramento |
| M08 | `use-student-photo.ts:70` | Um só lugar do carimbo para os dois formatos |
| M11 a M13 | `photo-art.tsx:148`, `:209`, `:251` | Topo do Rodapé, da Capa e da Moldura dentro da faixa coberta |
| M16 | `photo-art.tsx:91` | Na Moldura a foto ignora o quadro |
| M18 | `share-composer.tsx:118` | "Compartilhar" sem foto com fonte grande |
| M21, M22 | `photo-stage.tsx` | Sem `onResponderTerminate`, ou cedendo o respondedor (a tela fica presa ou rola) |
| M29 | `share-data.ts:91` | Nome de 41 caracteres inteiro |
| M37 | `photo-art.tsx:170` | Zona some do Rodapé |

M24 (dedos guardados após soltar) é equivalente, porque `grab` já zera, e não conta.

**Profundidade**: ampliada. **Resultado**: 24 de 35 mortos, 11 sobreviventes: FAIL.

---

## Encaixe no navegador (sem aparelho)

- Fotos: 1078 variantes (10 casos, 4 estilos, 2 formatos, frases, cantos e palavras do carimbo). 12 com problema, todas na Moldura em Stories (lacuna 3).
- Modelos: cerca de 1500 variantes com as fontes do app. Fora nomes artificiais largos, só o Performance em Stories (lacuna 1). Conquista em Feed no Treino Livre cheio segue encostando no topo (y -1), já registrado na rodada 3.
- É react-native-web no Chrome, não o motor do aparelho.

---

## Code Quality

| Princípio | Status |
| --------- | ------ |
| Mínimo e cirúrgico | OK. Duas dependências novas, ambas usadas |
| Sem escopo extra | OK |
| Segue os padrões | Quase: ponto e vírgula em um comentário e uma junção repetida |
| Asserções iguais à spec | Ver SHARE-35 |
| Permissões | OK. Introspecção do Expo: câmera e fotos em pt-BR, `RECORD_AUDIO` e leitura de armazenamento removidos, sem microfone no iOS |
| Arquivos apagados | OK. Só dentro do cache do app, nunca o original. A câmera no Android apaga o próprio temporário |
| Diretrizes | `CLAUDE.md`, `tasks.md`. A regra "58 em cima e 71 embaixo" do `CLAUDE.md` é quebrada pelas lacunas 1 e 3 |

## Edge Cases

- [x] SHARE-18, corte do nome (ver lacuna 7)
- [x] SHARE-19, fonte grande e descrição
- [x] SHARE-20, Treino Livre
- [x] SHARE-27, 3 principais

## Gate Check

- **Comando**: `npm run typecheck && npm run lint && npm test`
- **Saída**: sem erro, 204 suítes, 3547 testes passaram, 0 falhas, 0 pulados (eram 3445)
- `npx expo-doctor`: 19 de 20. A falha é de versões de patch do SDK (`expo`, `expo-router` e outros), sem relação com este incremento

## Sem teste em aparelho

Captura da foto e do `TextPath` do carimbo, nitidez com zoom (o Android limita a decodificação), gestos contra rolagem e contra o voltar pela borda (iOS e Android), diálogos de câmera, app encerrado com a câmera aberta, folha de compartilhamento, gravação na galeria, TalkBack e VoiceOver, e os 4 nomes de estilo com fonte entre 1,2 e 1,4. O build precisa ser refeito por causa dos módulos novos.

## Requirement Traceability

| Requirement | Status |
| ----------- | ------ |
| SHARE-01 a SHARE-15, SHARE-17 a SHARE-34, SHARE-36 a SHARE-40 | Verified, com as lacunas acima |
| SHARE-16 | Needs Fix (lacuna 2) |
| SHARE-35 | Spec precisa dizer que Rodapé e Capa mostram cargas e semana |
| Margens do Stories (premissa) | Needs Fix (lacunas 1 e 3) |

## Próximo passo

Corrigir as lacunas 1 a 3 (mais o `return true` da 4) com um teste para cada, fechar M11 a M13 e M37, e conferir no aparelho.
