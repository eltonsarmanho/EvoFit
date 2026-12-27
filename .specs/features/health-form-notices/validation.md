# health-form-notices Validation

**Veredito**: FAIL

**Data**: 2026-12-27
**Spec**: `.specs/features/health-form-notices/spec.md`
**Diff**: app `6cd3055..3aa80f1` (a correção de texto em `features/evolution` ficou fora), backend `main...f6b5cf98` (`feat/mobile-anamnesis-notices`)
**Verificador**: subagente independente (autor ≠ verificador)

## Bloqueio principal (HFN-14)

As rotas `/api/student/*` não exigem o token do app. `own_profile` (`api/routes/student.py:15-20`) usa o parâmetro `google_id`, que o middleware só reescreve quando há Bearer (`api/mobile_auth/middleware.py:74-86`).

Reprodução local (SQLite em memória, sem rede, sem cabeçalho `Authorization` nem sessão):

- `POST /api/student/anamnesis?google_id=aluno-a` → 200 e grava a resposta em nome do aluno
- `GET /api/student/anamnesis?google_id=aluno-a` → 200 com as respostas de saúde
- `GET /api/student/notices?google_id=aluno-a` → 200

Basta saber o e-mail (ou o `google_id`) do aluno. Outras rotas antigas têm a mesma falha conhecida, mas estas são novas, só o app as usa e a spec pede identidade pelo token. O `frontend/middleware.ts` redireciona quem não tem sessão no proxy do site, porém um usuário logado no site passa por ele. A exposição em produção não foi verificada (sem acesso ao servidor). Como o app não tem sessão web, é provável que seu caminho até a API não passe por esse middleware (inferência).

**Correção sugerida**: exigir o token do app nas rotas de `student.py`, como `current_user` de `api/routes/polar_mobile.py:103`, com teste de 401 sem Bearer e de `google_id` alheio ignorado com Bearer.

## Tarefas

T1 a T7 marcadas como concluídas em `tasks.md`.

## Critérios de aceite

Caminhos do app relativos a `tests/`. `B:` é `tests/tenancy/` do backend.

| ID | Resultado esperado | Evidência | Resultado |
| -- | ------------------ | --------- | --------- |
| HFN-01 | Seção "Questionário" e linha no Perfil | `anamnesis/screen.test.tsx:81` `getByRole('header', { name: 'Questionário' })` (seção isolada) | ⚠️ Parcial: nada prova que está no Perfil (A15) |
| HFN-02 | "Pedido do professor" só com pedido | `anamnesis/screen.test.tsx:82` `press('Formulário Saúde, Pedido do professor')`, `:90` linha sem o texto | ✅ |
| HFN-03 | 4 passos com validade | `anamnesis/screen.test.tsx:119` `'Passo 1 de 4: Rotina de treino · vale até 02/01/2027'`, `anamnesis/domain.test.ts:27` | ✅ |
| HFN-04 | "Sem pedido do professor", leitura, sem PAR-Q | `anamnesis/screen.test.tsx:106-110` | ✅ |
| HFN-05 | Perguntas e condições do servidor, preenchidas | `anamnesis/domain.test.ts:10-12`, `anamnesis/screen.test.tsx:120` `checked).toBe(true)`, `api/student-endpoints.test.ts:27` | ✅ |
| HFN-06 | Não avança e indica a pergunta | `anamnesis/screen.test.tsx:128-129`, `anamnesis/domain.test.ts:16,23` | ✅ |
| HFN-07 | Orientar profissional de saúde | `anamnesis/screen.test.tsx:139,143` | ✅ (o aviso repetido após o envio não tem teste, A7) |
| HFN-08 | Envio desabilitado sem autorização | `anamnesis/screen.test.tsx:149` `disabled).toBe(true)` | ✅ |
| HFN-09 | "Enviado ao seu professor", `filled_by` aluno, e-mail sem saúde | `anamnesis/screen.test.tsx:155-159`, `B:test_student_anamnesis.py:42-46` | ✅ |
| HFN-10 | Aviso de indisponível, nada gravado | `anamnesis/screen.test.tsx:172-173`, `B:test_student_anamnesis.py:64-65,81,86` | ⚠️ Parcial: "respondido pelo professor" sem teste (B3). "Substituído" sem teste no app |
| HFN-11 | Respostas ficam, tentar de novo | `anamnesis/screen.test.tsx:184,189` `calls[1]).toEqual(calls[0])` | ✅ |
| HFN-12 | Envio desabilitado, precisa de internet | `anamnesis/screen.test.tsx:199-200` | ✅ |
| HFN-13 | Confirmação dizendo que se perdem | `anamnesis/screen.test.tsx:213-216` (`usePreventRemove` simulado) | ✅ |
| HFN-14 | Só o aluno identificado pelo token | `B:test_student_anamnesis.py:92-93` cobre apenas a sessão simulada | ❌ FAIL: acesso sem token |
| HFN-15 | Sem resultado do PAR-Q nem orientação | `B:test_student_anamnesis.py:33` `hint == ""`, `:42` corpo exato, `:57` | ✅ |
| HFN-16 | Sino no topo do Início, número e rótulo | `notices/notices.test.tsx:54-55` (sino isolado) | ⚠️ Parcial: nada prova que está no Início (A14) |
| HFN-17 | Aviso no envio do questionário | `B:test_student_notices.py:120` | ✅ |
| HFN-18 | Aviso com o nome do treino | `B:test_student_notices.py:90-91,101,110` | ⚠️ Parcial: cópia de treino de ciclo encerrado sem teste (B11) |
| HFN-19 | Do mais novo ao mais antigo, "Lido"/"Não lido" | `notices/notices.test.tsx:94-95`, `B:test_student_notices.py:34-39` | ✅ |
| HFN-20 | Marca como lido e abre o destino | `notices/notices.test.tsx:109-111`, `B:test_student_notices.py:37-39` | ✅ |
| HFN-21 | "Nenhum aviso" | `notices/notices.test.tsx:118` | ✅ |
| HFN-22 | Erro com "Tentar de novo", sino sem número | `notices/notices.test.tsx:63,125-128` | ⚠️ Parcial: erro depois de uma leitura boa sem teste (A12) |
| HFN-23 | Esconder sino e seção | `notices/notices.test.tsx:70`, `anamnesis/screen.test.tsx:97` | ✅ |
| HFN-24 | Reler ao voltar ao primeiro plano | `notices/notices.test.tsx:84` `'Avisos, 1 não lido'` | ✅ |
| HFN-25 | Nada do aluno anterior | `notices/notices.test.tsx:137`, `session/session-manager.test.ts:264` `resetCache`, ligação em `src/features/auth/session.ts:19` | ✅ |
| HFN-26 | Só o primeiro envio simultâneo | `B:test_student_anamnesis.py:62-65` (em sequência) | ⚠️ Parcial: `claim` sem teste de disputa (B4) |
| HFN-27 | Troca de professor invalida | `B:test_student_anamnesis.py:86` | ✅ |

**Status**: 20 cobertos, 6 parciais, 1 falha.

## Sensor de discriminação

Profundidade P0 (dados de saúde e posse). Mutantes em cópias via `git archive` no scratchpad. App: suítes de anamnese, avisos, API, Início, rotas e Perfil (A14 e A15 com a suíte inteira). Backend: `tests/tenancy` e `tests/account_deletion` com `-x`.

| # | Mutação | Onde | Morreu? |
| - | ------- | ---- | ------- |
| A1 | ignora a cadeia `show_if` | `anamnesis/domain.ts:16` | ✅ |
| A2 | "Outra" deixa de ser obrigatória | `anamnesis/domain.ts:25` | ✅ |
| A3 | envio sem autorização | `anamnesis-form.tsx:211` | ✅ |
| A4 | 410 tratado como falha comum | `anamnesis-form.tsx:105` | ✅ |
| A5 | sai sem confirmar | `anamnesis-form.tsx:70` | ✅ |
| A6 | PAR-Q na leitura | `anamnesis-screen.tsx:28` | ✅ |
| A7 | sem orientação após o envio | `anamnesis-form.tsx:119` | ❌ |
| A8 | releitura troca o pedido aberto | `anamnesis-screen.tsx:61` | ❌ (quase equivalente: o formulário guarda o próprio estado) |
| A9 | lido não vai ao servidor | `use-notices.ts:55` | ✅ |
| A10 | não relê ao voltar | `use-notices.ts:35` | ✅ |
| A11 | `gcTime: Infinity` nas respostas de saúde | `use-anamnesis.ts:20` | ❌ |
| A12 | número mantido com erro | `notice-bell.tsx:19` | ❌ |
| A13 | não relê avisos após o envio | `anamnesis-form.tsx:103` | ❌ |
| A14 | remove o sino do Início | `home-screen.tsx:64` | ❌ |
| A15 | remove a seção do Perfil | `profile-screen.tsx:120` | ❌ |
| B1 | aceita pedido do professor anterior | `services/anamnesis.py:155` | ✅ |
| B2 | aceita pedido expirado | `services/anamnesis.py:155` | ✅ |
| B3 | pedido já respondido pelo professor continua aberto | `services/anamnesis.py:159` | ❌ |
| B4 | `claim` aceita reuso | `services/anamnesis.py:166` | ❌ |
| B5 | expõe orientação das lesões | `routes/anamnesis.py:91` | ✅ |
| B6 | PAR-Q volta nas respostas | `routes/anamnesis.py:74` | ✅ |
| B7 | marca aviso de outro aluno | `services/notices.py:33` | ✅ |
| B8 | lista avisos de todos | `services/notices.py:23` | ✅ |
| B9 | aviso repetido não atualiza a data | `services/notices.py:19` | ❌ |
| B10 | avisa fora de ciclo vigente | `routes/training_templates.py:500` | ✅ |
| B11 | aviso aponta o treino antigo após a cópia | `routes/training_templates.py:502` | ❌ |

**Resultado**: 26 injetados, 15 mortos, 11 sobreviventes. FAIL.

## Dados de saúde no app

Conferido por leitura: nada de anamnese em SQLite, `response_cache`, parâmetro de rota ou log (o único `console` é o de vídeo, só em `__DEV__`). Não há persistência do TanStack Query. `AppApiError` não carrega corpo nem cabeçalhos (`src/services/api/errors.ts:19`). O envio é função simples com estado local e a consulta usa `gcTime: 0`, apagada no fim da sessão. O e-mail ao professor não leva respostas.

Ressalva: o design diz que o cache sai ao deixar a tela, mas a seção do Perfil mantém a consulta montada, então as respostas ficam em memória enquanto a aba existir.

## Qualidade

Código enxuto e nos padrões do repositório (Zod, `AppApiError`, tokens, AD-002). Migração idempotente no `deploy.sh`, exclusão de conta apaga os avisos, TDD atualizado. Guias seguidos: os dois `CLAUDE.md`, salvo a identidade pelo token pedida na spec.

Observações sem bloqueio (por leitura, não reproduzidas):

- O `POST` não leva o id do pedido: um formulário aberto antes de o professor reenviar é aceito no pedido novo. A spec não define se isso é "substituído"
- Com dados em cache, a tela pode abrir o formulário de um pedido já respondido e só avisar no envio (410)
- `stepOf` põe "Informações adicionais" (`pain_or_limits`) no passo "Dor hoje" por causa do prefixo `pain_`
- A branch do backend está 2 commits atrás da `main`

## Gate

| Comando | Resultado |
| ------- | --------- |
| `npm run typecheck` | sem erros |
| `npm run lint` | sem erros |
| `npx jest -w 4` | 216 suítes, 3856 testes passaram, 0 falhas, 0 pulados |
| `DATABASE_URL=sqlite:// venv/bin/pytest -q -p no:warnings` | 1426 passaram, 1 pulado (não investigado), 42 subtestes |

A contagem antes da funcionalidade não foi medida. Os testes novos foram acrescentados em arquivos novos e os ajustes em testes antigos só liberam o sino.

## Correções propostas (em ordem)

1. HFN-14: exigir o token do app em `/api/student/*`, com teste (bloqueio)
2. HFN-16 e HFN-01: testar o sino dentro do `HomeScreen` e a seção dentro do `ProfileScreen`
3. HFN-26: testar `claim` chamado duas vezes para o mesmo convite
4. HFN-18: testar a edição que vira cópia e conferir o `ref_id` novo
5. HFN-10: testar o pedido respondido pelo professor depois do envio
6. HFN-22: testar o sino com erro depois de uma leitura boa
7. Menores: data do aviso repetido (B9), orientação após o envio (A7), releitura dos avisos (A13), `gcTime` (A11)

Falta também o teste de ponta a ponta no aparelho (UAT), não feito pelo verificador.
