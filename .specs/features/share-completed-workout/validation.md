# share-completed-workout Validation

**Data**: 2026-12-17
**Spec**: `.specs/features/share-completed-workout/spec.md`
**Diff range**: incremento `4fb6a74..af14c98` (T9 a T13 e as correções `c0cf32f`, `6015e07`, `771dec7` e `af14c98`), com regressão de SHARE-01 a SHARE-26
**Verifier**: sub-agente independente (autor diferente do verificador), rodada 4, pedida pelo responsável

**Result**: PASS

O ponto que bloqueava a rodada 3 fechou, os dois itens de polimento assumidos fecharam e o gate passa. Sobram lacunas de teste e casos de borda, nenhum deles contra um critério da spec no uso comum. O sensor deixou 5 faltas reais vivas. A regra da skill pede tarefa de correção para elas, e estão listadas abaixo. Foram julgadas não bloqueantes porque o código em execução se comporta como esperado em cada caso (sondas desta rodada), como na rodada 3.

Esta rodada ficou restrita a `771dec7..af14c98`. A evidência do restante vem das rodadas 1 a 3, com os números de linha atualizados.

---

## Lacunas da rodada 3

| Lacuna | Situação | Evidência |
| ------ | -------- | --------- |
| "p/" e "c/" dividiam o nome (SHARE-18) | Fechada. As quatro entradas da rodada 3 saem certas | `share-data.ts:85`, `:112`, `share-data.test.ts:80-82`, faltas R01 e R05 mortas |
| "Imagem salva." sob foto não salva, trocando de aba durante "Salvando…" | Fechada. As escolhas ficam travadas | `share-composer.tsx:126`, `:190`, `share-photo.test.tsx:173`, `:185`, falta C04 morta |
| Frase antiga no `CLAUDE.md` sobre a mensagem | Fechada | `CLAUDE.md` (item "Compartilhar treino"), igual a `design.md:167` e a `share-composer.tsx:133` |

Hermes: `hermesc` compila as duas expressões com `lookbehind` e recusa uma expressão quebrada, então a sintaxe é aceita. Não há VM do Hermes na máquina para executar, e a execução foi conferida só no Node.

---

## Defeitos procurados em `af14c98`

| Verificação | Resultado |
| ----------- | --------- |
| Abas, modelos, formatos, estilos, frase, carimbo, cor, lugar, moldura, zoom, trocar e remover foto | Travados: `share-composer.tsx:190-216`, `photo-panel.tsx:60-93` |
| Dedo e leitor de tela sobre a foto | Travados: `photo-stage.tsx:81-82`, `:103` |
| Alternadores de nome e de relógio | Travados: `share-composer.tsx:243`, `:247` (sonda: o toque na linha não muda nada) |
| Volta depois de falha, permissão negada, sem compartilhamento e sucesso | Tudo liberado (sonda com os quatro casos). `share-composer.tsx:134`, e `export.ts` não rejeita |
| Mensagem | Sucesso preso à imagem do toque, falha dita sobre a imagem atual: `share-composer.tsx:133`, faltas C02 e C03 mortas |

---

## O que sobra, por ordem

Nada bloqueia o PASS contra a spec.

### 1. "Buscar dados do relógio" e "Tentar de novo" do topo continuam tocáveis durante a geração
- `src/app/compartilhar/[date].tsx:56-57` monta o cabeçalho sem saber de `busy` (`share-composer.tsx:189`).
- Reproduzido: com "Gerando imagem…" na tela, "Buscar dados do relógio" está habilitado, e o toque leva minutos, kcal e zona para a arte.
- O SHARE-07 fala em travar as **escolhas**, e buscar dados não é uma escolha. Quem lê "nada que muda a imagem fica tocável" considera o item aberto.

### 2. Salvar pode terminar sem "Imagem salva." (SHARE-16)
- `src/features/share/components/share-composer.tsx:133` compara com os dados do **toque**, não com os da captura.
- Entrada reproduzida: tocar em "Salvar imagem", os dados do relógio chegarem com o pedido de permissão ainda aberto, permitir. A imagem gravada já tem o bloco do relógio, igual à da tela, e nada é dito.
- Exige dado chegando entre o toque e o fim da gravação, janela curta. Antes de `af14c98` a frase aparecia.

### 3. Testes que não protegem o que dizem (tarefas de correção)
- `tests/share/share-data.test.ts:85`, "a slash before a number": com "3/4" o `lookbehind` já impede a divisão, e a falta R04 sobrevive. Usar "Semana 13/14 de força máxima para membros inferiores" (com a falta mostra "Semana 13 +1").
- `tests/share/share-data.test.ts:84`, "no slash left hanging at the cut": o corte no espaço tira "de/" antes da limpeza, e a falta R06 sobrevive. Usar "Fortalecimento de base para correr de/ 2 km" (com a falta termina em "de/…").
- `tests/share/share-photo.test.tsx:173`: o teste lê o estado "desabilitado" e não toca na linha. Sem `disabled` em `share-composer.tsx:243`, o toque troca o nome durante a geração e a suíte passa (C15). Falta um `fireEvent.press` na linha.
- Faltas R02 (nome que começa com "c/") e R07 ("c/," no corte) sem teste.

### 4. Barra de abreviação colada em vírgula ou "+" ainda divide
- `src/features/share/domain/share-data.ts:85` exige começo ou espaço antes da letra solta.
- "Peito,c/ halteres,tríceps na polia,ombros" mostra "Peito, c, halteres +2". "Força+p/ iniciantes+core+mobilidade geral" mostra "Força, p, iniciantes +2". "Adaptação p / iniciantes com ênfase em core" mostra "Adaptação p +1".
- Digitação incomum, e não veio de `af14c98`. Para os dois primeiros, `(?<!(?<![a-zà-ÿ0-9])[a-zà-ÿ0-9])\/` foi conferida no Node. Falta rodar a suíte com ela.

### 5. Handoff desatualizado
- `.specs/STATE.md:104-107` ainda diz que a reprovação aguarda a decisão do responsável.

### Abertos da rodada 3, não reavaliados
- Falha do mês anterior na busca do relógio também diz "Não foi possível buscar".
- Sair durante "Salvando…" com a galeria falhando deixa o arquivo no cache até a próxima saída.
- Tamanhos e janela da Moldura só são vistos no navegador.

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
| SHARE-07 | Erro, "Tentar de novo" e escolhas travadas | `share-photo.test.tsx:143` `getByText('Não foi possível gerar a imagem.')`, `:185` `expect(choices()).not.toContain(false)` | PASS |
| SHARE-08 | Conquista em Stories | `share-composer.test.tsx:22` | PASS |
| SHARE-09 | Sem botão se falta exercício | `share-route.test.tsx:156`, `:428` | PASS |
| SHARE-10 | Offline usa a cópia | `share-route.test.tsx:165` | PASS |
| SHARE-11 | Nome sai e a escolha fica | `share-composer.test.tsx:50`, `share-route.test.tsx:253` | PASS |
| SHARE-12 | Só o primeiro nome | `share-data.test.ts`, `photo-art.test.tsx:57` | PASS |
| SHARE-13 | Dado ausente sem bloco | `photo-art.test.tsx:192` | PASS |
| SHARE-14 | Logo sempre | `share-art.test.tsx:16`, `photo-art.test.tsx:57` | PASS |
| SHARE-15 | Nunca carga, esforço, bpm | `share-art.test.tsx:26`, `photo-art.test.tsx:69` | PASS |
| SHARE-16 | Grava e diz "Imagem salva." | `share-composer.test.tsx:86`, `share-photo.test.tsx:80` | PASS (ver item 2) |
| SHARE-17 | Explica e mantém o envio | `share-composer.test.tsx:95` | PASS |
| SHARE-18 | Principais e "+N", ou corte com "…" quando não é lista | `share-data.test.ts:80-85` `expect(headline(name)).toBe(shown)`, `:91`, `photo-art.test.tsx:91` | PASS (ver item 4) |
| SHARE-19 | Texto fixo e descrição do desenhado | `photo-art.test.tsx:82`, `:232` | PASS |
| SHARE-20 | Atividades em português | `share-art.test.tsx:43`, `photo-art.test.tsx:167` | PASS |
| SHARE-21 | Minutos, kcal, zona do Diário | `watch.test.ts:10`, `share-route.test.tsx:139` | PASS |
| SHARE-22 | Sem FC, sem zona | `watch.test.ts:14` | PASS |
| SHARE-23 | Desligar tira da arte e da imagem | `share-composer.test.tsx:50` | PASS |
| SHARE-24 | Sem dados no Diário, sem bloco | `watch.test.ts:26`, `share-route.test.tsx:296`, `:306` | PASS |
| SHARE-25 | kcal e zona do Diário, minutos da mesma atividade | `watch.test.ts:34-42` | PASS |
| SHARE-26 | Oferece a busca e diz o motivo | `share-route.test.tsx:322` | PASS |
| SHARE-27 | 3 principais e "+N" | `day-share.test.ts:79`, `share-data.test.ts:42` | PASS |
| SHARE-28 | Duas opções, começa na arte | `share-photo.test.tsx:47` | PASS |
| SHARE-29 | Duas fontes, sem enviar | `share-photo.test.tsx:55`, `:316` | PASS |
| SHARE-30 | Rodapé e 4 estilos | `share-photo.test.tsx:68`, `:325` | PASS |
| SHARE-31 | Arrasta e pinça de 1 a 3 | `share-photo.test.tsx:373`, `:419`, `photo.test.ts` | PASS |
| SHARE-32 | Botões e ações do leitor | `share-photo.test.tsx:472`, `:487` | PASS |
| SHARE-33 | Carimbo dentro das faixas | `photo-art.test.tsx:216`, `share-photo.test.tsx:444`, `:515` | PASS |
| SHARE-34 | "Trocar frase" e 3 cores | `share-photo.test.tsx:540` | PASS |
| SHARE-35 | Só os dados permitidos por estilo | `photo-art.test.tsx:112-116`, `:178`, `:184`, `:232` | PASS |
| SHARE-36 | Mesmos tamanhos | `share-photo.test.tsx:80` | PASS |
| SHARE-37 | Explica, "Abrir ajustes", galeria | `share-photo.test.tsx:567` | PASS |
| SHARE-38 | Desistir mantém, falha avisa | `share-photo.test.tsx:305`, `:586` | PASS |
| SHARE-39 | Sem envio e cópias apagadas | `share-photo.test.tsx:214`, `:271`, `:599-633` | PASS |
| SHARE-40 | "Trocar foto" e "Remover foto" | `share-photo.test.tsx:599` | PASS |

---

## Discrimination Sensor

Worktree temporária no scratchpad, removida ao fim. `git status --porcelain` e o hash do `git diff` da árvore real iguais antes e depois. Comando: `npx jest tests/share` (275 testes, todos verdes sem falta).

36 faltas nas linhas que `af14c98` mudou: **30 mortas, 6 vivas**, sendo 1 equivalente.

| Faltas | Onde | Situação |
| ------ | ---- | -------- |
| R01, R03, R05 | separador e corte em `share-data.ts` | Mortas |
| R02, R04, R06, R07 | idem | Vivas (item 3) |
| C01 a C14, C16, C18, C19 | travas e mensagem em `share-composer.tsx` | Mortas |
| C15 | `disabled` da linha do alternador | Viva (item 3) |
| C17 | `disabled` no `accessibilityState` da linha | Equivalente: o `Pressable` já copia `disabled` para o estado |
| P01 a P07 | `photo-panel.tsx` | Mortas |
| S01 a S03 | `photo-stage.tsx` | Mortas |

Na rodada 3 (incremento até `771dec7`): 61 faltas, 54 mortas. As 7 vivas eram N18, N19, N20, N24 e F15 (posição, que o Jest não vê), F13 (barra no fim do corte) e F16 (barra antes de número). F13 e F16 continuam vivas como R06 e R04, apesar dos dois testes novos.

---

## Encaixe no navegador

- Rodada 3, em `771dec7`: 26 460 variantes, **0 problemas** de sobreposição ou faixa coberta. Não refeito: `af14c98` não muda a arte e o nome continua com até 40 caracteres.
- É react-native-web no Chrome, não o motor do aparelho.

## Code Quality

| Princípio | Status |
| --------- | ------ |
| Mínimo e cirúrgico | OK |
| Sem escopo extra | OK |
| Segue os padrões | OK |
| Testes ligados a requisitos | OK, com as ressalvas do item 3 |
| Diretrizes | `CLAUDE.md` e `tasks.md` |

## Edge Cases

- [x] SHARE-18, corte do nome ("p/" e "c/" como se escreve em português)
- [x] SHARE-19, fonte grande e descrição
- [x] SHARE-20, Treino Livre
- [x] SHARE-27, 3 principais

## Gate Check

- **Comando**: `npm run typecheck && npm run lint && npm test`
- **Saída**: sem erro, 204 suítes, 3599 testes passaram, 0 falhas, 0 pulados (3587 na rodada 3, 3445 antes do incremento)

## Teste em aparelho

O responsável testou no Expo Go: tirar e escolher a foto funcionaram e os dados do relógio apareceram corretos. Não foram relatados a folha de compartilhamento, a gravação na galeria e os gestos. Seguem sem teste a captura do `TextPath`, TalkBack, VoiceOver e a fonte entre 1,2 e 1,4. O build precisa ser refeito por causa dos módulos novos.

## Requirement Traceability

| Requirement | Status |
| ----------- | ------ |
| SHARE-01 a SHARE-40 | Verified |

## Próximo passo

Opcional: três ajustes de teste (item 3), depois os itens 1 e 2. Em seguida, build nova e teste no aparelho.
