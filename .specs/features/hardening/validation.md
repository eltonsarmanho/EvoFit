# hardening Validation

**Data**: 2026-12-07
**Specs**: `hardening/spec.md` (HARD-02 a HARD-11, HARD-13, HARD-14), `evolution-clarity/spec.md` (ECL-16), `home-dashboard/spec.md` (HOME-20, HOME-21)
**Diff**: rodada 1 `cb49af0..995b58c`, rodada 2 `995b58c..42a8630`, rodada 3 `42a8630..5a9c05c` (commit `ef48b44` e a linha do calendário em lista em `5a9c05c`)
**Verificador**: agente independente (quem verificou não escreveu o código)

**Result**: FAIL

Rodada 3 de 3, a última. Não achei defeito de comportamento novo. Os achados da rodada 2 foram corrigidos, salvo dois restos pequenos: o texto do HARD-09 promete 24 pt para as colunas dos gráficos, que em 90 dias têm menos que isso, e a correção do pedido do código do Garmin e do erro do Perfil não tem teste que a segure. Pelo limite de três rodadas, a decisão vai para o responsável. Nada aqui bloqueia o uso.

Não julgados: HARD-01 (feito pelo responsável em aparelho) e HARD-12 (medição em aparelho). A mudança DIARY-40, do mesmo commit `5a9c05c`, está em `diary-history/validation.md`.

---

## Rodada 3: o que cada lacuna da rodada 2 virou

| # | Lacuna da rodada 2 | Situação | Evidência |
| - | ------------------ | -------- | --------- |
| 1 | HARD-09 no calendário | Calendário resolvido, gráficos não | Exceção de 24 pt no critério. Os dias têm 43,4 dp em 360 dp. As colunas, ver abaixo. A linha em fonte grande usa `minTouch` (`day-cell.tsx:67`, H05 morta) |
| 2 | Teste instável | Corrigido | `tests/ui/status-message.test.tsx` controla `requestAnimationFrame`. Nenhuma falha alheia em 33 execuções completas |
| 3 | Código do Garmin e erro do Perfil mudos no TalkBack | Corrigido no código, sem teste | `connect-form.tsx` e `personal-data.tsx` usam `StatusMessage` (H01 e H02 sobreviveram) |
| 4 | Anúncio de internet sem teste no layout | Corrigido | `tests/routes/tabs-layout.test.tsx`, N06 morta |
| 5 | Sobreviventes M14b, N11, N14, N18, N19, N20 | Corrigido | As seis agora são mortas |
| 6 | Perfil não repetia a mesma recusa | Corrigido | `edit-profile-form.tsx`, H03 e H04 mortas |
| 7 | Comentário contrário à ordem dos anúncios | Corrigido o comentário | O corte do anúncio pelo foco segue só verificável em aparelho |

## Rodada 3: o que resta

### 1. HARD-09: colunas do gráfico semanal abaixo de 24 pt em 90 dias

`components/charts/stacked-bars.tsx:67` e `:111` dividem a área em até 14 colunas com 2 de vão. Em um Android de 360 dp: 360 - 32 da tela - 26 do cartão - 44 do eixo = 258, o que dá de 16,6 a 18 dp por coluna. Mesmo em 430 pt ficam abaixo de 24. A própria `evolution-clarity/spec.md:46` estima cerca de 14 pt. Valor calculado pelos estilos, não medido.

O uso está atendido: as setas "Semana anterior" e "Próxima semana" (44 pt e 48 dp) fazem o mesmo, o que a WCAG 2.5.8 aceita como controle equivalente. O que não vale é o texto do critério.

Cenário: o responsável confia no critério e acredita que toda coluna tem 24 pt.

Correção de uma frase, sem código: as colunas dos gráficos podem ser mais estreitas porque as setas de semana fazem o mesmo (WCAG 2.5.8, controle equivalente). O mínimo de 24 pt fica só para o calendário.

### 2. Baixa: duas correções sem teste

- `features/garmin/components/connect-form.tsx:115`: voltar ao `Text` com região viva mantém a suíte verde (H01)
- `features/profile/components/personal-data.tsx:21`: trocar o `StatusMessage` por `Text` mantém a suíte verde (H02)

Cenário: uma mudança futura devolve o silêncio no TalkBack ou no VoiceOver sem aviso do gate.

## Rodada 3: sensor e gate

Cópia isolada de `5a9c05c`, suíte completa a cada falha.

| Falhas | Alvo | Resultado |
| ------ | ---- | --------- |
| M14b, N06, N11, N14, N18, N19, N20 | As sete sobreviventes da rodada 2 | Mortas |
| H03, H04, H05 | Recusa repetida no Perfil e alvo da linha do calendário | Mortas |
| H01, H02 | `StatusMessage` no Garmin e nos dados pessoais | **Sobreviveram** |

**Falhas injetadas**: 12. **Mortas**: 10. **Sobreviventes**: 2.

- **Comando**: `npm run typecheck && npm run lint && npm test`
- **Saída**: 0. 169 suítes e 2857 testes aprovados, nenhum falho nem ignorado
- **Integridade**: os testes reescritos no intervalo são os da regra antiga de "concluído", trocada pela DIARY-40
- A árvore real estava limpa antes do sensor. Só os dois relatórios e o registro de lições foram escritos

---

## Critérios (situação atual)

Caminhos de teste relativos a `tests/`.

| ID | Resultado esperado | Evidência e asserção | Situação |
| -- | ------------------ | -------------------- | -------- |
| HARD-02 | Build sem `https` falha dizendo o motivo | `build-guards.test.ts:26` `toThrow('https://')`, `:83` ao carregar a configuração | PASS |
| HARD-03 | Sem segredo no pacote nem endereço de produção | `build-guards.test.ts:41` e `:46` | PASS |
| HARD-04 | "Algo deu errado." com "Tentar de novo", sem apagar rascunho nem fila | `routes/error-boundary.test.tsx`, agora também o anúncio | PASS |
| HARD-05 | Nenhum log sensível fora do desenvolvimento | `build-guards.test.ts:54` | PASS |
| HARD-06 | Em 200%, texto legível e ações alcançáveis | `ui/large-font.test.tsx`, `routes/training-route.test.tsx` (telas de estado rolam, M29 morta) | PASS no que o Jest alcança, layout só em aparelho |
| HARD-07 | Nome, papel, estado e o resultado de salvar, remover, sincronizar e enviar | `training/exercise-card.test.tsx:408`, `ui/status-message.test.tsx:22` e `:34`, `routes/evolucao.test.tsx:401`, `training/training-detail.test.tsx:267` | PASS no que o código e o Jest alcançam. Falta TalkBack e VoiceOver |
| HARD-08 | 4,5:1 em texto e 3:1 em ícones e barras | `ui/contrast.test.ts:33` e `:37`, `ui/stacked-bars.test.tsx` separação dos segmentos | PASS |
| HARD-09 | 44 pt no iOS e 48 dp no Android | `ui/accessible-controls.test.tsx:20` e `:55`, `training/day-picker.test.tsx:126`, `diary/progression-list.test.tsx:247` | **Falha** no texto do critério para as colunas dos gráficos (rodada 3, item 1). Botões, linhas e calendário atendem |
| HARD-10 | Cada aba sem internet com cópia ou mensagem | `integration/offline-tabs.test.tsx` | PASS |
| HARD-11 | Pendentes enviados quando a conexão volta | `integration/training-journeys.test.tsx` | PASS |
| HARD-13 | Roteiro cobre os cinco passos e falha se um falhar | `build-guards.test.ts:66-70`. Não executado | Não verificável aqui |
| HARD-14 | README com instalar, rodar, testar e gerar o build | `README.md:5`, `:16`, `:24`, `:41` | PASS |
| ECL-16 | Seletor nativo de data, sem dia futuro | `ui/date-field.test.tsx:21-25` e `:34-39` | PASS |
| HOME-20 | "Professor responsável: <nome>", e nada sem nome | `routes/home.test.tsx:300`, `:314`, `:325` | PASS |
| HOME-21 | Puxar sincroniza os relógios sem esperar uma hora e sem segurar o indicador | `routes/home.test.tsx:356-358`, `garmin/auto-sync.test.tsx:113` e `:124`, `profile/polar-auto-sync.test.ts:77` e `:81` | PASS |

## Só um aparelho confirma

1. TalkBack e VoiceOver: login, salvar, remover, sincronizar, enviar, descanso, internet e o pedido do código do Garmin
2. A ordem entre o anúncio do envio e o foco no próximo exercício
3. "Atualizar" no rotor do VoiceOver e no menu do TalkBack, e o foco nos títulos dos formulários
4. Fonte em 200% no menor aparelho, calendário em lista e círculos da semana
5. Largura dos dias do calendário, campo de texto e controle de data
6. Seletor de data nas duas plataformas
7. Roteiro Maestro, duas vezes seguidas
8. Gráficos em escala de cinza e legenda tracejada

## Rastreabilidade sugerida

| Requisito | Situação |
| --------- | -------- |
| HARD-02, 03, 04, 05, 08, 10, 11, 14, ECL-16, HOME-20, HOME-21 | Verificado |
| HARD-06, 07, 13 | Implementado, falta aparelho |
| HARD-09 | Precisa ajustar uma frase do critério |
| HARD-01, 12 | Fora desta verificação |

---

# Histórico: rodada 2 (`995b58c..42a8630`)

Reprovada pelo HARD-09 no calendário, por 7 falhas sobreviventes e por um teste instável. As linhas citadas são as daquele commit.

## Rodada 2: o que cada achado da rodada 1 virou

| # | Achado da rodada 1 | Situação | Evidência |
| - | ------------------ | -------- | --------- |
| 1 | Android: mensagens de estado achatadas | Corrigido, falta aparelho | `status-message.tsx:49` com `collapsable={false}`, asserção em `tests/ui/status-message.test.tsx:34` |
| 2 | Resultado do envio sem anúncio | Corrigido, falta aparelho | `exercise-card.tsx:67-74`, `tests/training/exercise-card.test.tsx:408`. Sonda com o armazenamento real: "Salvo no servidor" com internet, "Pendente de envio" sem ela e "Salvo no servidor" na reconexão. No último exercício o cartão sai e vale "Treino concluído" (leitura do código) |
| 3 | Android: região montada junto com o texto | Corrigido nos locais listados, falta aparelho | `status-message.tsx:19-28` entrega o texto um quadro depois, `offline-banner.tsx:15` mantém a região sempre montada. Um local que não listei segue aberto (lacuna 3) |
| 4 | iOS: aviso de internet vindo de todas as abas | Corrigido | `use-offline-announcement.ts:10`. Sonda com as cinco abas abertas: 5 avisos na árvore, 1 anúncio ("Sem conexão."). A chamada no layout não tem teste (lacuna 4) |
| 5 | "Atualizar" em um `Text` | Corrigido, falta aparelho | `screen-title.tsx` usa um `View accessible` |
| 6 | Guarda do build sem teste | Corrigido | `tests/build-guards.test.ts:83`, M03 morta |
| 7 | Testes que não discriminam | Corrigido | As 16 sobreviventes agora são mortas. Há 7 novas (abaixo) |
| 8 | Setas de semana e cartão do treino | Corrigido no código, sem teste | `training-view.tsx:562-563`, `cycle-list.tsx:83` (N18 e N19 sobreviveram) |
| 9 | Formulários do Perfil sem foco | Corrigido | `form-title.tsx`, `tests/profile/profile-screen.test.tsx`. "Trocar senha" sem asserção (N11) |
| 10 | Roteiro Maestro frágil | Corrigido, não executado | Rola até hoje e até o selo, e confere o carregamento da Evolução. Resta: `main-flow.yaml:51` só enxerga o que está na tela, então um bloco com erro abaixo da dobra passa |
| 11 | Descanso reiniciado sem anúncio | Corrigido | `rest-timer.tsx:21-26`, N16 morta |
| 11 | Erro do próximo campo falado ao digitar | Corrigido | `measurement-form.tsx:37-51`, M22 morta |
| 11 | Círculos da semana sobrepostos | Corrigido, falta aparelho | `week-card.tsx:73-74` |
| 11 | Seletor compacto do iOS sem nome próprio | Mantido, aceito | Ver abaixo |
| 11 | Início sem cartão da Polar | Mantido, aceito | Ver abaixo |
| Doc | Contagens de cobertura e abertura do plano | Corrigido | |

## Rodada 2: lacunas que restam, em ordem de impacto

### 1. Média: HARD-09 não vale no calendário

`day-cell.tsx:65` divide a largura em sete. Com 16 dp de margem (`app/(tabs)/diario/index.tsx:107`) e 4 dp entre as colunas (`month-grid.tsx:59`), um Android de 360 dp dá (360 - 32 - 24) / 7 = 43,4 dp de largura. A altura (64) está certa. Valor calculado pelos estilos, não medido. A rodada 1 não percebeu isto.

Cenário: o aluno toca no dia 14 e abre o 13 ou o 15.

Saídas, à escolha do responsável: escrever a exceção no critério (grade de sete colunas e colunas de gráfico, que têm as setas como controle equivalente) ou apertar a grade (12 dp de margem e nenhum vão dão 48 dp). Medir também em aparelho o campo de texto (`text-field.tsx:41`, estimado em 43 a 46) e o controle compacto de data do iOS.

### 2. Média: teste que falha ao acaso

`tests/ui/status-message.test.tsx:47` exige que o texto ainda não exista logo depois de `await render`, mas o quadro real (cerca de 16 ms) pode já ter passado. O arquivo falhou 3 vezes durante o sensor, sob falhas injetadas em arquivos que ele nem importa (na repetição que registrou o nome, foi este teste), e passou em 12 execuções isoladas.

Cenário: o gate fica vermelho sem mudança no código. Correção: controlar `requestAnimationFrame` no teste.

### 3. Média: no Android o pedido do código do Garmin pode ficar mudo

`features/garmin/components/connect-form.tsx:116-120` monta um `Text` com `accessibilityLiveRegion` junto com o texto, o caso que `useAfterRegion` existe para resolver. `useAnnounce` na linha 33 só fala no iOS. `personal-data.tsx:20` tem o mesmo padrão no erro de carregamento. Não listei estes dois na rodada 1.

Cenário: com TalkBack, o aluno toca em "Conectar", o servidor pede o código e nada é falado. Correção: usar `StatusMessage`. Confirmar em aparelho.

### 4. Média: o anúncio de internet pode ser desligado sem teste vermelho

`app/(tabs)/_layout.tsx:13` sem `useOfflineAnnouncement()` mantém a suíte verde (N06). O teste cobre só o gancho.

Cenário: uma mudança no layout remove a chamada e o iPhone deixa de avisar que caiu a internet.

### 5. Baixa: outras falhas que sobreviveram

- `evolution-screen.tsx:142`: "Atualizar" da Evolução sem efeito (M14b)
- `password-form.tsx:91`: "Trocar senha" sem foco (N11)
- `exercise-card.tsx:128`: "Tentar de novo" sem anunciar o resultado (N14)
- `training-view.tsx:562` e `cycle-list.tsx:83`: alvos de toque (N18, N19)
- `measurement-form.tsx:44`: a mesma recusa, depois de uma correção, deixa de ser falada (N20)

### 6. Baixa: Perfil não repete a mesma recusa

`edit-profile-form.tsx:49` fala o primeiro erro quando o texto dele muda, e os erros não são limpos ao digitar.

Cenário: no iPhone, altura "10", salvar, altura "11", salvar: o segundo erro, igual ao primeiro, não é anunciado. A dica do campo ainda traz o erro.

### 7. Risco a confirmar em aparelho: anúncio antes da troca de foco

A sonda mostrou a ordem "anúncio, depois foco no próximo exercício" (`exercise-card.tsx:43` e `:67-74`), o contrário do que diz o comentário da linha 67 ("queued behind the move"). `queue` só existe no iOS e não protege contra a leitura que o novo foco provoca.

Cenário: sem internet, "Pendente de envio" é cortado pelo nome do próximo exercício. Com internet o "Salvo no servidor" chega depois, quando a rede responde.

## Rodada 2: itens mantidos de propósito

- **Seletor compacto do iOS sem nome próprio: aceitável como resíduo.** O rótulo "Data da medição" vem logo antes na ordem de leitura (`date-field.tsx:44`), há um só seletor na tela e o controle nativo fala a data. Falta confirmar no VoiceOver
- **Início sem cartão da Polar: aceitável.** O HOME-21 pede sincronizar sem segurar o indicador, não pede cartão. Andamento e falha ficam no Perfil e na tela da Polar, e o comentário de `home-screen.tsx` agora diz isso. Fica como ideia de melhoria

## Rodada 2: sensor de discriminação

Cópia isolada de `42a8630`, suíte completa a cada falha. Referência: 2841 aprovados, duas vezes.

| Falhas | Alvo | Resultado |
| ------ | ---- | --------- |
| M03, M13 a M22, M24, M26, M29 a M31 | As 16 sobreviventes da rodada 1, adaptadas ao código novo | 16 mortas |
| N01 a N03 | `collapsable`, atraso de um quadro e anúncio em `status-message.tsx` | Mortas |
| N04, N05 | Região do aviso de internet em `offline-banner.tsx` | Mortas |
| N08 a N10 | Ações e papel em `screen-title.tsx`, foco em `form-title.tsx` | Mortas |
| N12, N13, N15 | Quando e como o resultado do envio é falado | Mortas |
| N16, N17 | Reinício e fim do descanso | Mortas |
| M14b, N06, N11, N14, N18, N19, N20 | Ver lacunas 4 e 5 | **Sobreviveram** |

**Falhas injetadas**: 36. **Mortas**: 29. **Sobreviventes**: 7. N06 pareceu morta duas vezes só pelo teste instável da lacuna 2, e sobreviveu quando repetida.

## Rodada 2: gate

- **Comando**: `npm run typecheck && npm run lint && npm test`
- **Saída**: 0. 169 suítes e 2841 testes aprovados, nenhum falho nem ignorado (rodada 1: 168 e 2826)
- **Integridade**: nenhum teste removido. Dois foram adaptados ao desenho novo (`offline-banner.test.tsx` espera a região vazia, `finishes.test.tsx` usa `ScreenTitle`)
- A árvore real estava limpa antes do sensor. Só este relatório e o registro de lições foram escritos

---

# Histórico: rodada 1 (`cb49af0..995b58c`)

Texto original da rodada 1, com a reprovação pelo HARD-07: pela leitura do React Native instalado, o componente que falava resultados não existia na árvore nativa do Android, e o resultado do envio não era anunciado. As linhas citadas abaixo são as daquele commit. O que cada achado virou está nas tabelas das rodadas 2 e 3.

## Lacunas da rodada 1

### 1. Bloqueante: no Android as mensagens de estado não são faladas

`src/components/ui/status-message.tsx:33` põe `accessibilityLiveRegion` em um `View` que não tem mais nada. No React Native 0.88.1, `ReactCommon/react/renderer/components/view/ViewShadowNode.cpp` decide quais `View` viram visão nativa, e `accessibilityLiveRegion` não está na lista. `View.js` também não acrescenta `collapsable={false}`. O `View` é achatado e a região viva deixa de existir. `useAnnounce` só fala no iOS.

Cenário: aluno com TalkBack erra a senha no login e não ouve nada. O mesmo vale para falha ao salvar, remoção e sincronização.

É também uma regressão: no Garmin, na Polar, no Perfil e nas senhas, a região viva ficava no próprio `Text`, que não é achatado.

Correção: `collapsable={false}` no `View`, com asserção no teste. Confirmar com TalkBack.

### 2. Alta: o resultado do envio não é anunciado

`src/features/training/components/exercise-card.tsx:88` mostra "Enviando…", "Pendente de envio" e "Salvo no servidor" por `StatusBadge` (`status-badge.tsx:24-35`), sem anúncio. Depois de concluir, o foco vai para o próximo exercício e a página anterior fica oculta ao leitor.

Cenário: com leitor de tela, o aluno conclui um exercício sem internet e nunca sabe se foi salvo. Os passos 5 e 11 do roteiro manual falham. HARD-07 cita "enviar".

### 3. Alta: no Android, região montada junto com o texto continua muda

O próprio componente avisa que o Android só anuncia mudanças em uma região já na tela. Mesmo com a lacuna 1 corrigida, isso é descumprido em:

- `src/features/evolution/components/evolution-screen.tsx:183` (medição registrada, alterada ou excluída)
- `src/features/profile/components/profile-screen.tsx:108` (dados salvos, senha trocada)
- `src/features/training/components/training-detail.tsx:99` ("Treino agendado.")
- `src/features/diary/components/day-detail.tsx:69` (remoção que leva o dia ao estado vazio)
- `src/features/training/components/exercise-card.tsx:116` e `video-links.tsx:75`
- `src/features/training/components/offline-banner.tsx:15-21` (o aviso só existe quando já está sem internet)

### 4. Alta: no iOS o aviso de internet vem de todas as abas abertas

`src/features/training/components/offline-banner.tsx:14` anuncia em cada instância montada, e as abas visitadas continuam montadas. Reproduzido em cópia isolada: no Diário, depois de visitar Perfil e Treinos, cair a conexão gerou 4 anúncios, e o último foi o do Perfil ("Sem conexão. Para salvar ou sincronizar, conecte-se à internet."). No VoiceOver o anúncio novo interrompe o anterior, então o aluno tende a ouvir o texto de uma tela que não está vendo.

Correção: anunciar só na tela com foco, ou um anunciador único.

### 5. Média: "Atualizar" pode não chegar ao VoiceOver (confirmar em aparelho)

`src/components/ui/refresh-action.ts:2` é aplicado a um `Text` (`home-screen.tsx:56`, `profile-screen.tsx:88`, `evolution-screen.tsx:144`). No iOS, `RCTParagraphComponentView` não é o elemento focado. O foco vai para um `RCTAccessibilityElement` que recebe só traços, rótulo e idioma, sem as ações personalizadas. `ui/finishes.test.tsx:33` só confere a prop. Se o aparelho confirmar, usar um `View accessible` como título. No Android não há o mesmo indício.

### 6. Média: o guarda do build pode ser desligado sem teste vermelho

`app.config.js:5` sem a chamada de `checkApiUrl` mantém os 2826 testes verdes (M03). Testar `app.config` com as variáveis de um build.

### 7. Média: testes que não discriminam

16 mutantes sobreviveram (tabela abaixo). Os mais relevantes: anúncios por tela (M18 a M22, M24), "Atualizar" nas telas (M13, M14), alvos de toque e token do Android (M15 a M17).

### 8. Baixa: alvos abaixo do tamanho da plataforma

- `src/features/evolution/components/training-view.tsx:561-562`: setas de semana fixas em 44x44, abaixo dos 48 dp do Android pedidos na T5
- `src/features/training/components/cycle-list.tsx:78`: cartão do treino sem `minHeight`, estimado em cerca de 40 a 44 dp quando não há frequência

### 9. Baixa: formulários do Perfil abrem sem mover o foco

`src/features/profile/components/profile-screen.tsx:93-105` troca o conteúdo por "Editar dados" ou "Trocar senha" sem título nem `useFocusOnOpen`. O `CLAUDE.md` afirma que o que abre no lugar recebe o foco. Cenário: no leitor de tela o foco se perde ao tocar em "Trocar senha".

### 10. Baixa: fragilidades do roteiro Maestro

- `.maestro/main-flow.yaml:20`: o dia de hoje pode estar abaixo da dobra no fim do mês, sem `scrollUntilVisible`
- `.maestro/main-flow.yaml:32-35`: depois de rolar até "Concluir exercício", o selo "Salvo no servidor" pode estar fora da vista em um cartão longo
- `.maestro/main-flow.yaml:44`: "Corpo" é o seletor, que aparece mesmo se a Evolução não carregar nada
- `build-guards.test.ts:67` não percebe a remoção da conferência da carga no Diário (M30)

### 11. Baixa: outros achados de experiência

- `src/features/training/components/rest-timer.tsx:20-23`: marcar outra série durante o descanso reinicia o tempo sem anúncio
- `src/components/ui/date-field.tsx:45`: o controle compacto do iOS não recebe o nome "Data da medição" (confirmar no VoiceOver)
- `src/features/home/components/week-card.tsx:39`: em 320 pt de largura e fonte grande, círculos de 40 excedem a coluna de cerca de 33 e se sobrepõem em cerca de 3 pt
- `src/features/home/components/home-screen.tsx:38-41`: a Início não tem cartão da Polar, então puxar não mostra andamento nem falha dela
- `src/features/evolution/components/measurement-form.tsx:45`: corrigir um campo faz o erro do próximo ser falado durante a digitação

### Documentação

As linhas de cobertura de `evolution-clarity/spec.md` (15) e `home-dashboard/spec.md` (19) não contam ECL-16, HOME-20 e HOME-21. O `accessibility-plan.md` ainda começa dizendo que nada foi alterado no app. T00 (aparelho) e T13 (orientação) seguem abertas, fora dos critérios julgados.

---

## Sensor da rodada 1

Cópia isolada em um `git worktree` temporário, suíte completa a cada falha. Referência na cópia: 2826 aprovados.

| # | Arquivo:linha | Falha injetada | Resultado |
| - | ------------- | -------------- | --------- |
| M01 | `config/check-api-url.js:7` | aceitar `http` | Morto |
| M02 | `config/check-api-url.js:3` | conferir só o perfil de produção | Morto |
| M03 | `app.config.js:5` | não chamar o guarda | Sobreviveu |
| M04 | `error-screen.tsx:28` | "Tentar de novo" sem efeito | Morto |
| M05 | `exercise-card.tsx:118` | descartar sem confirmar | Morto |
| M06 | `rest-timer.tsx:23` | anunciar a cada segundo | Morto |
| M07 | `training/[date].tsx:167` | não ocultar páginas fora de vista | Morto |
| M08 | `training/[date].tsx:175` | não mover o foco | Morto |
| M09 | `date-field.tsx:34` | permitir dia futuro | Morto |
| M10 | `home-screen.tsx:41` | não sincronizar a Polar | Morto |
| M11 | `use-garmin-auto-sync.ts:19` | sincronizar relógio desconectado | Morto |
| M12 | `home-screen.tsx:40` | indicador esperar o Garmin | Morto |
| M13 | `home-screen.tsx:56` | Início sem "Atualizar" | Sobreviveu |
| M14 | `profile-screen.tsx:88` | Perfil sem "Atualizar" | Sobreviveu |
| M15 | `day-picker.tsx:65` | sem alvo mínimo | Sobreviveu |
| M16 | `progression-list.tsx:74` | sem alvo mínimo | Sobreviveu |
| M17 | `theme/tokens.ts:63` | 44 também no Android | Sobreviveu |
| M18 | `offline-banner.tsx:14` | sem anúncio no iOS | Sobreviveu |
| M19 | `training-detail.tsx:88` | resultado da remoção sem anúncio | Sobreviveu |
| M20 | `evolution-screen.tsx:183` | resultado da medição sem anúncio | Sobreviveu |
| M21 | `measurement-form.tsx:50` | sem foco no primeiro erro | Sobreviveu |
| M22 | `measurement-form.tsx:45` | erro sem anúncio | Sobreviveu |
| M23 | `training/[date].tsx:54` | "Treino concluído" sem anúncio | Morto |
| M24 | `error-screen.tsx:16` | tela de erro sem anúncio | Sobreviveu |
| M25 | `day-cell.tsx:29` | nome sem "hoje" | Morto |
| M26 | `stacked-bars.tsx:153` | segmentos sem separação | Sobreviveu |
| M27 | `profile/polar.ts:200` | sincronizar Polar sem autorização | Morto |
| M28 | `status-message.tsx:9` | anunciar também no Android | Morto |
| M29 | `training/[date].tsx:100` | tela de estado sem rolagem | Sobreviveu |
| M30 | `.maestro/main-flow.yaml:39` | roteiro sem conferir a carga no Diário | Sobreviveu |
| M31 | `edit-profile-form.tsx:63` | sem foco no primeiro erro | Sobreviveu |

**Profundidade**: ampliada (31 falhas). **Mortas**: 15. **Sobreviventes**: 16.

---

## Gate da rodada 1

- **Comando**: `npm run typecheck && npm run lint && npm test`
- **Saída**: 0. 168 suítes e 2826 testes aprovados, nenhum falho nem ignorado
- **Antes do diff** (`cb49af0`, cópia isolada): 159 suítes e 2706 testes. Diferença: +120 testes
- **Integridade**: nenhum teste removido. `includeHiddenElements` foi acrescentado porque as páginas fora de vista agora são ocultas
- **Observação**: nas primeiras execuções de uma cópia nova houve falhas que não se repetiram (também em `cb49af0`), sinal de testes sensíveis a carga que já existiam

A árvore real estava limpa antes do sensor e continuou limpa depois dele. Só este relatório e o registro de lições foram escritos.
