# garmin-connection Validation

## Validation: garmin-connection - PASS

**Verdict**: PASS (segunda rodada, com ressalvas menores)
**Data**: 2026-12-07
**Spec**: `.specs/features/garmin-connection/spec.md` (GARM-01..17 e 10 casos de borda)
**Faixa do diff**: `b4ac2bf..f386d9b`. Rodada 2: `76e1576..f386d9b` (`9f71d4c`, `fe7f5d1`, `0e9561c`, `4a1ec2b`)
**Verifier**: sub-agente independente (autor != verificador). Sensor e sonda em `git worktree` descartável, já removido, sem `git stash`. O `git status --porcelain` do repositório real ficou igual antes e depois. Nenhuma chamada ao servidor real ou à Garmin.

Veredito em uma linha: os 17 ACs e os 10 casos de borda têm evidência, as lacunas maiores e médias da rodada 1 fecharam e restam três testes ausentes em melhorias de acessibilidade e uma janela estreita ao desconectar.

**ACs**: 17 de 17 com evidência e resultado igual ao do spec.
**Sensor**: 27 mutantes, 23 mortos, 4 sobreviventes (N06, N14, N15, N16), nenhum num critério de aceite.
**Gate**: `npm run typecheck && npm run lint && npm test` verde. 149 suítes, 2528 testes, nenhum pulado (rodada 1: 2514, antes da feature: 2438).
**Instabilidade**: `npx jest tests/garmin tests/routes/root-layout` 20 vezes seguidas, 106 de 106 em todas.

---

## Tasks

T1 a T8 marcadas `Done`. As correções entraram em quatro commits, sem tasks próprias em `tasks.md`.

---

## Critérios de aceite (evidência ou zero)

Caminhos: `ep` = `tests/garmin/endpoints.test.ts`, `dom` = `tests/garmin/domain.test.ts`, `sync` = `tests/garmin/sync.test.ts`, `auto` = `tests/garmin/auto-sync.test.tsx`, `form` = `tests/garmin/connect-form.test.tsx`, `tela` = `tests/garmin/garmin-screen.test.tsx`, `ent` = `tests/garmin/entry-points.test.tsx`, `graf` = `tests/garmin/chart-refresh.test.tsx`, `rota` = `tests/routes/root-layout.test.tsx`.

| AC | Resultado esperado pelo spec | Evidência (arquivo:linha e asserção) | Situação |
| -- | ---------------------------- | ------------------------------------ | -------- |
| GARM-01 | Três estados, com a idade quando conectado | `tela:76`, `tela:85-86` `'Última sincronização há 5 min'`, `dom:24` | PASS |
| GARM-02 | Campos, senha oculta sem correção e o texto | `form:35`, `form:37-38` | PASS |
| GARM-03 | Um único POST, `loading`, 60 s | `form:57` `busy`, `form:97` dois envios no mesmo instante com 1 chamada, `ep:48` | PASS |
| GARM-04 | Campo do código e reenvio | `form:82` `mfaCode: '222222'`, `ep:56` | PASS |
| GARM-05 | "Relógio conectado." e sincronização | `tela:101-103` | PASS (ver ressalva 1) |
| GARM-06 | Três mensagens, formulário mantido | `dom:74`, `form:106-108` | PASS |
| GARM-07 | Nada guardado, senha e código apagados | `tela:199-200` sem e-mail, senha ou código em cache, SQLite e console, `form:63`, `form:84` | PASS (ver ressalva 4) |
| GARM-08 | Confirmação e só depois o DELETE | `tela:151-161` | PASS |
| GARM-09 | Botões desabilitados e o texto | `form:126-129`, `tela:239-241` | PASS |
| GARM-10 | Sem formulário sem `https` | `tela:253-254`, `dom:78-80` | PASS |
| GARM-11 | Um POST ao abrir ou voltar, 1 hora | `dom:32-51`, `auto:46`, `auto:87-92`, `rota:144` o layout monta o hook, `sync:130-131` tentativa registrada mesmo com falha | PASS |
| GARM-12 | Nunca duas, aviso no cartão e na tela | `sync:67`, `sync:152` e `sync:158` trava mantida depois de esquecer o resultado, `tela:114-115`, `ent:42` | PASS |
| GARM-13 | Sem intervalo e as três frases | `dom:64`, `tela:118` | PASS |
| GARM-14 | Mensagem no cartão e na tela, sem alerta | `sync:95`, `tela:133-134`, `ent:42` | PASS |
| GARM-15 | Descartar cópias e recarregar | `sync:81-82`, `graf:61` leitura antiga não volta nos três gráficos | PASS |
| GARM-16 | Resultado ignorado com outro aluno | `sync:169-170`, `sync:176` | PASS |
| GARM-17 | Sem tentativa e sem erro offline | `auto:73-74`, `ent:50`, `tela:242` | PASS |

### Casos de borda

- [x] Sem perfil de aluno: `tela:133`, `sync:108`
- [x] Estado não carrega: `tela:262-266`
- [x] Código pedido de novo: `form:77`
- [x] "Desconectar relógio" desabilitado durante a sincronização: `tela:115` (ver ressalva 1)
- [x] `success: false` ou 404 releem o estado: `sync:95`, `sync:108-109`, `sync:140-141`
- [x] 400 depois do código: `form:119`
- [x] Falha no envio relê o estado: `tela:224`
- [x] Explicação do código: `form:73`
- [x] Token do app vencido, um único reenvio: `tests/api/auth-interceptors-refresh.test.ts:65` e `:90` (regra geral do interceptor). O login único na Garmin depende do servidor
- [x] Sair durante a conexão: `form:141`

A lacuna de rota da rodada 1 fechou: `rota:151` (`/relogio` sem sessão vai para `/login`).

---

## Sensor de discriminação

Suítes por mutante: `tests/garmin`, `tests/routes`, `tests/auth`, `tests/evolution`, `tests/home` (874 testes).

| Mutante | Falha injetada | Resultado |
| ------- | -------------- | --------- |
| M04 | Não cancela as leituras de gráfico | Morto |
| M05 | Leitura semanal sem `signal` | Morto |
| M06 | Layout das abas sem `useGarminAutoSync()` | Morto |
| M07 | Início sem o cartão | Morto |
| M08 | Rota `relogio` fora da proteção | Morto |
| M11 | Tentativa registrada só quando há resposta | Morto |
| M12 | Código não apagado no sucesso | Morto |
| M14 | Sem a guarda de envio em andamento | Morto |
| M15 | Desconectar sem `resetGarminSync()` | Morto |
| N01 | Sem o conjunto `running` | Morto |
| N02 | Trava nunca liberada | Morto |
| N03 | `success: false` sem reler o estado | Morto |
| N04 | Falha mesmo com o relógio removido | Morto |
| N05 | Estado ilegível vira `idle` | Morto |
| N06 | `sync.ts`: sem checar troca de aluno depois de reler | **Sobreviveu** |
| N07 | 404 conectado sem a mensagem de perfil | Morto |
| N08 | Formulário não chama `onFailed` | Morto |
| N09 | Tela sem `onFailed` | Morto |
| N10 | "Desconectar" ativo durante a sincronização | Morto |
| N11 | Diálogo não cancelável | Morto |
| N12 | 400 com código sem citar o código | Morto |
| N13 | Sem a explicação do código | Morto |
| N14 | `hooks.ts`: a idade não renova ao voltar ao app | **Sobreviveu** |
| N15 | `garmin-card.tsx`: cartão volta à idade congelada | **Sobreviveu** |
| N16 | `hooks.ts`: sem o anúncio no iOS | **Sobreviveu** |
| N17 | Senha vai para o console | Morto |
| N18 | Tentativa gravada com hora zero | Morto |

**Resultado**: 23 de 27 mortos. N06 quase não muda o que se vê, porque o store é separado por aluno (só apareceria se o mesmo aluno saísse e entrasse de novo).

---

## Ressalvas (nenhuma bloqueia)

1. **Janela estreita ao desconectar** (`garmin-screen.tsx`, `confirmDisconnect`): se o diálogo já está aberto quando a sincronização automática começa (o app volta ao primeiro plano com o diálogo aberto), "Desconectar" ainda vale. Sonda: ao reconectar, não há segunda chamada (GARM-12 mantido), mas a sincronização do GARM-05 não começa. O aluno pode tocar em "Sincronizar agora".
2. **Idade e anúncio sem teste** (N14, N15, N16): testar `useForegroundTime` com a volta ao app e `useAnnounce` com `Platform.OS` igual a `ios`.
3. **`design.md` desatualizado**: a tabela de erros ainda diz que `success: false` vira falha sem reler o estado.
4. **Teste do GARM-07** (`tela:192-198`): do cache de mutações ele guarda só a quantidade. Afirmar que a quantidade é zero pegaria um futuro `useMutation` com a senha.
5. **Reuso**: `useForegroundTime` é parecido com o `useToday` da Início. Aceitável pelo tamanho.

---

## Não verificado (teste no aparelho)

- Conta Garmin real, com e sem verificação em duas etapas, e o tempo de conexão abaixo de 1 minuto.
- Atividades sem duplicação depois de repetir a sincronização (depende do servidor).
- iOS: `KeyboardAvoidingView` sem `keyboardVerticalOffset` numa tela com barra nativa. Conferir se "Conectar" fica acima do teclado.
- VoiceOver, TalkBack, fonte ampliada e o voltar do Android no diálogo.

## Rastreabilidade (o `spec.md` não foi alterado)

GARM-01..17: Verified.

## Histórico

Rodada 1 (`b4ac2bf..76e1576`, commit `f386d9b`): reprovada. GARM-12 violado ao desconectar durante a sincronização, texto da Evolução mandando conectar pelo site, montagem sem teste e 9 de 20 mutantes vivos. Todos esses pontos foram conferidos como corrigidos nesta rodada.
