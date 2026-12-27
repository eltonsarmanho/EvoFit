# health-form-notices Validation

**Veredito**: FAIL

**Data**: 2026-12-27 (2ª verificação, após a correção 1)
**Spec**: `.specs/features/health-form-notices/spec.md`
**Diff**: app `6cd3055..42e9115`, backend `main..7c756b95` (`feat/mobile-anamnesis-notices`, já com a `main`)
**Verificador**: subagente independente (autor ≠ verificador)

## Resumo

O bloqueio da 1ª rodada (HFN-14) está resolvido. Resta uma falha no app, reproduzida (HFN-03).

## Falha restante (HFN-03)

O formulário pode abrir com um pedido que já foi substituído. `AnamnesisScreen` fixa `opened` com o primeiro dado disponível (`src/features/anamnesis/components/anamnesis-screen.tsx:61`). A seção do Perfil mantém a consulta em memória, então o primeiro dado pode ser o antigo. A releitura traz o pedido novo, mas o formulário continua enviando o id antigo, que desde a correção vai no envio.

Reprodução em cópia isolada: consulta montada pelo Perfil com o pedido 8, servidor passa a responder 9, formulário aberto e preenchido. A consulta mostrou 9 e o envio levou 8. No servidor, um id diferente do pedido atual responde 410.

Efeito: o aluno preenche os 4 passos, perde as respostas e lê "Peça um novo ao seu professor", embora já exista um novo. Nada é gravado. Exige que o professor reenvie o pedido com o app aberto e o Perfil já visitado (por exemplo, abrir o aviso novo pelo sino).

**Correção sugerida**: abrir o formulário só depois de uma leitura feita pela própria tela, ou usar o id do pedido mais recente sem apagar as respostas. Teste: consulta em cache com id antigo e leitura nova com outro id, conferindo o id enviado.

## HFN-14 reproduzido de novo

SQLite em memória, sem rede, nas 4 rotas de `/api/student/*`:

| Tentativa | Resultado |
| --------- | --------- |
| Sem cabeçalho, com `?google_id=aluno-a` | 401 nas 4, nada gravado |
| Bearer inválido | 401 nas 4 |
| Basic | 401 nas 4 |
| Token do aluno B com o `request_id` de A | 410, nada gravado para A |
| Token do aluno B lendo avisos com `google_id` de A | lista vazia (a dele) |
| Token do aluno B marcando aviso de A | 404 |
| Token do aluno A no próprio pedido | 200 |

A rota agora depende de `current_user` (`api/routes/student.py:15`).

## Tarefas

T1 a T7 marcadas como concluídas em `tasks.md`.

## Critérios de aceite

Caminhos do app relativos a `tests/`. `B:` é `tests/tenancy/` do backend.

| ID | Resultado esperado | Evidência | Resultado |
| -- | ------------------ | --------- | --------- |
| HFN-01 | Seção "Questionário" e linha no Perfil | `anamnesis/screen.test.tsx:81` cabeçalho, `auth/home-screen.test.tsx:278` seção dentro do Perfil | ✅ |
| HFN-02 | "Pedido do professor" só com pedido | `anamnesis/screen.test.tsx:82` `press('Formulário Saúde, Pedido do professor')`, `:90` linha sem o texto | ✅ |
| HFN-03 | 4 passos com a validade do pedido válido | `anamnesis/screen.test.tsx:119`, `anamnesis/domain.test.ts:27` | ❌ pode abrir com o pedido substituído (ver acima) |
| HFN-04 | "Sem pedido do professor", leitura, sem PAR-Q | `anamnesis/screen.test.tsx:106-110` | ✅ |
| HFN-05 | Perguntas e condições do servidor, preenchidas | `anamnesis/domain.test.ts:10-12`, `anamnesis/screen.test.tsx:120` `checked).toBe(true)`, `api/student-endpoints.test.ts:27` | ✅ |
| HFN-06 | Não avança e indica a pergunta | `anamnesis/screen.test.tsx:128-129`, `anamnesis/domain.test.ts:16,23` | ✅ |
| HFN-07 | Orientar profissional de saúde | `anamnesis/screen.test.tsx:139,143` e, após o envio, o teste da linha 223 | ✅ |
| HFN-08 | Envio desabilitado sem autorização | `anamnesis/screen.test.tsx:149` `disabled).toBe(true)` | ✅ |
| HFN-09 | "Enviado ao seu professor", `filled_by` aluno, e-mail sem saúde | `anamnesis/screen.test.tsx:155-160`, `B:test_student_anamnesis.py:59-63` | ✅ |
| HFN-10 | Aviso de indisponível, nada gravado | `anamnesis/screen.test.tsx:172-173`, `B:test_student_anamnesis.py:81,98,103,138-139,147` | ✅ |
| HFN-11 | Respostas ficam, tentar de novo | `anamnesis/screen.test.tsx:184,189` `calls[1]).toEqual(calls[0])` | ✅ |
| HFN-12 | Envio desabilitado, precisa de internet | `anamnesis/screen.test.tsx:199-200` | ✅ |
| HFN-13 | Confirmação dizendo que se perdem | `anamnesis/screen.test.tsx:213-216` (`usePreventRemove` simulado) | ✅ |
| HFN-14 | Só o aluno identificado pelo token | `B:test_student_anamnesis.py:121-122` `status_code == 401`, `:130` `google_id` alheio ignorado | ✅ |
| HFN-15 | Sem resultado do PAR-Q nem orientação | `B:test_student_anamnesis.py:50` `hint == ""`, `:59` corpo exato, `:74` | ✅ |
| HFN-16 | Sino no topo do Início, número e rótulo | `notices/notices.test.tsx:54-55`, `auth/home-screen.test.tsx:274` sino dentro do Início | ✅ |
| HFN-17 | Aviso no envio do questionário | `B:test_student_notices.py:124` | ✅ |
| HFN-18 | Aviso com o nome do treino | `B:test_student_notices.py:94-95,105,114,148-149` (`ref_id` da cópia) | ✅ |
| HFN-19 | Do mais novo ao mais antigo, "Lido"/"Não lido" | `notices/notices.test.tsx` HFN-19, `B:test_student_notices.py:38-43,132` | ✅ |
| HFN-20 | Marca como lido e abre o destino | `notices/notices.test.tsx` HFN-20, `B:test_student_notices.py:41-43` | ✅ |
| HFN-21 | "Nenhum aviso" | `notices/notices.test.tsx:118` | ✅ |
| HFN-22 | Erro com "Tentar de novo", sino sem número | `notices/notices.test.tsx` erro inicial e erro depois de leitura boa (linhas 66-76) | ✅ |
| HFN-23 | Esconder sino e seção | `notices/notices.test.tsx:70`, `anamnesis/screen.test.tsx:97` | ✅ |
| HFN-24 | Reler ao voltar ao primeiro plano | `notices/notices.test.tsx:84` `'Avisos, 1 não lido'` | ✅ |
| HFN-25 | Nada do aluno anterior | `notices/notices.test.tsx:137`, `session/session-manager.test.ts:264` `resetCache`, ligação em `src/features/auth/session.ts:19` | ✅ |
| HFN-26 | Só o primeiro envio simultâneo | `B:test_student_anamnesis.py:81-82,154-155` (`claim` uma vez só) | ✅ |
| HFN-27 | Troca de professor invalida | `B:test_student_anamnesis.py:103` | ✅ |

**Status**: 26 cobertos, 1 falha (HFN-03).

## Sensor de discriminação

Mutantes em cópias via `git archive` no scratchpad. Nesta rodada rodaram os 11 sobreviventes anteriores e 3 novos sobre o código da correção. Os 15 mortos na 1ª rodada não foram repetidos.

| # | Mutação | Onde | Morreu? |
| - | ------- | ---- | ------- |
| A7 | sem orientação após o envio | `anamnesis-form.tsx:119` | ✅ |
| A8 | a tela troca o pedido aberto pela leitura nova | `anamnesis-screen.tsx:61` | ❌ (nenhum teste cobre a troca, que é o caso da falha restante) |
| A11 | `gcTime: Infinity` | `use-anamnesis.ts:20` | ✅ |
| A12 | número mantido com erro | `notice-bell.tsx:19` | ✅ |
| A13 | não relê avisos após o envio | `anamnesis-form.tsx:103` | ✅ |
| A14 | remove o sino do Início | `home-screen.tsx:64` | ✅ |
| A15 | remove a seção do Perfil | `profile-screen.tsx:120` | ✅ |
| A16 | envia outro id de pedido | `anamnesis-form.tsx:101` | ✅ |
| B3 | pedido respondido pelo professor continua aberto | `services/anamnesis.py:159` | ✅ |
| B4 | `claim` aceita reuso | `services/anamnesis.py:166` | ✅ |
| B9 | aviso repetido não atualiza a data | `services/notices.py:19` | ✅ |
| B11 | aviso aponta o treino antigo após a cópia | `routes/training_templates.py:502` | ✅ |
| B12 | rota volta a aceitar o `google_id` solto | `routes/student.py:15` | ✅ |
| B13 | ignora o `request_id` | `routes/student.py:58` | ✅ |

**Resultado**: 14 injetados, 13 mortos, 1 sobrevivente.

## Dados de saúde no app

Conferido por leitura: nada de anamnese em SQLite, `response_cache`, parâmetro de rota ou log (o único `console` é o de vídeo, só em `__DEV__`). Não há persistência do TanStack Query. `AppApiError` não carrega corpo nem cabeçalhos (`src/services/api/errors.ts:19`). O envio é função simples com estado local e a consulta usa `gcTime: 0` (agora testado), apagada no fim da sessão. O e-mail ao professor não leva respostas.

O `design.md` agora descreve o tempo real em memória: enquanto o Perfil ou o formulário usam a consulta.

## Qualidade

Código enxuto e nos padrões do repositório. A correção reaproveita `current_user` do fluxo Polar. Guias seguidos: os dois `CLAUDE.md`.

Observações sem bloqueio (por leitura):

- `stepOf` põe "Informações adicionais" (`pain_or_limits`) no passo "Dor hoje" por causa do prefixo `pain_`
- As rotas novas exigem `MOBILE_JWT_SECRET` (503 sem ele), o mesmo que o login do app já exige
- O app novo exige `pending.id`, então o backend precisa ser publicado antes do app

## Gate

| Comando | Resultado |
| ------- | --------- |
| `npm run typecheck` | sem erros |
| `npm run lint` | sem erros |
| `npx jest -w 4` | 216 suítes, 3860 testes passaram (antes da correção: 3856) |
| `DATABASE_URL=sqlite:// venv/bin/pytest -q -p no:warnings` | 1443 passaram, 1 pulado (não investigado), 42 subtestes |

## Correções propostas

1. HFN-03: não fixar o formulário num pedido lido do cache (ver "Falha restante"), com teste

O verificador não fez teste no aparelho.
