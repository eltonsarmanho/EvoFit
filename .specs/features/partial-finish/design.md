# partial-finish Design

**Spec**: `.specs/features/partial-finish/spec.md`
**Status**: Approved

---

## Architecture Overview

O pulado é um registro como os outros: mesma rota, mesma fila offline, mesma chave `(schedule_id, exercise_id)`, com `status: skipped`. No app, ele reaproveita o que já existe para "concluído" (rascunho, fila, "Salvo no servidor") e ganha só a marca `skipReason`. O dia conclui no servidor pela regra atual, quando todo exercício tem registro.

```mermaid
graph TD
    A[Resumo do treino] -->|finishWorkout| B[draft-store]
    B -->|uma transação| C[(drafts + outbox)]
    C -->|POST exercise-executions, status skipped| D[Servidor]
    D -->|todo exercício com registro| E[record_completion]
    D --> F[Relatórios, progressão e plano ignoram skipped]
```

### Alternativas consideradas

| Abordagem | Decisão |
| --------- | ------- |
| Registro com `status`, reaproveitando rascunho e fila (escolhida) | Menor mudança, funciona offline sem caminho novo |
| Tabela e fila próprias para pulados, com rota `finish` | Encerramento atômico no servidor, mas duplica fila, repetição e leitura |

---

## Code Reuse Analysis

| Component | Location | How to Use |
| --------- | -------- | ---------- |
| Fila de envio | `src/features/training/outbox` | Sem mudança, o corpo leva `status` e `skip_reason` |
| `concludeExercise` | `src/features/training/draft-store.ts` | Mesma transação `enqueue` + `upsertDraft` para o pulado |
| `unmarkExercise` | `src/features/training/draft-store.ts` | É como o aluno desfaz uma conclusão, pelo "Desmarcar exercício" |
| `selectConcluded`, `selectWorkoutConcluded` | `src/features/training/draft-store.ts` | Pulado conta como registrado |
| `concludedDraftCounts` e `isDone` | `drafts-repo.ts`, `done-dates.ts` | Já contam o pulado, sem mudança de código |
| `useReduceMotion`, `goTo` | `src/app/training/[date].tsx` | Rolagem até o próximo pendente |
| `record_completion` | `api/services/completion.py` (servidor) | Sem mudança |

### Integration Points

| System | Integration Method |
| ------ | ------------------ |
| `POST /diary/exercise-executions` | Campos opcionais `status` e `skip_reason`. O app só os envia no pulado |
| `GET /diary/exercises/{date}` | `can_skip: true`, e `status` e `skip_reason` em `recorded` |
| `GET /diary/exercise-executions` | `status` e `skip_reason` por registro |
| Banco do servidor | Duas colunas em `exercise_executions`, por script de migração |

---

## Components

### Servidor (repositório privado)

- **Modelo e migração**: `db/models.py`, `Script/add_execution_status_migration.py` (PostgreSQL e SQLite, pode rodar de novo).
- **Schema**: `status: Literal['done','skipped'] | None`, `skip_reason` com os quatro códigos, e validador que recusa motivo sem `skipped` (422).
- **Upsert**: atribui os campos de forma explícita, porque hoje a atualização ignora valores `None`. `skipped` zera séries e apaga a carga. Registro sem `status` é `done` e limpa o motivo. No `PUT`, carga ou séries acima de zero transformam `skipped` em `done`.
- **Leitores**: `reports.py` (`_build_strength_item` e a agregação), `training_cycles.py` (progressão, com `continue`, porque o `else` atual usaria a carga padrão), `context_builder.py` e `last_session_weight` em `diary.py`.

### App

- **`domain/skip.ts`** (novo): códigos, rótulos e `buildSkipPayload`.
- **`domain/next-pending.ts`** (novo): `nextPending(ids, atual, pendente): number | null`, para a frente e dando a volta.
- **`draft-store.ts`**:
  - `ExerciseDraft.skipReason: string | null` (`null` é não pulado, `''` é pulado sem motivo).
  - `held: number | null`: a conclusão retida (PART-09), só em memória. O caminho `confirm` de `concludeExercise` passa a preenchê-la.
  - `finishWorkout(reasons)`: serve aos dois botões do resumo. Numa transação, grava a conclusão retida e um pulado para cada pendente.
- **`components/workout-summary.tsx`** (novo): contadores, listas, motivos, botão e confirmação.
- **`training/[date].tsx`**: o resumo é a última página do paginador. Faz a espera de 0,45 s e a cancela se o aluno arrasta. Mostra "Treino concluído" logo após a confirmação, com "Pendente de envio" enquanto faltar resposta.
- **`exercise-card.tsx`**: conclui ao marcar a última série, avisa a tela por `onConcluded` e deixa de abrir o alerta. No pulado, mostra "Não feito" e desliga carga, séries e "Salvar alteração" (`SetTable` ganha `disabled`).
- **Diário, Progressão e compartilhar**: `DayLoad` ganha `skipped`. A Progressão filtra o pulado. `dayShare` monta a arte só com os feitos.

---

## Data Models

```python
status = Column(String(10), nullable=False, default='done', server_default='done')
skip_reason = Column(String(20), nullable=True)
```

```typescript
type SkipReason = 'no_time' | 'equipment_busy' | 'pain' | 'other';
type ExecutionPayload = { /* atuais */ status?: 'skipped'; skip_reason?: SkipReason | null };
```

No aparelho, `drafts` ganha `skip_reason TEXT` (migração da versão local). `NULL` é não pulado.

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
| -------------- | -------- | ----------- |
| Sem internet ao encerrar | Fica na fila | "Treino concluído" com "Pendente de envio" |
| Falha ao gravar no aparelho | A transação inteira é desfeita | "Não foi possível guardar no aparelho. Não feche o app." |
| Servidor recusa um pulado | Item fica em `attention` | O exercício volta a pendente, com "Tentar de novo" e "Descartar" |
| Há exercício em `attention` | "Encerrar" desativado | "Resolva antes o exercício que não pôde ser salvo." |
| Há rascunho sem leitura do servidor (`unread`) | Encerramento recusado | A mensagem atual de conexão |
| "Desmarcar" um registro já enviado, sem internet | `unmarkExercise` recusa | "Precisa de internet para desmarcar." |
| Carga inválida na última série | Não conclui nem muda de cartão | O erro atual no campo |

---

## Risks & Concerns

| Concern | Location | Impact | Mitigation |
| ------- | -------- | ------ | ---------- |
| Séries parciais se perdem | SRV-03, `draft-store.ts` | Exercício com 3 de 4 séries vira "Não feito" | O resumo mostra "3 de 4 séries marcadas" antes de encerrar. **Precisa do aval do responsável** |
| Conclusão retida só em memória | `draft-store.ts` | Se o app fecha antes de confirmar, o último exercício volta a pendente, com as séries marcadas | O aluno toca em "Concluir exercício" de novo. Aceito |
| Professor muda o treino durante a execução | `completion.py` | O dia não conclui no servidor depois do envio | Limite já aceito em permanent-completion |
| Servidor volta a uma versão antiga com pulados na fila | `diary.py` | Pulado gravado como feito | Só publicar o app depois do servidor estar estável |
| O site pode mostrar o pulado como registro sem carga | `frontend/app/diary/page.tsx` (não verificado) | Professor confunde com peso corporal | Fora do escopo. Conferir na publicação do servidor |
| Dado de saúde (motivo "Dor") | `exercise_executions.skip_reason` | Fica no banco e no corpo da fila local | Mesmo tratamento das cargas: sem log, apagado no logout e na exclusão da conta |
| O `POST` atual registra carga no log | `diary.py:1217` | O motivo não pode ir junto | Não incluir `skip_reason` em `print` |

---

## Tech Decisions

| Decision | Choice | Rationale |
| -------- | ------ | --------- |
| Pulado sobre feito | O servidor mantém o feito | Dois aparelhos: um encerra com pendências o que o outro já fez, e o feito não pode se perder |
| Exercício retido no cartão | Aparece "Concluído", com "Falta confirmar no resumo do treino." e "Desmarcar" | A conclusão retida não está gravada, e o aluno precisa poder voltar atrás depois dos 6 s |
| Conclusão retida | Na memória, atravessa a saída da tela e não o fechamento do app | PART-09 pede reter sem gravar. Ao sair da tela, perder a retida faria um exercício feito ser salvo como pulado |
| Pulado no aparelho, feito no servidor | A leitura mais nova corrige o aparelho | Outro aparelho ou o site registraram o exercício |
| Relatório | `skipped_exercises` no resumo de força e uma regra no pedido à IA | O texto do relatório é gerado pela IA, e sem a lista o pulado não aparece |
| `status` no corpo | Só no pulado | O feito continua igual e compatível com o servidor atual |
| Ordem de envio | A da fila | O servidor conclui no último registro novo, em qualquer ordem |
| Motivo | Código, não texto | Contável nos relatórios |
| Projeto | AD-013 em `.specs/STATE.md` | Muda a regra de dia concluído para todo o app |
