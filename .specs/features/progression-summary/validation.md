# progression-summary: Validação

**Data**: 2026-12-08
**Spec**: `.specs/features/progression-summary/spec.md`
**Diff**: `0c2ae9d..2602445` (progressão em `01be782`, músculo do dia em `2602445`)
**Verificador**: subagente independente (autor diferente do verificador)

**Verdict: FAIL**
**Result**: FAIL

Não foi encontrado defeito de comportamento em PROG-01..10. A reprovação vem de 5 mutantes sobreviventes, entre eles os dois casos de borda da spec, que ficam sem teste que os discrimine. As correções são quase todas de teste.

---

## Critérios de aceite

Arquivo `tests/diary/exercise-progress-list.test.tsx`, salvo indicação.

| ID | Resultado esperado | Evidência | Resultado |
| --- | --- | --- | --- |
| PROG-01 | Só o primeiro e o último, `dd/mm`, kg, barra proporcional, ordem do treino | `:23-28` datas e cargas presentes, `09/12` e `60 kg` ausentes. `:29-30` `toBe('100%')` e `toBeCloseTo(88.9, 1)`. `:98` ordem dos nomes | PASS |
| PROG-02 | "▲ Aumentou d kg (+p%)" | `:22` `'▲ Aumentou 5 kg (+12,5%)'`, `:85` `(+33,3%)` | PASS |
| PROG-03 | "= Sem aumento" e as duas cargas | `:36-37` texto e `toHaveLength(2)` | PASS |
| PROG-04 | "▼ Sem aumento (d kg a menos)" | `:43` `'▼ Sem aumento (2,5 kg a menos)'` | PASS |
| PROG-05 | Data, carga, barra e "Primeiro registro" | `:50-52` | PASS |
| PROG-06 | Sem porcentagem, "Peso corporal" sem barra | `:59-62` | PASS |
| PROG-07 | Textos como registrados, sem barra e sem conclusão | `:75-78` | PASS, com ressalva de precisão |
| PROG-08 | "N de M exercícios com aumento" | `:96` `'1 de 2 ...'`, `:104` singular, `:53` ausente sem comparáveis | PASS |
| PROG-09 | "A comparação pode estar incompleta." | `tests/diary/progression-list.test.tsx:216` | PASS |
| PROG-10 | Uma frase só por exercício | `:110-111` `getByLabelText(...)`. O agrupamento (`accessible`) não é verificado (M13) | GAP de teste |

### Casos de borda

| Caso | Evidência | Resultado |
| --- | --- | --- |
| Decimal escrito com vírgula | Os testes entram com `'32,5'` e `'42,5kg'`, já com vírgula (`:41`). O app grava com ponto, e nenhum teste entra com ponto (M8) | GAP de teste (o código está certo) |
| Texto ampliado põe a barra abaixo | `:119-120` só vê o alinhamento e a largura da barra, não a posição (M11) | GAP de teste (o código está certo) |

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
| M8 | `progress.ts:33` sem trocar ponto por vírgula | **Sobreviveu** |
| M9 | Pirâmide usa a menor carga | Morto |
| M10 | Aviso de incompleto sempre visível | Morto |
| M11 | `exercise-progress-list.tsx:71-78` barra acima da data com texto ampliado | **Sobreviveu** |
| M12 | `exercise-progress-list.tsx:55` coluna da carga sem largura fixa | **Sobreviveu** |
| M13 | `exercise-progress-list.tsx:27` cartão sem `accessible` | **Sobreviveu** |
| M14 | `day-detail.tsx:100` não repassa a categoria | **Sobreviveu** |

9 de 14 mortos.

---

## Gate

`npm run typecheck && npm run lint && npm test`: passou, 173 suítes e 2974 testes, 0 falhas. No commit `0c2ae9d` há 2966 testes (contados na cópia temporária, onde 2 falharam e não foram investigados). Saldo: +8. Os testes removidos (`session-load-list` e `formatVariation`) cobriam DIARY-31 e DIARY-32, substituídos por esta spec.

---

## Lacunas, em ordem

1. **"Músculo trabalhado: Condicionamento"** (`exercise-load-row.tsx:10`, commit `2602445`). "Condicionamento" é uma categoria sem carga usada nos treinos e não está na lista de tipos. O aluno lê que o músculo trabalhado é "Condicionamento". DIARY-17 também não a lista, então spec e código precisam mudar juntos.
2. **Vírgula decimal sem teste no formato real** (M8). Se a troca sair, o cartão mostra "42.5 kg" ao lado de "▲ Aumentou 2,5 kg". Correção: um caso com `'40'` e `'42.5'`.
3. **PROG-10 sem teste do agrupamento** (M13). Sem `accessible`, o TalkBack e o VoiceOver passam por nome, conclusão, datas e cargas um a um. Correção: afirmar `accessible` no cartão.
4. **Largura igual das barras sem teste** (M12). Com a coluna da carga automática, "40 kg" e "100 kg" deixam trilhas de larguras diferentes e o comprimento das barras deixa de ser comparável. Correção: afirmar a mesma largura nas duas colunas.
5. **Texto ampliado sem teste da posição** (M11). A barra pode ir para cima da data sem nenhum teste falhar. Correção: afirmar a ordem dos filhos.
6. **Categoria sem teste de ligação** (M14). A linha do músculo some do dia e o gate continua verde. Correção: um `getByText` em `day-detail.test.tsx`.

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

PROG-01..09: verificados. PROG-10: precisa de teste (lacuna 3).
