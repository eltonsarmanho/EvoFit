# watch-home Validation

**Result**: PASS

**Data**: 2026-12-16 (rodada 2 de no máximo 3)
**Spec**: `.specs/features/watch-home/spec.md` (WATCH-01..13 e 4 casos de borda)
**Faixa do diff**: `26a2cdc~1..e70f213` (26a2cdc, 51fd113, 2b1a31d e a documentação e70f213). Rodada 2: `0cc5eca` (testes e uma frase do `CLAUDE.md`)
**Verifier**: sub-agente independente (autor != verificador)

Veredito em uma linha: os 13 ACs têm evidência, as lacunas de teste da rodada 1 fecharam e os três mutantes sobreviventes agora morrem.

**Gate**: `npm run typecheck && npm run lint && npm test` verde. 193 suítes. 3324 testes em `0cc5eca` (rodada 1: 3318 em `49f31ff` e 3322 em `fc8025b`, com um ajuste de `password-reset` fora do escopo). Os dois testes removidos (entradas de relógio no Perfil) foram substituídos pelos de WATCH-12.

---

## Tarefas

T1 a T4 marcadas como concluídas em `tasks.md`.

## Critérios de aceite

| Requisito | Resultado esperado | Evidência | Situação |
| --------- | ------------------ | --------- | -------- |
| WATCH-01 | Só o cartão do relógio conectado, Garmin expirado conta | `tests/watches/watches-card.test.tsx:57-61` e `:69-71` - `expect(polarCard()).toBeNull()`. `:79` - nome "Relógio Garmin. Conexão expirada. Entre de novo.". `tests/watches/domain.test.ts:16-17` | ok |
| WATCH-02 | Cartão tracejado "Conecte seu relógio" com a linha, abre `/relogios`, sem cartões | `tests/watches/watches-card.test.tsx:122-127` - nome completo do botão, `toBeNull()` nos cartões, `toHaveBeenCalledWith('/relogios')`. `tests/routes/relogios-route.test.tsx:78` | ok. "Tracejado" em `tests/watches/watches-card.test.tsx:48` |
| WATCH-03 | Cartão neutro "Relógios", "Toque para ver a conexão.", abre `/relogios`, sem convite | `tests/watches/watches-card.test.tsx:141-146`, `tests/watches/domain.test.ts:33` | ok |
| WATCH-04 | Link "Trocar de relógio" com ao menos `minTouch`, abre `/relogios` | `tests/watches/watches-card.test.tsx:97` - `minHeight >= 44`. `:99` - `toHaveBeenCalledWith('/relogios')` | ok |
| WATCH-05 | Dois cartões, linha de aviso, sem link | `tests/watches/watches-card.test.tsx:109-112` - `getByText(TWO)`, `expect(switchLink()).toBeNull()` | ok |
| WATCH-06 | Rota com barra "Relógios", texto, duas entradas que abrem as telas, aviso com relógio conectado, volta ao Início sem pilha | `tests/routes/root-layout.test.tsx:228` - `toEqual(['Relógios'])`. `tests/routes/relogios-route.test.tsx:50-53`, `:60`, `:68` - `toHavePathname('/relogio-polar')`. A abertura do Garmin está em `tests/garmin/entry-points.test.tsx:58`. Voltar ao Início: `tests/routes/root-layout.test.tsx:230-231` - `toHavePathname('/')` | ok |
| WATCH-07 | Aviso acima de "Conectar Polar" e acima do formulário do Garmin | `tests/profile/polar-screen.test.tsx:661`, `tests/garmin/garmin-screen.test.tsx:307` - presença por estado do outro relógio | ok, a posição "acima" não é conferida |
| WATCH-08 | Desconecta o outro só depois da confirmação, apaga o progresso, recarrega, "Relógio conectado." | `tests/watches/switch-polar.test.tsx:98-99` - `toEqual(['polar connected', 'garmin dropped'])`. `tests/watches/drop-garmin.test.ts:55-59` - `garminSyncStatus()` volta a `idle`. `tests/garmin/garmin-screen.test.tsx:313-315`, `tests/profile/polar-screen.test.tsx:678-679` | ok |
| WATCH-09 | Mantém o novo, mensagem exata, sem repetir | `tests/garmin/garmin-screen.test.tsx:323-324`, `tests/profile/polar-screen.test.tsx:689-690`, `tests/watches/drop-garmin.test.ts:72-73` e `:80-81` - `toHaveBeenCalledTimes(1)`, `tests/watches/switch-polar.test.tsx:115-117`, `:168-169`, `:176-177` | ok |
| WATCH-10 | Falha ou cancelamento não desconecta o outro | `tests/watches/switch-polar.test.tsx:127`, `:137`, `:146`. `tests/garmin/garmin-screen.test.tsx:336` | ok |
| WATCH-11 | Depois de desconectar o único relógio, o Início volta ao convite | `tests/watches/watches-card.test.tsx:46-48` - cartão e link somem e o convite aparece depois da mudança de estado. A mudança ao desconectar está nos casos GARM-08 e POL-15 | ok |
| WATCH-12 | Perfil sem título nem entradas, puxar não relê os relógios, "Sair" continua | `tests/profile/profile-screen.test.tsx:103-104` e `:114-115` - `expect(refetch).not.toHaveBeenCalled()`. `tests/routes/home-route.test.tsx:82-83` | ok |
| WATCH-13 | Telas do Garmin e do Polar voltam ao Início | `tests/garmin/garmin-screen.test.tsx:344` e `tests/profile/polar-screen.test.tsx:594` - `parent: '/'` | ok |

**13 de 13** com o resultado conferido.

## Casos de borda

- Garmin expirado e conexão do Polar desconecta o Garmin: coberto (`tests/watches/drop-garmin.test.ts:65-66`).
- Sem internet, cartões com o último estado lido: sem teste próprio. O estado fica só na memória, então ao abrir o app já sem internet aparece o cartão neutro "Relógios", compatível com WATCH-03. A spec não distingue os dois casos (lacuna de precisão).
- Um estado falha e o outro já foi lido como conectado: coberto (`tests/watches/watches-card.test.tsx:88-89`, `tests/watches/domain.test.ts:37-38`).
- Fonte em `largeText`: sem teste próprio. A leitura do código mostra textos sem `numberOfLines`, texto em `flex: 1` e alvos com `minHeight`. Não testado em aparelho.

## Sensor de discriminação

31 mutantes de comportamento em `git worktree` descartável em subpasta própria, com base 558 de 558 antes e depois (`tests/watches`, `tests/garmin`, `tests/profile`, `tests/ui` e três arquivos de rotas). Cada execução conferiu que só a mutação injetada estava na árvore. Uma primeira passada foi descartada por possível interferência de outro verificador na mesma pasta temporária. O worktree foi removido, sem `git stash` e sem alterar `src` ou `tests` na árvore real.

**Mortos (28)**: remover ou antecipar a desconexão nos dois sentidos, desconectar mesmo com falha na conexão, sumir com ou trocar a mensagem de falha, mostrar o aviso de falha sem falha, Polar com `is_authorized=false` tratado como conectado, Garmin expirado tratado como desconectado, convite com estado desconhecido, sem o aviso de dois relógios, sem o link "Trocar de relógio", link abaixo de 44 pt, aviso "Só um relógio" sempre visível, entrada do Garmin removida de `/relogios`, Perfil mostrando ou relendo os relógios, rota sem guarda de sessão, `parent` do Polar no Perfil, repetição da desconexão, progresso do Garmin mantido e estado não lido tratado como "sem relógio".

**Sobreviventes na rodada 1 (3), todos mortos na rodada 2** (repetidos em worktree próprio sobre `0cc5eca`, base 41 de 41 em `watches-card` e `root-layout`, um teste falhando em cada mutante, worktree removido):

| Mutante | Onde | O que mostra |
| ------- | ---- | ------------ |
| M25: `parent="/"` para `"/perfil"` na tela Relógios | `src/features/watches/components/watches-screen.tsx:21` | WATCH-06 "volta para o Início" sem asserção |
| M24: o cartão do Início continua mostrando o relógio depois de desconectado | `src/features/home/components/watches-card.tsx:26` | WATCH-11 sem teste de transição |
| M30: borda do convite contínua em vez de tracejada | `src/features/watches/components/watch-invite.tsx:34` | "tracejado" de WATCH-02 sem asserção (cosmético) |

## Revisão de código

- Cores só por token, textos em português sem ponto e vírgula separando frases, rótulos de acessibilidade no convite, nas entradas e no link, alvos com `minTouch`.
- `dropGarmin` (`src/features/garmin/sync.ts:117`) não recebe o usuário nem confere a geração da sessão, ao contrário de `dropPolar`. Não há caminho prático para atingir outro aluno, porque o fim da sessão limpa o cache antes da confirmação (`src/features/profile/polar.ts:165`) e cancela a leitura em andamento. Fica como endurecimento.
- Quando o `DELETE` do Garmin estoura o tempo mas funciona no servidor, a tela diz que não foi possível desconectar e os dois cartões ficam até a próxima leitura, porque `dropGarmin` não invalida o estado na falha (`src/features/garmin/sync.ts:123-127`). Baixa.
- Sair da tela do Garmin antes de `dropPolar` terminar perde a mensagem de WATCH-09. O Início ainda mostra os dois cartões com o aviso. Baixa.

## Riscos que ficam

- A regra de um relógio por vez é só do app. O site e o servidor aceitam os dois (AD-010), e atividades repetidas continuam somadas.
- Os três pontos baixos da revisão de código (sessão em `dropGarmin`, estado não relido após falha do `DELETE`, mensagem perdida ao sair da tela) ficam aceitos como risco.
- Nada foi conferido em aparelho (iOS e Android, leitor de tela, fonte grande, tema escuro).

## Ideias de melhoria de UX

- O estado vazio de Evolução Treino ainda oferece "Relógio Garmin" para qualquer aluno (`src/features/evolution/components/training-view.tsx:243-244`), o mesmo problema que esta feature tirou do Início. Levar a `/relogios` (precisa de decisão na spec).
- No aviso de dois relógios, anunciar o texto ao leitor de tela quando surgir depois de uma desconexão que falhou.
- Ao conectar com troca em andamento, mostrar "Desconectando o outro relógio..." até a mensagem final.
