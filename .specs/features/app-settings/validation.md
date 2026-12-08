# app-settings Validation

**Date**: 2026-12-07
**Spec**: `.specs/features/app-settings/spec.md`
**Diff range**: app `8ec56c5..adb78f7` (correções após a rodada 3 em `663f4b0..adb78f7`), servidor (repositório privado) `e9df7ecd..4cd1ca40`
**Rodada**: confirmação após a rodada 3, pedida pelo responsável
**Verifier**: sub-agente independente (autor diferente do verificador)

**Verdict: PASS**

S1 e N27 foram corrigidos, e os mutantes sobre as correções morrem.

## Task Completion

Não há `tasks.md`. Um commit no app (`cb0dfe4`) e um no servidor, entregues.

## Spec-Anchored Acceptance Criteria

| AC | Resultado esperado | Evidência | Resultado |
| -- | ------------------ | --------- | --------- |
| CONF-01 | Três opções com a atual marcada | `tests/settings/settings-section.test.tsx:19` seleção `[true, false, false]`. Nenhum teste mostra a seção dentro do Perfil | PASS |
| CONF-02 | Sem escolha segue o aparelho | `tests/settings/store.test.ts:40` `setColorScheme('unspecified')` | PASS |
| CONF-03 | Aplica na hora em todas as telas | `tests/settings/store.test.ts:108` `setColorScheme('light')`. A repintura das telas só se vê em aparelho | PASS |
| CONF-04 | Reabre com a aparência escolhida | `tests/settings/store.test.ts:59`, `tests/routes/root-layout.test.tsx:123` | PASS |
| CONF-05 | Chave com o texto exato | `tests/settings/settings-section.test.tsx:29` e `:47` | PASS |
| CONF-06 | Desligada: sem contagem, aviso do fim ou tela acesa | `tests/training/exercise-card.test.tsx:213` sem "Descanso". A spec agora mantém a vibração do toque | PASS |
| CONF-07 | Ligada: conta como antes | `tests/training/exercise-card.test.tsx:177` | PASS |
| CONF-08 | Aplica e grava só o campo mudado | `tests/settings/store.test.ts:108`, `:156`, `tests/api/settings-endpoints.test.ts:12`. Servidor: `test_a_write_keeps_the_fields_that_were_not_sent` | PASS |
| CONF-09 | Falhou: guarda e reenvia ao reabrir | `tests/settings/store.test.ts:116`. `:225` mantém as duas escolhas não enviadas | PASS |
| CONF-10 | Ao entrar usa o servidor, salvo não enviada | `tests/settings/store.test.ts:49`, `tests/routes/root-layout.test.tsx:123`. `:232` escolha não enviada vence o servidor, `:241` escolha durante a leitura mantém o outro campo. `:267` duas escolhas durante a mesma leitura, `:282` escolha durante o reenvio | PASS |
| CONF-11 | Ao sair volta a seguir o aparelho | `tests/settings/store.test.ts:140`, `tests/routes/root-layout.test.tsx:138` | PASS |

## Edge Cases

| Caso | Evidência | Resultado |
| ---- | --------- | --------- |
| Sem cópia e leitura falha | `tests/settings/store.test.ts:40` e `:68` | PASS |
| Gravação no aparelho falha | `tests/settings/store.test.ts:131`. `:204` mantém a escolha ao voltar ao app | PASS |
| Outro aluno antes da resposta | `tests/settings/store.test.ts:87` e `:187` | PASS |
| Treino sem tempo de descanso | `tests/training/exercise-card.test.tsx:204` | PASS |
| Servidor grava só a linha de quem está autenticado, apagada com a conta | `test_each_student_has_their_own_row`, `test_the_migration_creates_the_table_once_and_the_row_leaves_with_the_account` (SQLite, sem PostgreSQL) | PASS |

## Situação dos achados anteriores

| Achado | Situação |
| ------ | -------- |
| B1 envio dos dois campos apagava a outra escolha | corrigido, reprodução repetida envia só `appearance` |
| B2 "Sair" descarta a escolha não enviada | aceito e escrito em CONF-09 |
| B3 envio na conta do próximo aluno | corrigido, reprodução repetida não envia nada |
| B4 escolha antiga de outro celular reenviada | reduzido ao campo mudado, como CONF-09 pede |
| Rodada 2: escolha durante a leitura descartava a resposta inteira | corrigido, `tests/settings/store.test.ts:241` e reprodução repetida |

## Achado da rodada 3 e situação

- **S1** (escolha sumia da tela durante o reenvio): corrigido, `tests/settings/store.test.ts:282`.

## Compatibilidade e ordem de publicação

- A migração só cria uma tabela e roda antes de a API nova entrar. Se falhar, a atual segue no ar. Rodar de novo não muda nada.
- O app já instalado não usa as rotas novas.
- O app novo com servidor antigo: a leitura e a gravação falham em silêncio, os padrões valem e a escolha fica como não enviada.

## Discrimination Sensor

Cópia descartável, removida depois. O repositório do app ficou igual ao inicial.

N27 agora morre. N26 foi repetido sobre a ordem nova e morre. Novo: V1 (`store.ts:81`, volta a zerar as escolhas depois do reenvio), morto. Os demais mortos da rodada 3 (M12 a M14, M16, M17, M23, M24, M26, N12 a N14) ficam, porque o código deles não mudou. N11 segue contado como equivalente.

**Sensor depth**: ampliado
**Result**: 14 de 14 mortos - PASS

## Code Quality

Reusa o cache local por usuário e o controle segmentado. Endpoint e raiz agora têm teste.

## Gate Check

- App: `npm run typecheck && npm run lint && npm test`, 173 suítes e 2963 testes passaram (antes da feature 2873, mais 90).
- Servidor em `4cd1ca40` (sem mudança): pytest da suíte completa em cópia descartável, 436 testes e 42 subtestes passaram. Há trabalho posterior e alheio a estas features no repositório do servidor, não verificado aqui.
- Nenhum teste pulado.

## Fix Plans

Nenhum.

## UX para registrar

A tela de abertura some antes de a cópia local ser aplicada, o que pode piscar o tema do sistema (conferir em aparelho). A chave tem alvo duplo (linha e controle): conferir no leitor de tela que ela é anunciada uma vez.

## Interactive UAT

Não realizado. Falta aparelho: Android e iOS com o sistema claro e o app escuro, e o contrário.

## Requirement Traceability

Verificados: CONF-01 a CONF-11.

