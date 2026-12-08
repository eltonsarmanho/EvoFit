# one-per-day: Validação

**Data**: 2026-12-08
**Spec**: `.specs/features/one-per-day/spec.md`
**Diff**: app `7c8a5ca` e `a95a522`, servidor `056c0b0e` e `869bd2df` (repositório privado)
**Verificador**: subagente independente (autor diferente do verificador)

**Verdict: PASS**
**Result**: PASS

Terceira rodada, no commit `51b7fb6`. As lacunas 1 a 7 foram resolvidas e os 4 mutantes que sobreviviam agora morrem. Restam um ajuste de texto na spec (ONE-06) e um caso raro, abaixo.

---

## Critérios de aceite

| ID | Resultado esperado | Evidência | Resultado |
| --- | --- | --- | --- |
| ONE-01 | 409 e o agendado não muda | Servidor `test_one_per_day.py:32-43`: status 409, `detail` exato e a mesma linha. `:45-52` repetir o mesmo treino dá 200 | PASS |
| ONE-02 | Nome em texto, "ocupado" ao leitor de tela, "livre" nas outras | `tests/training/training-detail.test.tsx:338-340` | PASS |
| ONE-03 | Três textos e botão, "Agendar" desligado | `:350-356` textos, `isDisabled`, `onOpenTraining(3, 6)`. Rota: `tests/routes/treinos-detail.test.tsx:333-345` | PASS |
| ONE-04 | Texto de registros, sem "Ver" | `:374-375`, `:385` só no aparelho | PASS |
| ONE-05 | "Este treino já está agendado em dd/mm.", "Agendar" desligado | `:393-395`. `:411-425` a data sendo agendada não é chamada de já agendada | PASS |
| ONE-06 | Mensagem do 409 e recarregar | `:134` mensagem, `use-schedule.test.tsx` `getCycles` 2 vezes. `:428-442` quando a recarga revela o ocupante, o quadro substitui a mensagem | PASS, spec a ajustar |
| ONE-07 | Link só no cartão de hoje, resto do cartão abre o treino | `tests/training/cycle-list.test.tsx:169-174` | PASS |

### Caso de borda

| Caso | Evidência | Resultado |
| --- | --- | --- |
| Agendamento removido mostra a data livre | `:440-442` | PASS |

---

## Sensor de discriminação

Cópias temporárias, removidas no fim. Árvore do app igual à de antes. App: suíte inteira (2987). Servidor: suíte inteira (491) sobre uma exportação do commit.

| # | Falha injetada | Resultado |
| --- | --- | --- |
| A1 | Registros só do aparelho ignorados | Morto |
| A2 | Rótulo sem "ocupado" | Morto |
| A3 | "Agendar" ligado em data ocupada | Morto |
| A4 | `training-detail.tsx` aviso permanece depois do sucesso | Sobreviveu, morto na rodada 3 |
| A5 | 409 sem recarregar | Morto |
| A6 | "Ver agendamentos" em todos os cartões | Morto |
| A7 | `[templateId].tsx:62` rota passa só o próprio ciclo | Sobreviveu, morto na rodada 3 |
| A8 | `[templateId].tsx:63` "Ver" abre o endereço errado | Sobreviveu, morto na rodada 3 |
| A9 | Ocupação ignora o primeiro ciclo | Morto |
| S1 | Servidor troca o treino quando não há cargas | Morto |
| S2 | Servidor recusa o mesmo treino | Morto |
| S3 | Texto da recusa quando há cargas | Sobreviveu, morto na rodada 3 |

Rodada 2: 8 de 12 mortos. Rodada 3: os 4 sobreviventes morreram, e desfazer a limpeza da mensagem do 409 também falha.

---

## Gate

- App: `npm run typecheck && npm run lint && npm test`, 173 suítes e 2991 testes, 0 falhas (na rodada 2, 2987).
- Servidor: 500 passaram sobre uma exportação de `869bd2df`, com uma chave fictícia no ambiente.

---

## Lacunas da rodada 2, todas resolvidas

| Lacuna | Verificação |
| --- | --- |
| 1. Sucesso mostrava "já está agendado" | Sonda com a consulta de hoje lenta: nada durante o envio, depois só "Treino agendado." |
| 2. Mensagem do 409 voltava sobre data livre | Sonda: o quadro aparece, e com a data liberada não sobra mensagem e "Agendar" fica ligado |
| 3 e 4. Rota e guarda sem teste | Mutantes A4, A7 e A8 mortos |
| 5. Caso de borda sem teste | `:440-442` |
| 6. Servidor antigo chamava tudo de "livre" | `:446-449` |
| 7. Texto da recusa com cargas | Mutante S3 morto |

## Pendências (não bloqueiam)

- **ONE-06 na spec**: o texto ainda diz que o 409 exibe "Já há um treino nesta data. Veja o dia no Diário.". O app agora troca essa frase pelo quadro, que nomeia o treino, quando a recarga revela o ocupante. A spec deve dizer isso.
- **Tocar de novo na data durante o envio** (`training-detail.tsx`, `choose`): com a rede lenta, o aluno toca "Agendar" e toca outra vez na mesma data. A tela termina com "Este treino já está agendado em dd/mm." junto de "Treino agendado.". Reproduzido com uma sonda. Correção possível: ignorar a escolha enquanto `isPending`.

## Observações (não bloqueiam)

- Datas ocupadas por um treino que não está em um ciclo ativo aparecem como "livre". O servidor recusa e o app mostra o texto de ONE-06. A spec só cita ciclos encerrados.
- Anterior a esta mudança: remover, na mesma tela, a data recém-agendada deixa "Treino agendado." e "Executar agora" visíveis.
- Nada foi testado em aparelho. Vale conferir os botões de data com nomes longos e fonte ampliada.

## Rastreabilidade

ONE-01 a ONE-07: verificados. ONE-06 com o texto da spec a ajustar.
