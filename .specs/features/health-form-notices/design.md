# health-form-notices Design

**Spec**: `spec.md`

## Backend (branch `feat/mobile-anamnesis-notices`)

- Tabela `student_notices` (`id`, `student_id`, `kind` `anamnesis`|`training`, `ref_id`, `title`, `created_at`, `read_at`). Migração idempotente em `Script/`, chamada no `deploy.sh`. A exclusão de conta apaga as linhas.
- `api/services/notices.py`: `add(db, student_id, kind, ref_id, title)` mantém um só aviso não lido por `(student_id, kind, ref_id)`, atualizando a data. O pedido de questionário usa `ref_id` 0.
- `send_invite`: registra o aviso depois de o convite existir. Se o e-mail não sai, o convite é revogado como hoje e o aviso não é criado.
- `update_personal_template`: registra o aviso quando a lista de exercícios muda e o treino está num ciclo vigente do aluno (HFN-18). Nome ou nível sozinhos não avisam.
- `api/routes/student.py`, sob `/api/student`, identidade pelo token (o middleware reescreve `google_id`):
  - `GET /notices`: os 30 mais recentes e o total de não lidos.
  - `POST /notices/{id}/read`: só do próprio aluno, 404 caso contrário.
  - `GET /anamnesis`: `{pending: {expires_at} | null, trainer_name, questions, responses, answered_at}`. Sem PAR-Q nas respostas e sem `hint` nas opções (reusa o que o link público entrega).
  - `POST /anamnesis`: corpo `{responses, consent}`. Reusa `validate_responses(student_form=True)`, `claim`, `QuizResponse(filled_by="aluno")` e `trainer_notice`. Sem pedido válido responde 410.
- O pedido válido é o convite mais recente, sem uso, sem revogação, no prazo e enviado pelo professor atual do aluno.

## App (branch `feat/health-form-notices`)

- `services/endpoints/student.ts`: quatro chamadas validadas por Zod.
- `features/notices`: `useNotices` (TanStack, releitura no foco e no primeiro plano, sem cópia em disco), sino no `HomeScreen`, rota `avisos`.
- `features/anamnesis`: domínio puro (visibilidade por `show_if`, obrigatórias, passos por seção), `useAnamnesis`, rota `questionario`, seção no Perfil.
- Nenhuma resposta vai para SQLite, log, parâmetro de rota ou cache persistido. O envio é função assíncrona com estado local, como nos fluxos sigilosos (AD-002), e o cache da consulta, só em memória, é removido quando nem o Perfil nem o formulário o usam. O envio leva o identificador do pedido que abriu o formulário, e um pedido substituído responde 410.
- 404 em `/student/notices` significa servidor sem a função: o sino e a seção somem (HFN-23).

## Fora do desenho

Push, lembretes e aviso de atualização de cargas.
