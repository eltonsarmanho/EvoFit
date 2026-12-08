# one-per-day: Validação

**Data**: 2026-12-08
**Spec**: `.specs/features/one-per-day/spec.md`
**Diff**: app `7c8a5ca`, servidor `056c0b0e` (repositório privado)
**Verificador**: subagente independente (autor diferente do verificador)

**Verdict: FAIL**
**Result**: FAIL

A regra do servidor está certa. A reprovação vem de um defeito visível depois de agendar, de um desvio em ONE-06 e de mutantes sobreviventes.

---

## Critérios de aceite

| ID | Resultado esperado | Evidência | Resultado |
| --- | --- | --- | --- |
| ONE-01 | 409 e o agendado não muda | Servidor `test_one_per_day.py:32-43`: status 409, `detail` exato e a mesma linha. `:45-52` repetir o mesmo treino dá 200 | PASS |
| ONE-02 | Nome em texto, "ocupado" ao leitor de tela, "livre" nas outras | `tests/training/training-detail.test.tsx:338-340` | PASS |
| ONE-03 | Três textos e botão, "Agendar" desligado | `:350-356` textos, `isDisabled`, `onOpenTraining(3, 6)`. A rota não é testada (A7, A8) | PASS no componente, GAP na rota |
| ONE-04 | Texto de registros, sem "Ver" | `:374-375`, `:385` só no aparelho | PASS |
| ONE-05 | "Este treino já está agendado em dd/mm.", "Agendar" desligado | `:393-395`. A mensagem também aparece indevidamente depois de um agendamento com sucesso (lacuna 1) | PASS, com defeito ao lado |
| ONE-06 | Mensagem do 409 e recarregar | `:134` mensagem sem mudança nos agendamentos, `use-schedule.test.tsx` `getCycles` 2 vezes. Quando a recarga revela o ocupante, a mensagem não aparece (lacuna 2) | GAP |
| ONE-07 | Link só no cartão de hoje, resto do cartão abre o treino | `tests/training/cycle-list.test.tsx:169-174` | PASS |

### Caso de borda

| Caso | Evidência | Resultado |
| --- | --- | --- |
| Agendamento removido mostra a data livre | Nenhum teste. Uma sonda temporária confirmou o comportamento | GAP de teste |

---

## Sensor de discriminação

Cópias temporárias, removidas no fim. Árvore do app igual à de antes. App: suíte inteira (2987). Servidor: suíte inteira (491) sobre uma exportação do commit.

| # | Falha injetada | Resultado |
| --- | --- | --- |
| A1 | Registros só do aparelho ignorados | Morto |
| A2 | Rótulo sem "ocupado" | Morto |
| A3 | "Agendar" ligado em data ocupada | Morto |
| A4 | `training-detail.tsx:48` aviso permanece depois do sucesso | **Sobreviveu** |
| A5 | 409 sem recarregar | Morto |
| A6 | "Ver agendamentos" em todos os cartões | Morto |
| A7 | `[templateId].tsx:62` rota passa só o próprio ciclo | **Sobreviveu** |
| A8 | `[templateId].tsx:63` "Ver" abre o endereço errado | **Sobreviveu** |
| A9 | Ocupação ignora o primeiro ciclo | Morto |
| S1 | Servidor troca o treino quando não há cargas | Morto |
| S2 | Servidor recusa o mesmo treino | Morto |
| S3 | Texto da recusa quando há cargas | **Sobreviveu** (a spec não define o texto) |

8 de 12 mortos.

---

## Gate

- App: `npm run typecheck && npm run lint && npm test`, 173 suítes e 2987 testes, 0 falhas.
- Servidor: 491 passaram, com uma chave fictícia no ambiente. Sem ela, 1 teste de geração de planos falha na exportação por falta de configuração, sem relação com este commit.

---

## Lacunas, em ordem

1. **Sucesso mostra aviso de data ocupada** (`training-detail.tsx:48`). O aluno toca "Agendar". O servidor confirma, os agendamentos são recarregados e a data passa a constar como deste treino, mas `scheduledOn` só é preenchido quando as duas recargas terminam. A lista de Treinos continua montada por trás, então a consulta de hoje também é aguardada. Com ela lenta, a tela mostra e anuncia "Este treino já está agendado em 04/12." em vez de "Treino agendado.". Reproduzido com uma sonda temporária. Correção possível: não calcular `holder` enquanto `isPending`.
2. **Mensagem do 409 some e depois volta** (`training-detail.tsx:131`). Outro aparelho ocupa a data. O aluno toca "Agendar", a recarga revela o ocupante e só o quadro aparece, não o texto de ONE-06. Se ele toca "Ver Treino B", remove e volta, aparece "Já há um treino nesta data. Veja o dia no Diário." sobre uma data marcada como livre e com "Agendar" ligado. Reproduzido com uma sonda temporária. Correção: limpar o erro quando o quadro assume, e dizer na spec qual texto vale.
3. **Rota sem teste** (A7, A8). Se a rota passar só o próprio ciclo, datas de outros ciclos viram "livre". Se montar o endereço errado, "Ver <treino>" cai em "Treino não encontrado.". Os testes continuam verdes.
4. **Guarda do aviso sem teste** (A4). Correção junto com a lacuna 1: um teste com os agendamentos mudando depois do sucesso.
5. **Caso de borda sem teste**. Falta renderizar de novo sem a data e afirmar "livre".
6. **Servidor sem `scheduled_dates`** (`day-picker.tsx:73`). As 14 datas dizem "livre" quando a ocupação é desconhecida. A convenção do app é esconder o que o servidor não informa (UNSCH-14). Baixa, porque o servidor atual informa.
7. **Texto da recusa com cargas sem teste no servidor** (S3). Baixa.

## Observações (não bloqueiam)

- Datas ocupadas por um treino que não está em um ciclo ativo aparecem como "livre". O servidor recusa e o app mostra o texto de ONE-06. A spec só cita ciclos encerrados.
- Anterior a esta mudança: remover, na mesma tela, a data recém-agendada deixa "Treino agendado." e "Executar agora" visíveis.
- Nada foi testado em aparelho. Vale conferir os botões de data com nomes longos e fonte ampliada.

## Rastreabilidade

ONE-01, 02, 03, 04, 05 e 07: verificados. ONE-06: precisa de correção (lacuna 2).
