# garmin-connection Validation

## Validation: garmin-connection - FAIL

**Verdict**: FAIL (primeira rodada)
**Data**: 2026-12-07
**Spec**: `.specs/features/garmin-connection/spec.md` (GARM-01..17 e casos de borda)
**Faixa do diff**: `b4ac2bf..76e1576`
**Verifier**: sub-agente independente (autor != verificador). Sensor e sondas em `git worktree` descartável, já removido, sem `git stash`. O `git status --porcelain` do repositório real ficou igual antes e depois do sensor. Nenhuma chamada ao servidor real ou à Garmin.

Veredito em uma linha: o gate está verde e estável, mas o GARM-12 é violado ao desconectar durante uma sincronização, o estado vazio da Evolução ainda manda conectar pelo site e 9 de 20 mutantes sobreviveram, entre eles a montagem da sincronização automática no app.

**ACs**: 14 com evidência e resultado igual ao do spec, 2 parciais (GARM-07, GARM-11), 1 violado (GARM-12).
**Sensor**: 20 mutantes, 11 mortos, 9 sobreviventes.
**Gate**: `npm run typecheck && npm run lint && npm test` verde. 148 suítes, 2514 testes, nenhum pulado (antes da feature: 2438). Nenhum teste removido nem asserção enfraquecida.
**Instabilidade**: `npx jest tests/garmin` 10 vezes seguidas, 76 de 76 em todas.

---

## Tasks

T1 a T8 marcadas `Done`, um commit por task. O item de T6 "Rota `relogio` protegida pela sessão" não tem teste (mutante M08).

---

## Critérios de aceite (evidência ou zero)

Caminhos: `ep` = `tests/garmin/endpoints.test.ts`, `dom` = `tests/garmin/domain.test.ts`, `sync` = `tests/garmin/sync.test.ts`, `auto` = `tests/garmin/auto-sync.test.tsx`, `form` = `tests/garmin/connect-form.test.tsx`, `tela` = `tests/garmin/garmin-screen.test.tsx`, `ent` = `tests/garmin/entry-points.test.tsx`.

| AC | Resultado esperado pelo spec | Evidência (arquivo:linha e asserção) | Situação |
| -- | ---------------------------- | ------------------------------------ | -------- |
| GARM-01 | "Não conectado", "Conectado" com a idade, "Conexão expirada. Entre de novo." | `tela:75` `findByText(title)`, `tela:84-85` `'Última sincronização há 5 min'`, `dom:24` `connectionOf(state).toBe(expected)` | PASS (ver lacunas 4 e 11) |
| GARM-02 | Campos, senha oculta sem correção e o texto da senha | `form:35` `getByText(NOTE)`, `form:37-38` `secureTextEntry true`, `autoCorrect false` | PASS |
| GARM-03 | Um único POST, botão em `loading`, 60 s | `form:58` `busy true`, `form:61-62` `toHaveBeenCalledTimes(1)`, `ep:48` `timeout 60_000` | PASS (M14 sobreviveu) |
| GARM-04 | Campo do código e reenvio dos três valores | `form:73`, `form:82` `{email, password, mfaCode: '222222'}`, `ep:56` `mfa_code` | PASS |
| GARM-05 | "Relógio conectado." e sincronização | `tela:100-102` texto, `'2 atividades novas.'`, `sync` 1 vez | PASS |
| GARM-06 | Três mensagens por status, formulário mantido | `dom:74` (400, 429, 500, rede, erro qualquer), `form:92-94` | PASS |
| GARM-07 | Nada guardado, senha e código apagados | `form:64` senha `''`. Código no sucesso sem asserção (M12). Nenhum teste negativo de armazenamento, cache ou log | PARCIAL. Por leitura: os segredos só existem no estado de `connect-form.tsx`, sem `useMutation`, store, SQLite, log ou rota, e o `AppApiError` descarta o `config` |
| GARM-08 | Confirmação com os dois textos e só depois o DELETE | `tela:149-154` textos e `not.toHaveBeenCalled`, `tela:157-158` | PASS |
| GARM-09 | Três botões desabilitados e "Precisa de internet." | `form:101-104`, `tela:184-186` | PASS |
| GARM-10 | Sem formulário sem `https` fora do desenvolvimento | `tela:198-199`, `dom:78-80` | PASS |
| GARM-11 | Um POST ao abrir ou voltar, com intervalo de 1 hora | `dom:32-51` regra e limites, `auto:46`, `auto:87-92`. Nada prova que o layout das abas monta o hook (M06) | PARCIAL |
| GARM-12 | Nunca uma segunda sincronização em andamento, e o aviso no cartão e na tela | `sync:67` `toHaveBeenCalledTimes(1)`, `tela:113`, `ent:40`. Sonda A: sincronizar, desconectar e reconectar deixa 2 chamadas em andamento | FAIL |
| GARM-13 | Sem intervalo e as três frases | `dom:64`, `tela:116`, `sync:51` | PASS |
| GARM-14 | Mensagem no cartão e na tela, sem alerta | `sync:94`, `tela:131-132`, `ent:40` | PASS |
| GARM-15 | Descartar as cópias e recarregar os gráficos | `sync:81-82` cópia apagada e `invalidateQueries(['charts'])` | PASS (proteção contra leitura em andamento sem teste, M04 e M05) |
| GARM-16 | Resultado ignorado com outro aluno | `sync:128-129`, `sync:135` | PASS |
| GARM-17 | Sem tentativa e sem erro offline | `auto:73-74`, `ent:48`, `tela:187` | PASS |

### Casos de borda

- [x] Sem perfil de aluno: `tela:131` (404 com estado conectado)
- [x] Estado não carrega: `tela:207-211` e `auto:65`
- [x] Código pedido de novo: `form:77`
- [x] Sair durante a conexão: `form:116` `onConnected` chamado uma vez

### Lacunas de precisão do spec

- GARM-12 não diz o que desconectar faz com uma sincronização em andamento.
- GARM-03 "um único POST": com o token de acesso vencido, o interceptor repete o POST uma vez depois de renovar. A recusa acontece antes do login na Garmin, então há um único login, mas o spec não diz isso.
- O caso de borda do código cobre só o novo `requires_mfa`. O contrato também permite 400 depois de um envio com código, e o aluno lê "Confira o e-mail e a senha".

---

## Sensor de discriminação

Suítes rodadas por mutante: `tests/garmin`, `tests/routes`, `tests/auth`, `tests/evolution`, `tests/home` (860 testes).

| Mutante | Onde | Falha injetada | Resultado |
| ------- | ---- | -------------- | --------- |
| M01 | `src/features/garmin/sync.ts` | Sem a trava de uma por vez | Morto |
| M02 | `src/features/garmin/sync.ts` | Sem o descarte por troca de aluno | Morto |
| M03 | `src/features/garmin/sync.ts` | Ignora atividades atualizadas | Morto |
| M04 | `src/features/garmin/sync.ts` | Não cancela as leituras de gráfico | **Sobreviveu** |
| M05 | `src/features/evolution/queries.ts` | Leitura semanal sem `signal` | **Sobreviveu** |
| M06 | `src/app/(tabs)/_layout.tsx` | Remove `useGarminAutoSync()` | **Sobreviveu** |
| M07 | `src/features/home/components/home-screen.tsx` | Remove o `GarminCard` | **Sobreviveu** |
| M08 | `src/app/_layout.tsx` | Rota `relogio` fora da proteção | **Sobreviveu** |
| M09 | `src/features/garmin/domain.ts` | `>` vira `>=` no intervalo | Morto |
| M10 | `src/features/garmin/domain.ts` | Automática em servidor antigo | Morto |
| M11 | `src/features/garmin/sync.ts` | Tentativa registrada só quando há resposta | **Sobreviveu** |
| M12 | `connect-form.tsx` | Código não apagado no sucesso | **Sobreviveu** |
| M13 | `connect-form.tsx` | Senha não apagada no sucesso | Morto |
| M14 | `connect-form.tsx` | Sem a guarda de envio em andamento | **Sobreviveu** |
| M15 | `garmin-screen.tsx` | Desconectar sem `resetGarminSync()` | **Sobreviveu** |
| M16 | `garmin-screen.tsx` | Senha sem `https` | Morto |
| M17 | `src/features/garmin/sync.ts` | Estado inicial falso | Morto |
| M18 | `connect-form.tsx` | "Conectar" ativo offline | Morto |
| M19 | `use-garmin-auto-sync.ts` | Tenta sem internet | Morto |
| M20 | `src/services/endpoints/garmin.ts` | Tempo limite de 15 s | Morto |

**Profundidade**: ampliada (credencial de terceiro e dados do aluno). **Resultado**: 11 de 20 mortos.

### Sondas de comportamento

- A: sincronização presa, "Desconectar relógio" continua ativo, desconectar e reconectar gera 2 chamadas de sincronização em andamento.
- B: sincronização responde `success: false` com o relógio já removido. O estado não é relido (1 leitura) e a tela continua "Conectado".
- C: a conexão falha por rede ou tempo limite. O estado não é relido, mesmo que o servidor tenha concluído a conexão.

---

## Lacunas por prioridade

1. **Maior. Texto contradiz a feature.** `src/features/evolution/components/training-view.tsx:62` mostra "Conecte seu relógio pelo site" nos três blocos vazios, logo acima do botão "Relógio Garmin". Quem já conectou no app lê que precisa conectar no site. `tests/evolution/training-view.test.tsx:400-402` fixa o texto antigo. Correção: novo texto, sem "pelo site", e o teste junto.
2. **Maior. GARM-12.** `garmin-screen.tsx:47` e `:113`, `sync.ts:41`: `resetGarminSync()` solta a trava com a chamada ainda no ar, e "Desconectar relógio" fica ativo durante a sincronização. Duas sincronizações simultâneas podem gastar o limite de chamadas da Garmin. Correção: desabilitar "Desconectar relógio" enquanto `phase === 'syncing'`, ou manter a trava presa à promessa pendente.
3. **Maior. Montagem sem teste.** M06, M07 e M08: o app pode perder a sincronização automática, o cartão da Início ou a proteção da rota com o gate verde. Todos os testes de rota substituem `useGarminAutoSync` e nenhum afirma que foi chamado.
4. **Média. Estado velho depois de `success: false`.** `sync.ts:80`: pelo contrato atual, um relógio removido em outro lugar responde 200 com `success: false`, não 404. A tela segue "Conectado", com "Sincronizar agora" falhando, até ser reaberta. Correção: invalidar `garminKeys.state` também nesse ramo.
5. **Média. Corrida dos gráficos sem teste** (M04, M05). Teste: segurar uma leitura aberta, sincronizar, liberar e conferir que a cópia antiga não volta.
6. **Média. Intervalo depois de falha sem teste** (M11). Teste: sincronização rejeitada ainda registra a tentativa.
7. **Menor. Asserções fracas** (M12, M14, M15). O teste de envio único usa `submitEditing` num campo não editável, então não exercita a guarda. Falta o teste negativo do GARM-07.
8. **Menor. Falha de rede na conexão** (`garmin-screen.tsx`, `connect-form.tsx`): sem reler o estado, o aluno pode reenviar a senha de uma conexão que já deu certo.
9. **Menor (UX). Código de verificação** (`connect-form.tsx:110`): o campo surge sem dizer de onde vem o código e sem anúncio ao leitor de tela (WCAG 4.1.3, mensagens de status). Sugestão: "Digite o código que a Garmin enviou para você." e foco no campo.
10. **Menor (UX). Diálogo no Android** (`garmin-screen.tsx:58`): sem `{ cancelable: true }`, tocar fora ou usar o voltar do sistema não fecha a confirmação. O restante do app passa essa opção (Material Design 3, diálogos podem ser dispensados).
11. **Menor (UX). Idade congelada** (`garmin-card.tsx:30`, `garmin-screen.tsx:80`): a idade é calculada até a hora da última leitura do estado. Sem internet por horas, a tela segue "há 5 min".
12. **Menor (UX). iOS e VoiceOver**: `accessibilityLiveRegion` só vale no Android, então "Sincronizando" e o resultado não são anunciados no iOS (já anotado em `STATE.md`).

---

## Conferido sem defeito

- Intervalo entre aberturas do app: a tentativa fica em `response_cache`, por aluno. "Sair" apaga a linha, e `last_successful_sync` do servidor continua limitando.
- Troca de aluno: o resultado antigo não é escrito nem mostrado.
- Repetição do POST da senha: só depois da recusa do token. 429, 500 e falha de rede não são repetidos.
- Offline: a automática não consulta nada, e as ações ficam desabilitadas.
- Repositório público: o diff não traz segredo, endereço de produção nem detalhe de infraestrutura.

## Qualidade do código

Mudança pequena e no padrão do repositório (endpoints com Zod, tokens do tema, `AppApiError`, store Zustand). Fora do spec, sem problema: botão de mostrar a senha e os textos "Para conectar, o app precisa de um endereço seguro." e "Não foi possível desconectar. Tente de novo.". Guia seguido: `CLAUDE.md`.

## Não verificado (teste no aparelho)

- Conta Garmin real, com e sem verificação em duas etapas, e o tempo de conexão abaixo de 1 minuto.
- Atividades sem duplicação depois de repetir a sincronização (critério de sucesso que depende do servidor).
- iOS: `KeyboardAvoidingView` sem `keyboardVerticalOffset` numa tela com barra nativa. Conferir se o botão "Conectar" fica acima do teclado.
- Android, leitor de tela e fonte ampliada.

## Rastreabilidade (o `spec.md` não foi alterado)

| Requisito | Novo status |
| --------- | ----------- |
| GARM-01..06, 08..10, 13..17 | Verified |
| GARM-07, GARM-11 | Needs Fix (falta de teste) |
| GARM-12 | Needs Fix (comportamento) |

## Próximo passo

Tarefas de correção para as lacunas 1 a 6 e nova rodada do Verifier (1 de no máximo 3).
