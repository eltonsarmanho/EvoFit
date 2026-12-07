# polar-connection Validation

## Validation: polar-connection - PASS

**Verdict**: PASS (rodada 2 de no máximo 3)
**Data**: 2026-12-07
**Spec**: `.specs/features/polar-connection/spec.md` (POL-01..17 e 3 casos de borda)
**Faixa do diff**: `e83f953..e9926b1`. Rodada 2: `557d19a..e9926b1`
**Verifier**: sub-agente independente (autor != verificador). Sensor e reproduções em `git worktree` descartável, já removido, sem `git stash` e sem alterar a árvore real. Os critérios do servidor (POL-10 a POL-13 e POL-17) têm relatório próprio no repositório privado.

Veredito em uma linha: as lacunas da rodada 1 fecharam. Sobram testes fracos em caminhos defensivos, com o comportamento conferido.

**ACs do app**: 12 de 12 com evidência e resultado igual ao do spec.
**Gate**: `npm run typecheck && npm run lint && npm test` verde. 158 suítes, 2678 testes, nenhum pulado (rodada 1: 2669). Nenhum teste removido.
**Sensor**: rodada 2 com 18 mutantes (8 sobreviventes anteriores e 10 sobre o código novo), 12 mortos, 6 sobreviventes, nenhum deles contraria um AC.

Não há `tasks.md` nem `design.md`.

---

## Rodada 2: lacunas da rodada 1

| Lacuna | Evidência (arquivo:linha e asserção) | Situação |
| ------ | ------------------------------------ | -------- |
| 1. Sincronização escondida após desconexão recusada | `tests/profile/polar-card.test.tsx:292` andamento, `:296` contagem. F01 morto | Fechada |
| 2. `last_successful_sync` sem teste | `tests/profile/endpoints.test.ts:85`. A22 morto | Fechada |
| 3. `usePolarAutoSync` sem teste | `tests/profile/polar-auto-sync.test.ts:77`. A21 morto | Fechada (a volta ao primeiro plano é do `useOnAppOpen`, já coberto) |
| 4. Falha atrasada de outra sessão | `polar-card.test.tsx:360` e o teste de `:347`. A09 morto, o que fecha também o N3 de `profile-devices` | Fechada |
| 5. Indicadores e travas dos botões | `polar-card.test.tsx:329-335`, `:344`. A15, A16 e A23 mortos | Fechada |
| 6. Retorno `exps://` | `tests/routes/native-intent.test.ts:3`. F09 morto | Fechada |
| 7. Conexão sem releitura ficava sem mensagem | `polar-card.test.tsx:314`. F05 e F06 mortos | Fechada |

Também novo e coberto: após a confirmação do servidor, "Não conectado" aparece mesmo se a releitura falhar (`polar-card.test.tsx:305`, F07 morto).

## Sensor de discriminação (rodada 2)

| # | Arquivo:linha em `src/` | Mutação | Resultado |
| - | ----------------------- | ------- | --------- |
| A09 | `features/profile/polar.ts:69` | Gravação ignora a troca de sessão | Morto |
| A10 | `features/profile/polar.ts:134` | Sem a trava de conexão | Sobreviveu (quase equivalente) |
| A15, A16 | `features/profile/components/polar-card.tsx:117`, `:110` | Botões sem trava mútua | Mortos |
| A21 | `features/profile/use-polar-auto-sync.ts:6` | Hook não chama a sincronização | Morto |
| A22 | `services/endpoints/polar.ts:8` | Resposta perde `last_successful_sync` | Morto |
| A23 | `features/profile/polar.ts:136` | Sem estado em andamento | Morto |
| N12 | `features/profile/polar.ts:71` | Sessão nova herda o estado | Sobreviveu (agora equivalente: a primeira gravação define os três campos) |
| F01 | `features/profile/polar.ts:83` | Sincronização mantém a mensagem antiga | Morto |
| F02 | `features/profile/polar.ts:80` | Sincroniza durante conexão ou desconexão | **Sobreviveu** |
| F03 | `features/profile/polar.ts:141` | Sem releitura do estado | Morto |
| F04 | `features/profile/polar.ts:141` | Releitura só com o cartão aberto | **Sobreviveu** |
| F05 | `features/profile/polar.ts:144` | Sucesso sempre confirmado | Morto |
| F06 | `features/profile/components/polar-card.tsx:32` | Sem o texto de não confirmado | Morto |
| F07 | `features/profile/polar.ts:169` | Desconexão não aplicada ao estado | Morto |
| F08 | `features/profile/polar.ts:168` | Desconexão aplicada à sessão nova | **Sobreviveu** |
| F09 | `app/+native-intent.tsx:2` | Sem `exps://` | Morto |
| F10 | `features/profile/polar.ts:141` | Releitura sem esperar | **Sobreviveu** |

## Pendências (não bloqueiam)

Testes que faltam. F04 e F08 foram reproduzidos e o comportamento atual está correto.

1. F08: outro aluno entra antes da resposta da desconexão e o estado dele não muda (caso de borda 3).
2. F04: o cartão é fechado enquanto o servidor conclui a conexão e reaparece como "Conectado".
3. F10 e F02: a mensagem de não confirmado não pisca antes da releitura, e a sincronização automática espera a conexão terminar.

UX (reproduzida): depois de desconectar, enquanto a releitura não responde, "Conectar Polar" aparece ativo e o toque não faz nada. Mantê-lo desabilitado ou em carregamento até o fim resolve.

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
| POL-16 | Sincroniza ao abrir ou voltar, no máximo uma vez por hora | `auto:55-56` chamada e tentativa registrada, `auto:71` seis situações sem chamada, `auto:77` o hook na abertura, `ep:85` o campo preservado, `tests/routes/root-layout.test.tsx:147` | PASS |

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

`Linking.createURL('polar')` real devolve exatamente esses três formatos. A tabela é da rodada 1: em `e9926b1` o `exps://` também é interceptado. Os testes de rota retiram o `+native-intent` do roteador (`tests/setup-router.js`), portanto a ligação com o roteador não tem teste permanente.

---

## Sensor de discriminação (rodada 1, histórico)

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

## Precisão do spec

- O teste independente de "Servidor conclui a autorização" pede que o segundo retorno seja recusado. A recusa acontece na conclusão e depois dela, não em um retorno repetido antes de concluir.
- A linha de "Assumptions" marcada com "n" continua sem aceite do usuário.

## Revisão de código

- Conforme: sem `useMutation` no fluxo, código e `state` só em variáveis locais, erros como `AppApiError`, tema por tokens, regra de uma hora compartilhada com o Garmin, nenhum endereço de produção no repositório.
- `resetPolarSync` só é usado em teste e não limpa as travas.

## Ideias de UX (não bloqueiam)

- No Android o login do Polar fica no navegador do aparelho. Em aparelho compartilhado, avisar para conferir qual conta Polar está aberta antes de autorizar.
- Depois de "Não foi possível confirmar a conexão.", oferecer "Tentar de novo" em vez de só "Conectar Polar".
- Após conectar, oferecer "Sincronizar agora" junto do aviso de que só chegam treinos novos.

## Não verificado

Nenhum teste em aparelho e nenhuma conexão com a Polar real. No Android, testar: trocar de app durante o login (a janela do sistema do Expo trata a volta ao EvoFit como cancelamento), fechar a aba, e o retorno com o app encerrado. No iOS, o aviso da janela de autenticação. Também falta o critério de sucesso (ver um treino novo no EvoFit).

## Rastreabilidade

| Requisito | Situação |
| --------- | -------- |
| POL-01 a POL-09, POL-14 a POL-16 | Verificado |
| POL-10 a POL-13, POL-17 | Ver o relatório do repositório privado |

---

## Validation: tela "Relógio Polar" (POL-18 a POL-20) - PASS

**Data**: 2026-12-07. **Diff**: `70328b4`. **Verifier**: sub-agente independente.
**Gate**: `npm run typecheck && npm run lint && npm test` verde. 159 suítes, 2693 testes, nenhum pulado (antes: 2678).

| AC | Evidência (arquivo:linha) | Situação |
| -- | ------------------------- | -------- |
| POL-18 | `tests/profile/polar-card.test.tsx:17-34` convite, estado, andamento, falha e última sincronização. Seta em `src/components/ui/watch-entry.tsx:24` e entrada em "Meus relógios" em `src/features/profile/components/profile-screen.tsx:122` (só por leitura do código) | PASS |
| POL-19 | `polar-card.test.tsx:36-42` abre `/relogio-polar`, `tests/routes/root-layout.test.tsx:169-185` exige sessão e mostra a barra. Voltar em `polar-screen.tsx:124` (só por leitura do código) | PASS |
| POL-20 | `tests/profile/polar-screen.test.tsx:96-104` botões, `:562-573` última sincronização relida após sincronizar | PASS |

**Regressão**: os testes de POL-01 a POL-09, POL-14 e POL-15 passaram para `polar-screen.test.tsx` e mudam só os nomes dos botões e o componente aberto. O cartão do Garmin tem a mesma marcação, agora em `watch-entry.tsx`.

**Sensor** (8 mutantes em worktree descartável, já removido): 4 mortos (rota da entrada, falha na linha, releitura após sincronizar, texto da última sincronização). 4 sobreviveram, sem contrariar o código atual:

1. Retirar `PolarCard` do Perfil (`profile-screen.test.tsx` substitui o cartão por nulo).
2. Voltar do link direto para `/` em vez de `/perfil`.
3. "Tentar de novo" da tela sem ação.
4. Entrada sem a seta.

**Diferenças para a tela do Garmin (não bloqueiam)**:

1. As mensagens de conexão ("Conexão cancelada." e as falhas) ficam ao sair e voltar à tela, e o iOS as anuncia de novo (`polar.ts:60`). No Garmin o erro de conexão some ao sair.
2. Sem internet, a falha de sincronização continua na tela e na entrada, junto de "Precisa de internet." (`polar-screen.tsx:34`). O Garmin a omite (`sync-notice.ts:10`).
3. Conectar com sucesso não tem anúncio para o VoiceOver: só o título muda (`polar-screen.tsx:43`).
4. As mensagens da tela não têm `accessibilityRole="alert"` (`polar-screen.tsx:59`), e o erro de desconexão aparece acima de "Sincronizar agora", não junto de "Desconectar relógio".
5. PROF-16 de `profile-devices` ainda cita o botão "Sincronizar Polar".

**Não verificado**: nenhum teste em aparelho desta tela.
