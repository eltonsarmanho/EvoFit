# progression-summary: Validação

**Data**: 2026-12-08
**Spec**: `.specs/features/progression-summary/spec.md`
**Diff**: `0c2ae9d..2602445` (progressão em `01be782`, músculo do dia em `2602445`) e as correções até `1b0a763`
**Verificador**: subagente independente (autor diferente do verificador)

**Verdict: PASS**
**Result**: PASS

Segunda rodada, no commit `1b0a763`. As seis lacunas da primeira rodada foram resolvidas (`c761804` e os testes novos), e os 5 mutantes que sobreviviam agora morrem.

---

## Critérios de aceite

Arquivo `tests/diary/exercise-progress-list.test.tsx`, salvo indicação.

| ID | Resultado esperado | Evidência | Resultado |
| --- | --- | --- | --- |
| PROG-01 | Só o primeiro e o último, `dd/mm`, kg, barra proporcional, ordem do treino | `:24-29` datas e cargas presentes, `09/12` e `60 kg` ausentes. `:30-31` `toBe('100%')` e `toBeCloseTo(88.9, 1)`. `:99` ordem dos nomes | PASS |
| PROG-02 | "▲ Aumentou d kg (+p%)" | `:23` `'▲ Aumentou 5 kg (+12,5%)'`, `:86` `(+33,3%)` | PASS |
| PROG-03 | "= Sem aumento" e as duas cargas | `:37-38` texto e `toHaveLength(2)` | PASS |
| PROG-04 | "▼ Sem aumento (d kg a menos)" | `:44` `'▼ Sem aumento (2,5 kg a menos)'` | PASS |
| PROG-05 | Data, carga, barra e "Primeiro registro" | `:51-53` | PASS |
| PROG-06 | Sem porcentagem, "Peso corporal" sem barra | `:60-63` | PASS |
| PROG-07 | Textos como registrados, sem barra e sem conclusão | `:76-79` | PASS, com ressalva de precisão |
| PROG-08 | "N de M exercícios com aumento" | `:97` `'1 de 2 ...'`, `:105` singular, `:54` ausente sem comparáveis | PASS |
| PROG-09 | "A comparação pode estar incompleta." | `tests/diary/progression-list.test.tsx:216` | PASS |
| PROG-10 | Uma frase só por exercício | `:111-112` `getByLabelText(...)`. `:130-133` `accessible` é `true` | PASS |

### Casos de borda

| Caso | Evidência | Resultado |
| --- | --- | --- |
| Decimal escrito com vírgula | `:124-128` entra `'42.5kg'` e espera `'42,5 kg'` | PASS |
| Texto ampliado põe a barra abaixo | `:144-154` ordem data, carga, barra na escala 2 | PASS |

---

## Sensor de discriminação

Cópia de trabalho temporária, removida no fim. `git status --porcelain` da árvore real igual ao de antes. Testes: `tests/diary` e `tests/ui/large-font` (331).

| # | Falha injetada | Resultado |
| --- | --- | --- |
| M1 | Compara o primeiro com o segundo registro | Morto |
| M2 | Porcentagem sobre a última carga | Morto |
| M3 | Queda lida como igual | Morto |
| M4 | Peso corporal deixa de valer 0 | Morto |
| M5 | Barra quando as cargas não são comparáveis | Morto |
| M6 | M conta todos os exercícios | Morto |
| M7 | Leitor de tela recebe os símbolos | Morto |
| M8 | `progress.ts:33` sem trocar ponto por vírgula | Sobreviveu, morto na rodada 2 |
| M9 | Pirâmide usa a menor carga | Morto |
| M10 | Aviso de incompleto sempre visível | Morto |
| M11 | `exercise-progress-list.tsx:71-78` barra acima da data com texto ampliado | Sobreviveu, morto na rodada 2 |
| M12 | `exercise-progress-list.tsx:55` coluna da carga sem largura fixa | Sobreviveu, morto na rodada 2 |
| M13 | `exercise-progress-list.tsx:27` cartão sem `accessible` | Sobreviveu, morto na rodada 2 |
| M14 | `day-detail.tsx:100` não repassa a categoria | Sobreviveu, morto na rodada 2 |

Rodada 1: 9 de 14 mortos. Rodada 2: os 5 sobreviventes morreram com a suíte inteira, e tirar "condicionamento" da lista de tipos (M15) também falha. 15 de 15.

---

## Gate

`npm run typecheck && npm run lint && npm test`: passou, 173 suítes e 2987 testes, 0 falhas (na rodada 1, 2974). No commit `0c2ae9d` há 2966 testes (contados em cópia temporária, onde 2 falharam e não foram investigados). Os testes removidos (`session-load-list` e `formatVariation`) cobriam DIARY-31 e DIARY-32, substituídos por esta spec. Parte do saldo até 2987 vem de `one-per-day`.

---

## Lacunas da rodada 1, todas resolvidas

| Lacuna | Evidência |
| --- | --- |
| "Condicionamento" chamado de músculo | `tests/diary/exercise-load-row.test.tsx:77` espera "Tipo: Condicionamento", e DIARY-17 foi atualizado |
| Vírgula decimal no formato gravado | `exercise-progress-list.test.tsx:124-128` |
| PROG-10, cartão agrupado | `:130-133` |
| Largura igual das barras | `:136-142` |
| Posição da barra com texto ampliado | `:144-154` |
| Categoria repassada pelo dia | `tests/diary/day-detail.test.tsx:354` |

## Precisão da spec

- PROG-07 diz "como foram registrados", mas a carga válida do par é reformatada ("40kg" vira "40 kg"). Parece o certo (unidade em todo número), falta a spec dizer.
- O arredondamento da porcentagem não é definido. Pelo ponto flutuante, 1,6 para 1,9 kg mostra 18,7% (a conta exata daria 18,8%), e de 200,1 para 200,2 kg aparece "(+0%)". Efeito desprezível.

## Melhorias de UX observadas (não bloqueiam)

- Um registro ainda não enviado não entra na comparação. Com 45 kg aguardando envio, o cartão pode dizer "= Sem aumento" sem avisar que há registro pendente.
- Com sessão que falhou, o resumo fica no topo e o aviso no fim da lista, fora da tela em treinos longos. Se a primeira sessão falha, um registro posterior aparece como "Primeiro registro". O aviso ao lado do resumo deixaria isso claro.
- Nada foi testado em aparelho (leitor de tela, fonte ampliada, tema escuro).

## Qualidade do código

Mudança pequena e no padrão do repositório: regra pura em `domain/progress.ts`, tokens do tema, sem endpoint nem chave nova, cópias guardadas continuam pelo `readThrough`. A cor nunca é o único sinal (▲ ▼ = e palavras). CLAUDE.md e `diary-history` foram atualizados.

## Rastreabilidade

PROG-01..10: verificados.
