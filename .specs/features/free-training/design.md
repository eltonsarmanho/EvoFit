# free-training Design

**Spec**: `spec.md` (aprovada em 2026-12-08)

## Ideia

O Treino Livre é um treino como os outros: o app e o servidor reaproveitam agendamento, um por data, remoção, calendário, conclusão permanente e a fila de envio.

## Servidor

- Um treino global "Treino Livre" com nível 0, que nenhum treino real usa (o formulário aceita de 1 a 9). Fica fora das listas e da alocação do professor.
- Tabela nova com um registro por agendamento (atividades, duração, esforço, texto). Nenhuma tabela existente muda.
- `cycle-trainings` envia `free_training` por ciclo, e a leitura do dia envia `free: {record}`. Um app antigo ignora os dois campos.
- `PUT /diary/free-workouts/{schedule_id}` grava ou corrige o registro e marca a conclusão uma única vez.
- Para o Treino Livre, `has_executions` significa que há registro, o que já bloqueia a remoção.

## App

- A leitura de `cycle-trainings` junta o Treino Livre aos treinos do ciclo com `free: true` e `exercise_count: 1`. Assim, datas ocupadas, concluídas, Início e Diário funcionam sem caminho próprio.
- No aparelho, o registro é um item com `exercise_id` 0 em `drafts` e `outbox`. Envio, repetição, aviso ao sair e "concluído e ainda não enviado" já existem.
- `training/[date]` mostra o formulário quando o dia traz `free`.
- Antes de concluir, os campos ficam só na tela. O formulário leva menos de um minuto.
