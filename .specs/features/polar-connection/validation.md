# polar-connection Validation

## Validation: polar-connection - FAIL

**Verdict**: FAIL (rodada 1 de no máximo 3)
**Data**: 2026-12-07
**Spec**: `.specs/features/polar-connection/spec.md` (POL-01..17 e 3 casos de borda)
**Faixa do diff**: `e83f953..557d19a`
**Verifier**: sub-agente independente (autor != verificador). Sensor e reproduções em `git worktree` descartável, já removido, sem `git stash` e sem alterar a árvore real. Os critérios do servidor (POL-10 a POL-13 e POL-17) têm relatório próprio no repositório privado.

Veredito em uma linha: o fluxo de conectar e desconectar cumpre a spec, mas depois de uma desconexão recusada a sincronização fica sem texto de andamento e sem resultado, e duas partes da sincronização automática podem quebrar sem nenhum teste falhar.

**ACs do app**: 11 de 12 com evidência e resultado igual ao do spec (POL-16 incompleto).
**Gate**: `npm run typecheck && npm run lint && npm test` verde. 158 suítes, 2669 testes, nenhum pulado (antes: 156 e 2636). Um teste de `EXPO_PUBLIC_WEB_URL` saiu de `tests/env.test.ts`, justificado pela substituição de PROF-15.
**Sensor**: 27 mutantes, 19 mortos, 8 sobreviventes.

Não há `tasks.md` nem `design.md`.

---

## Critérios de aceite (evidência ou zero)

`card` = `tests/profile/polar-card.test.tsx`, `auto` = `tests/profile/polar-auto-sync.test.ts`, `ep` = `tests/profile/endpoints.test.ts`, `link` = `tests/routes/native-intent.test.ts`.

| AC | Resultado esperado | Evidência (arquivo:linha e asserção) | Situação |
| -- | ------------------ | ------------------------------------ | -------- |
| POL-01 | "Conectar Polar" e o texto sobre a senha | `card:111-112` os dois textos exatos, `card:113-114` sem sincronizar nem desconectar | PASS |
| POL-02 | Endereço pedido ao servidor e aberto na janela do sistema | `card:124-125` `openAuthSessionAsync(LOGIN, 'evofit://polar', { preferEphemeralSession: true })`, `ep:64-67` recusa endereço fora da Polar | PASS |
| POL-03 | "Conectado" só depois de ler o servidor | `card:127` ausente antes, `card:129` presente depois, `card:201-202` | PASS |
| POL-04 | "Não conectado" e "Conexão cancelada." | `card:155-157` fechar, dispensar e negar | PASS |
| POL-05 | Texto dos consentimentos | `card:166` | PASS |
| POL-06 | Texto de falha e nova tentativa | `card:181-182` cinco causas, `card:191` | PASS |
| POL-07 | Desabilitado e "Precisa de internet." | `card:209-210` | PASS |
| POL-08 | Código só em memória, enviado uma vez, sem segredo no app | `card:139-142` cache, mutation, tela e log sem o código, `ep:77-78` só no corpo, `link:6-7` o roteador ignora o retorno | PASS |
| POL-09 | Texto sobre o que a Polar entrega | `card:96` | PASS |
| POL-14 | Confirmação com o texto exato | `card:253-259` título, mensagem, botões e nada chamado | PASS |
| POL-15 | "Não conectado" só após o servidor | `card:268` antes, `card:272` depois, `card:281-282` recusa | PASS |
| POL-16 | Sincroniza ao abrir ou voltar, no máximo uma vez por hora | `auto:50-51`, `auto:66` seis situações sem chamada, `tests/routes/root-layout.test.tsx:147`. Nenhum teste executa `usePolarAutoSync` nem confere que `last_successful_sync` sobrevive à validação da resposta | **GAP** (lacunas 2 e 3) |

## Casos de borda

| Caso | Evidência | Situação |
| ---- | --------- | -------- |
| Toques com a janela aberta | `card:223` uma só chamada, mesmo reabrindo o cartão | PASS |
| App encerrado com a janela aberta | `link:7` abre no Perfil, que lê o estado no servidor | PASS (sem aparelho) |
| Outro aluno entra antes da resposta | `card:235-236` | PASS |

## Link de retorno, abertura fria e app aberto

Conferido com o `getLinkingConfig` real do `expo-router` 58 e o `+native-intent.tsx` real (teste descartável), em iOS e Android:

| Formato | Origem | App fechado | App aberto |
| ------- | ------ | ----------- | ---------- |
| `evofit://polar?…` | build | `/perfil` | ignorado |
| `exp://<host>/--/polar?…` | Expo Go na rede local ou túnel sem TLS | `/perfil` | ignorado |
| `exps://<host>/--/polar?…` | Expo Go com servidor de desenvolvimento `https` | passa ao roteador | passa ao roteador |

`Linking.createURL('polar')` real devolve exatamente esses três formatos. O `exps://` não é aceito pelo app nem pelo servidor, então a conexão nem começa (lacuna 6). Os testes de rota retiram o `+native-intent` do roteador (`tests/setup-router.js`), portanto a ligação com o roteador não tem teste permanente.

---

## Sensor de discriminação

| # | Arquivo:linha em `src/` | Mutação | Resultado |
| - | ----------------------- | ------- | --------- |
| A01 | `features/profile/polar.ts:104` | Sem conferir o `state` | Morto |
| A02 | `features/profile/polar.ts:107` | Conclui após troca de sessão | Morto |
| A03 | `app/+native-intent.tsx:9` | Nunca ignora o retorno | Morto |
| A04 | `app/+native-intent.tsx:10` | Abertura fria mantém o link | Morto |
| A05 | `app/+native-intent.tsx:2` | Sem o formato do Expo Go | Morto |
| A06 | `services/endpoints/polar.ts:11` | Qualquer endereço `https` | Morto |
| A07 | `features/profile/polar.ts:99` | Sessão não efêmera | Morto |
| A08 | `features/profile/polar.ts:128` | Sem reler o estado | Morto |
| A09 | `features/profile/polar.ts:60` | Gravação ignora a troca de sessão | **Sobreviveu** |
| A10 | `features/profile/polar.ts:121` | Sem a trava de conexão | Sobreviveu (quase equivalente: o botão já fica desabilitado) |
| A11 | `features/profile/polar.ts:141` | Consentimento em outro status | Morto |
| A12 | `features/profile/polar.ts:105` | Negar vira falha | Morto |
| A13 | `features/profile/components/polar-card.tsx:101` | Conectar ativo sem internet | Morto |
| A14 | `features/profile/components/polar-card.tsx:114` | Desconecta sem perguntar | Morto |
| A15 | `features/profile/components/polar-card.tsx:116` | Desconectar ativo durante a sincronização | **Sobreviveu** |
| A16 | `features/profile/components/polar-card.tsx:109` | Sincronizar ativo durante a desconexão | **Sobreviveu** |
| A17 | `features/profile/polar.ts:164` | Sincroniza sem estar conectado | Morto |
| A18 | `features/profile/polar.ts:75` | Tentativa não registrada | Morto |
| A19 | `features/profile/polar.ts:160` | Sincroniza sem internet | Morto |
| A20 | `app/(tabs)/_layout.tsx:13` | Hook não montado | Morto |
| A21 | `features/profile/use-polar-auto-sync.ts:6` | Hook não chama a sincronização | **Sobreviveu** |
| A22 | `services/endpoints/polar.ts:8` | Resposta perde `last_successful_sync` | **Sobreviveu** |
| A23 | `features/profile/polar.ts:123` | Sem estado de "conectando" ou "desconectando" | **Sobreviveu** |
| A24 | `features/profile/polar.ts:108` | Código no log | Morto |
| A25 | `features/profile/components/polar-card.tsx:92` | Sem o texto de POL-09 | Morto |
| A26 | `features/garmin/use-on-app-open.ts:18` | Volta ao primeiro plano ignorada | Morto |
| N12 | `features/profile/polar.ts:62` | Sessão nova herda o estado da anterior | **Sobreviveu** |

---

## Lacunas em ordem e correção sugerida

1. **Média, regressão de PROF-16 (reproduzida).** Depois de uma desconexão recusada, `link` continua `disconnectFailed` (`src/features/profile/polar.ts:76`) e tem prioridade sobre a mensagem da sincronização (`src/features/profile/components/polar-card.tsx:57-61`). Ao tocar em "Sincronizar Polar" não aparecem "Sincronizando seu relógio…" nem "N atividades novas.", e o erro antigo permanece. Correção: a sincronização limpa o `disconnectFailed`. Pronto quando um teste recusa a desconexão, sincroniza e vê o andamento e a contagem.
2. **Média, POL-16 (teste).** A22. Se o esquema deixar de ler `last_successful_sync`, o app nunca mais sincroniza sozinho e nada falha. Conferir em `ep` que `getPolarState` devolve o campo.
3. **Média, POL-16 (teste).** A21. Testar `usePolarAutoSync` com sessão aberta e ver a sincronização na abertura e na volta ao primeiro plano.
4. **Menor, isolamento entre sessões (teste).** A09 e N12. Testar uma falha atrasada da sessão anterior com a nova sincronizando.
5. **Menor (teste).** A15, A16 e A23. Conferir o indicador de "conectando" e "desconectando" e os botões travados entre si.
6. **Menor.** Com `exps://` a conexão sempre falha com "Não foi possível conectar o Polar.". Aceitar o formato ou anotar que o teste usa a rede local.
7. **Menor, UX (reproduzida).** Se a conexão dá certo e a releitura do estado falha, o cartão mostra "Não conectado" sem nenhuma mensagem. Sugestão: "Não foi possível confirmar a conexão." com "Tentar de novo".

## Precisão do spec

- O teste independente de "Servidor conclui a autorização" pede que o segundo retorno seja recusado. A recusa acontece na conclusão e depois dela, não em um retorno repetido antes de concluir.
- A linha de "Assumptions" marcada com "n" continua sem aceite do usuário.

## Revisão de código

- Conforme: sem `useMutation` no fluxo, código e `state` só em variáveis locais, erros como `AppApiError`, tema por tokens, regra de uma hora compartilhada com o Garmin, nenhum endereço de produção no repositório.
- `resetPolarSync` só é usado em teste e não limpa as travas.

## Ideias de UX (não bloqueiam)

- No Android o login do Polar fica no navegador do aparelho. Em aparelho compartilhado, avisar para conferir qual conta Polar está aberta antes de autorizar.
- Após conectar, oferecer "Sincronizar agora" junto do aviso de que só chegam treinos novos.

## Não verificado

Nenhum teste em aparelho e nenhuma conexão com a Polar real. No Android, testar: trocar de app durante o login (a janela do sistema do Expo trata a volta ao EvoFit como cancelamento), fechar a aba, e o retorno com o app encerrado. No iOS, o aviso da janela de autenticação. Também falta o critério de sucesso (ver um treino novo no EvoFit).

## Rastreabilidade

| Requisito | Situação |
| --------- | -------- |
| POL-01 a POL-09, POL-14, POL-15 | Verificado |
| POL-16 | Precisa de correção |
| POL-10 a POL-13, POL-17 | Ver o relatório do repositório privado |
