# Validação de single-load

**Result**: PASS (com lacunas de teste para virar tarefas de correção, nenhuma de comportamento do produto)

**Verificador**: independente do autor, 2026-12-11. **Intervalo**: `cf1ff04`, `63333a7`, `1bf97fb` (HEAD `dd8329e`). Árvore real sem alteração além de ` M app.json`.

## Validation

### Portão (nível Full)

- `npm run typecheck`: sem erros. `npm run lint`: sem erros. `npm test`: 181 suítes e 3125 testes verdes (`tests/training`: 38 suítes e 852 testes).
- Integridade dos testes: `tests/training/set-check.test.tsx` saiu junto com `set-check.tsx` (a tabela deixou de existir, justificado em `tasks.md` T2). Nenhum teste de outro assunto foi apagado ou enfraquecido.

### Critérios de aceite, com evidência (arquivo:linha)

| ID | Código | Teste e asserção | Resultado |
| -- | ------ | ---------------- | --------- |
| SINGLE-01 | `single-load.tsx:44-46` (rótulo e "Anterior: x" ou "—"), `:50-72` (− campo +), `:74` (linha de ajuda), `set-table.tsx:20` (escolha pirâmide ou normal) | `set-table.test.tsx:28` (textos exatos, 1 campo, 3 `checkbox` "Série N"), `:40` (sem tabela, cabeçalho nem campo por série), `:64` (bloco centralizado `alignItems: 'center'`), `:72` (ordem − campo + e `flexDirection: 'row'`), `exercise-card.test.tsx:133` | PASS |
| SINGLE-02 | `set-numbers.tsx:18-30` (dica, `flexWrap: 'wrap'`, `justifyContent: 'center'`), `set-number.tsx` (verde, número e marca), `exercise-card.tsx:62-66` (descanso só antes da última série) | `set-table.test.tsx:82`, `:89` (`onToggle` com índice 1 para "Série 2"), `:97` (fundo `success`, número visível), `:107` (1 série, 1 botão), `exercise-card.test.tsx` "TRAIN-09" | PASS |
| SINGLE-03 | `single-load.tsx:57-58` (`onChangeText`, `decimal-pad`), `draft-store.ts:254-256` (`setAllLoads` em todas as séries), `exercise-card.tsx:137` | `set-table.test.tsx:115` (`onLoadAllChange('40')` e `onLoadChange` nunca), `:124` (`value` '25' com cargas 25/30/30 e `keyboardType`), `draft-store.test.ts:283` (`['72,5','72,5']` e linha no SQLite), `exercise-card.test.tsx:141` (`setAllLoads` com '42', '42,5', '37,5') | PASS, ver lacuna G2 (fio real do hook) |
| SINGLE-04 | `loads.ts:88-107` (`LOAD_STEP = 2.5`, base da "Anterior" ou 0, limites 0 e 999, vírgula) | `loads.test.ts:124-145` (17 casos, inclui "17.5" para "20", "10-20-30kg" para 12,5, 997 para 999), `set-table.test.tsx:133-174` | PASS, ver lacunas G3 e G4 |
| SINGLE-05 | `single-load.tsx:50` (`!valid.ok \|\| amount <= 0`), `:72` (`amount >= MAX_LOAD`) | `set-table.test.tsx:177` (vazio e "0": − off, + on), `:186` (999), `:193` (inválido: os dois off e toque sem efeito), `:202` | PASS, ver lacuna G5 |
| SINGLE-06 | `single-load.tsx:76-80` (alerta "Carga: informe uma carga válida (0 a 999 kg)."), `:65` (borda `danger`), `exercise-card.tsx:61,158,160` (botões desativados) | `set-table.test.tsx:211` (texto exato e `borderColor` `danger`), `exercise-card.test.tsx:305-314` (Concluir desativado, não chama `conclude`), `:225` (Salvar alteração desativado) | PASS |
| SINGLE-07 | `single-load.tsx:15-21, 52-53, 56, 50, 72` (rótulos, dica, "Corpo"), `STEP_WIDTH = 52` (`:8`, `:89`) | `set-table.test.tsx:228` (dica e `placeholder` exatos), `:235` (largura 52 e altura 44 ou mais), `:245` (borda 2 só com campo vazio e série aberta), rótulos pelo `getByRole` em todo o arquivo | PASS, ver lacuna G6 |
| SINGLE-08 | `payload.ts` inalterado, `draft-store.ts:338` | `payload.test.ts:11` (`'40'` sem unidade), `:16`, `:20`, `:25` (SETROW-06). O caso vazio com exercício normal e `reps_completed` ficam só nos testes antigos de payload | PASS |
| SINGLE-09 | `draft-store.ts:82-84` (`oneLoad`), `:88` (inicial e servidor), `:122` (rascunho salvo) | `draft-store.test.ts:253` (`['70','80']` vira `['70','70']`), `:271` ("10-20-30kg" vira 10 em todas), `:277` (pirâmide intacta) | PASS, ver lacuna G7 |
| SINGLE-10 | `single-load.tsx:88` (`stepper` em linha, campo `flex: 1`), `set-numbers.tsx:30` | `set-table.test.tsx:258` (escala 2: linha, `flexWrap` e `justifyContent`, 6 botões) | PASS (asserção estrutural, ver G8) |
| Borda: 1 série | igual SINGLE-02 | `set-table.test.tsx:107` | PASS |
| Borda: "17.5" vira "20" | `loads.ts:101-107` | `loads.test.ts:127-129` | PASS |
| Borda: "Anterior 10-20-30kg", campo vazio, "+" parte de 10 | `loads.ts:94-98,104` | `loads.test.ts:137` testa só `['10-20-30kg']` (um texto), nunca o formato real `['10','20','30']` que o cartão passa (`exercise-card.tsx:135`) | Lacuna G3 |
| Borda: concluído e carga muda marca "Alterado" | `draft-store.ts` `edit` (`dirty`) | `draft-store.test.ts:292`, `exercise-card.test.tsx:419-424` | PASS |

### Sensor de discriminação

Cópia isolada fora da árvore real (`git archive HEAD` em diretório temporário, removido ao final). 50 mutantes de comportamento, cada um rodando `npx jest tests/training`. **42 mortos, 8 sobreviventes**, dos quais 2 são equivalentes (M24 e M50: com texto inválido ou vazio, `amount` já vale 0, então a condição extra não muda nada). Dos 48 não equivalentes, 42 mortos (87,5%).

Mortos (amostra): passo 2,5 para 2 e para 5, teto 999 para 998, piso 0 para −2,5, sinal da direção, vírgula na saída, `< 0` no lugar de `<= 0`, `> MAX_LOAD`, "+" aceito com texto inválido, rótulo de "−", "−" subindo, largura 52 para 40, bloco do rótulo sem centralizar, mensagem de erro, `placeholder`, `keyboardType`, `&&` para `||` na borda de destaque, carga do campo = última série, `index + 1` no `onToggle`, centralização e quebra de linha da fileira, dica dos números, inversão de `SetTable`, `setAllLoads` ligado a `setLoad(0)` no cartão, normalização de `oneLoad` removida (inicial, restaurada e invertida), `setAllLoads` só no índice 0, `previousText` (igualdade, filtro, separador, condição nula).

| Sobrevivente | Mutação | Leitura |
| ------------ | ------- | ------- |
| M06 | tirar o `Math.round(... * 10) / 10` de `loads.ts:105` | Real. "2,6" com "−" viraria "0,10000000000000009" (inválido). Há 92 pares (carga, direção) assim em 0 a 999. Nenhum caso de teste usa um deles |
| M08 | `previous.find(Boolean)` trocado pelo último elemento (`loads.ts:104`) | Real. A borda "Anterior 10-20-30kg parte de 10" não é testada com o formato do cartão |
| M21 | `useExerciseDraft().setAllLoads` chamando `setLoad(exerciseId, 0, text)` (`draft-store.ts:522`) | Real. O teste do cartão trocou o hook por um mock, e o teste da store chama `setAllLoads` direto. Ninguém exercita a ligação. O defeito escreveria só a série 1 e o envio sairia como "40-30-30kg" |
| M29 | `textAlign: 'center'` do campo trocado por 'left' (`single-load.tsx:90`) | Real, só visual. O estilo do campo não é conferido |
| M34 | `checked.some(!flag)` trocado por `every(!flag)` (`single-load.tsx:34`) | Real. Com séries parcialmente concluídas e campo vazio, a borda de destaque some. Os testes só usam tudo aberto ou tudo concluído |
| M38 | tirar `disabled={disabled}` do `Pressable` (`single-load.tsx:19`) | Real. Só `accessibilityState` é conferido. Sem a propriedade nativa, "−" desativado com o campo vazio ainda gravaria "0" (`stepLoad('', -1, [])` devolve "0") e leitores de tela e o toque tratariam o botão como ativo |
| M24, M50 | condições redundantes | Equivalentes, sem ação |

## Lacunas, em ordem de prioridade

Nenhuma reprova um critério. São tarefas de reforço de teste, salvo G9 e G10, que são decisões de produto ou de spec.

1. **G1 (alta, teste)**: M21. Cobrir `useExerciseDraft` de ponta a ponta: chamar `actions.setAllLoads('40')` por um cartão ou hook reais e conferir cargas de todas as séries e o `actual_weight` enviado.
2. **G2 (média, teste)**: M08 e a borda do spec. Adicionar a `loads.test.ts` e `set-table.test.tsx` o caso `previous=['10','20','30']` e campo vazio, esperando "12,5" (hoje só `['10-20-30kg']`).
3. **G3 (média, teste)**: M06. Incluir casos como ("2,6", −1) para "0,1" e ("2,7", −1) para "0,2".
4. **G4 (média, teste)**: M38. Pressionar "−" com campo vazio e "+" em 999 e conferir que `onLoadAllChange` não é chamado (hoje "−" com campo vazio gravaria "0" se a propriedade `disabled` sumisse).
5. **G5 (baixa, teste)**: M34. Caso com séries parcialmente concluídas e campo vazio, esperando borda `primary` de 2.
6. **G6 (baixa, teste)**: M29. Conferir `textAlign: 'center'` do campo, ou aceitar como visual e registrar no roteiro de teste no aparelho.
7. **G7 (baixa, spec)**: SINGLE-09 não diz se um registro do servidor com cargas diferentes (ex.: "10-20-30kg" já salvo) deve aparecer como "Alterado". Hoje a tela mostra "10" sem marcar nada, enquanto o servidor guarda as três cargas. Só vira uma carga única se o aluno editar e salvar. Definir na spec.
8. **G8 (baixa, teste)**: SINGLE-10 só confere estilos, sem medir com letra grande de verdade. Registrar no roteiro de aparelho (Android e iOS, fonte em 200%).

## Achados de produto e UX (para o handoff, sem bloquear)

- **G9 (acessibilidade, média)**: ao tocar em "+" ou "−" o leitor de tela não anuncia a nova carga, porque o foco fica no botão e o valor muda em outro nó. Anunciar "Carga: 20 quilos" com `useAnnounce` (padrão de `StatusMessage`, hardening).
- **G10 (UX, baixa)**: digitar "17," para chegar a "17,5" passa por texto inválido (regex de `validateLoad` não aceita vírgula final), então a mensagem vermelha pisca e "−" e "+" desligam durante a digitação. Já ocorria na pirâmide. A spec não define o estado intermediário.
- **Toques rápidos (baixa, não medido em aparelho)**: `stepLoad` parte da carga já desenhada, e `edit` só atualiza a store depois do SQLite (`draft-store.ts` `edit`). Dois toques em "+" dentro dessa janela (poucos ms) somariam 2,5 e não 5. Improvável com o dedo, mas a spec cita a fila serial. Sem repetição ao manter pressionado, o que torna cargas grandes lentas (idéia futura).
- Alvos de toque: 52 pt por 52 pt para "−" e "+", `minTouch` nos números, contraste dos tokens sem cor fixa. Sem achados.

## Resumo

Todos os dez critérios e as quatro bordas estão implementados e cobertos por teste, com o portão completo verde. O sensor matou 42 de 48 mutantes não equivalentes. Os seis sobreviventes reais (G1 a G6) pedem reforço de teste, com G1 como o mais importante por proteger a ligação que escreve a carga em todas as séries.

## Round 2 (author)

Os gaps G1 a G6 viraram teste. G1: o hook `useExerciseDraft` escreve a carga em todas as séries (`tests/training/draft-store.test.ts`). G2: "Anterior" com `['10','20','30']` parte de 10. G3: o arredondamento de `stepLoad` com "2,6", "17,3" e "0,3". G4: um toque num botão desligado não muda nada. G5: a borda de destaque com uma série concluída e as outras abertas. G6: o texto do campo é centralizado. G7 a G10 ficam como ideias: dizer se um registro com cargas diferentes mostra "Alterado", testar a fonte a 200% em aparelho, anunciar a nova carga depois de "+" ou "−" e não mostrar o erro enquanto o aluno digita a vírgula. O gate completo passou depois dos testes novos.
