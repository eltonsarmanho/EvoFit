# ux-simplification Design

Só interface e interação. Endpoints, stores, fila e banco local não mudam.

## Peças novas, reusadas em várias telas

| Peça | Onde | Uso |
| ---- | ---- | --- |
| `Sheet` | `components/ui/sheet.tsx` | `Modal` nativo com véu, título, fechar e voltar do Android. Folha do dia, "Treinar hoje", dias livres e peso |
| `UndoToast` | `components/ui/undo-toast.tsx` | Aviso com "Desfazer", sem tempo limite, some na próxima ação |
| `TrainingChoices` | `features/diary/components/training-choices.tsx` | Lista de treinos de um toque, com "feito há N dias · Z3" |
| `DaySheet` | `features/diary/components/day-sheet.tsx` | Conteúdo do dia para o calendário e para a semana do Início |

## Reuso

- Agendar: `useScheduleTraining`. Desfazer e remover: `useUnscheduleTraining` (regra AD-005 no servidor).
- Estado do dia: `useDayDetail`, `useDayRemoval`, `useDoneDates`, `todayState`.
- Progressão em Evolução: `ProgressionList` e `useProgression` como estão.

## Decisões

- O rodapé do treino fica dentro de cada página do pager, fora da rolagem: o estado do cartão (rascunho e descanso) não precisa subir para a rota.
- A aba Treinos é um grupo `(tabs)/(treinos)` com uma pilha: `/diario` e `/treinos` continuam os mesmos endereços.
