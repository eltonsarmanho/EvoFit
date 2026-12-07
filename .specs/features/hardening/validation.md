# hardening Validation

**Data**: 2026-12-07
**Specs**: `hardening/spec.md` (HARD-02 a HARD-11, HARD-13, HARD-14), `evolution-clarity/spec.md` (ECL-16), `home-dashboard/spec.md` (HOME-20, HOME-21)
**Diff**: `cb49af0..995b58c`
**Verificador**: agente independente (quem verificou não escreveu o código)

**Result**: FAIL

O gate está verde e a maioria dos critérios tem evidência. A reprovação vem do HARD-07: no Android, pela leitura do React Native instalado, o componente criado para falar resultados não existe na árvore nativa, e o resultado do envio de um exercício não é anunciado em nenhuma plataforma.

Não julgados: HARD-01 (feito pelo responsável em aparelho) e HARD-12 (medição em aparelho).

---

## Tasks

| Task | Situação | Observação |
| ---- | -------- | ---------- |
| T1 | Feita | A ligação do guarda em `app.config.js` não tem teste (M03) |
| T2 | Feita | |
| T3 | Feita | |
| T4 | Parcial | Dois anúncios por descanso e confirmação de descartar estão certos. O resultado do envio não é falado (lacuna 2) |
| T5 | Parcial | Dois controles fora do tamanho da plataforma (lacuna 8) e formulários do Perfil sem foco (lacuna 9) |
| T6 | Feita, falta aparelho | |
| T7 | Feita, falta aparelho | Ação "Atualizar" no iOS em dúvida (lacuna 5) |
| T8 | Feita | |
| T9 | Feita, roteiro não executado | |

---

## Critérios

Caminhos de teste relativos a `tests/`.

| ID | Resultado esperado | Evidência e asserção | Situação |
| -- | ------------------ | -------------------- | -------- |
| HARD-02 | Build sem `https` falha dizendo o motivo | `build-guards.test.ts:22` `toThrow('EXPO_PUBLIC_API_URL')`, `:26` `toThrow('https://')`, `:30-32` aceita `https` e desenvolvimento. Ligação em `app.config.js:5` lida, sem teste | PASS, teste fraco |
| HARD-03 | Sem segredo no pacote nem endereço de produção no repositório | `build-guards.test.ts:43` só `EXPO_PUBLIC_API_URL` é lida, `:49` nenhum endereço em `src`. Busca nos arquivos versionados só achou endereços de exemplo e de teste. O endereço real não foi consultado | PASS |
| HARD-04 | "Algo deu errado." com "Tentar de novo", sem apagar rascunho nem fila | `routes/error-boundary.test.tsx:19` layout raiz exporta a tela, `:27-29` textos e erro oculto, `:34` volta a funcionar. `src/components/errors/error-screen.tsx:28` só chama `retry`. Cargas digitadas vão para o SQLite antes da memória (`training/draft-store.test.ts:98`) | PASS |
| HARD-05 | Nenhum log sensível fora do desenvolvimento | `build-guards.test.ts:55` todo `console` está sob `__DEV__` | PASS |
| HARD-06 | Em 200%, texto legível e ações alcançáveis nas abas, treino e relógio | `ui/large-font.test.tsx:35-37` calendário em lista, `:51` seletor empilhado, `:74` sem corte de texto. `routes/training-route.test.tsx:315-316` navegação dentro da rolagem. Relógio e telas de estado: rolagem só por leitura (M29 sobreviveu) | PASS no que o Jest alcança, layout só em aparelho |
| HARD-07 | Nome, papel, estado e o resultado de salvar, remover, sincronizar e enviar | `ui/status-message.test.tsx:21` anúncio no iOS, `:29` região viva no Android (a prop existe no teste, não no aparelho). `routes/training-route.test.tsx:304` páginas ocultas, `:474` "Treino concluído". `training/rest-timer.test.tsx` dois anúncios. Nenhuma asserção para o resultado do envio | **Falha** (lacunas 1 a 4) |
| HARD-08 | 4,5:1 em texto e 3:1 em ícones e barras, nos dois temas | `ui/contrast.test.ts:33` e `:37` nos dois temas. `training/set-check.test.tsx` contorno `borderStrong` e número | PASS |
| HARD-09 | Toda ação com pelo menos 44 pt | `ui/accessible-controls.test.tsx:20-21` só o `Button`. Os demais controles foram conferidos por leitura (M15, M16, M17 sobreviveram) | PASS para 44 pt por leitura, evidência fraca. Imprecisão do spec: o plano pede 48 dp no Android e o critério diz 44 pt |
| HARD-10 | Cada aba sem internet com cópia ou mensagem, sem carregar para sempre | `integration/offline-tabs.test.tsx:92-94` cinco abas sem cópia. Com cópia: `routes/diario-index.test.tsx:229`, `routes/evolucao.test.tsx:171` | PASS |
| HARD-11 | Pendentes enviados quando a conexão volta | `integration/training-journeys.test.tsx:147-188` envia em ordem após reconectar, sem toque, e a fila zera | PASS |
| HARD-13 | Roteiro cobre os cinco passos e falha se um falhar | `build-guards.test.ts:63` conta fora do arquivo, `:68-69` ordem dos passos. Sintaxe conferida. Não executado | Não verificável aqui, com ressalvas (lacuna 10) |
| HARD-14 | README com instalar, rodar, testar e gerar o build | `README.md:5`, `:16`, `:24`, `:41` | PASS |
| ECL-16 | Seletor nativo, compacto no iPhone e janela no Android, sem dia futuro | `ui/date-field.test.tsx:21-25` e `:34-39`. A conversão entre dia local e UTC é feita pela biblioteca (`DateTimePicker.android.tsx` do `@expo/ui`), sem erro de um dia | PASS |
| HOME-20 | "Professor responsável: <nome>", e nada sem nome | `routes/home.test.tsx:300`, `:314`, `:325` | PASS |
| HOME-21 | Puxar sincroniza Garmin e Polar sem esperar uma hora e sem segurar o indicador | `routes/home.test.tsx:356-358`, `garmin/auto-sync.test.tsx:113` e `:124`, `profile/polar-auto-sync.test.ts:77` e `:81` | PASS |

### Casos de borda

- Falha durante o registro preserva as cargas: coberto pelo SQLite (`training/draft-store.test.ts:98`), sem teste que force o erro de tela no treino
- Build sem o endereço falha com o nome da variável: coberto (`build-guards.test.ts:22`)
- Aparelho pequeno com fonte grande rola em vez de cortar: só em aparelho

---

## Lacunas, em ordem de impacto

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

## Sensor de discriminação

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

## Gate

- **Comando**: `npm run typecheck && npm run lint && npm test`
- **Saída**: 0. 168 suítes e 2826 testes aprovados, nenhum falho nem ignorado
- **Antes do diff** (`cb49af0`, cópia isolada): 159 suítes e 2706 testes. Diferença: +120 testes
- **Integridade**: nenhum teste removido. `includeHiddenElements` foi acrescentado porque as páginas fora de vista agora são ocultas
- **Observação**: nas primeiras execuções de uma cópia nova houve falhas que não se repetiram (também em `cb49af0`), sinal de testes sensíveis a carga que já existiam

A árvore real estava limpa antes do sensor e continuou limpa depois dele. Só este relatório e o registro de lições foram escritos.

---

## Qualidade do código

| Princípio | Situação |
| --------- | -------- |
| Mínimo e sem escopo extra | Sim. `app.json` ganhou `extra.router.asyncRoutes.web`, sem uso em um app sem alvo web |
| Segue os padrões do projeto | Sim |
| Valores testados conforme o spec | Parcial (HARD-07 e HARD-09) |
| Cobertura por camada | Parcial: telas sem asserção de anúncio |
| Diretrizes seguidas | `CLAUDE.md`, com a ressalva do foco (lacuna 9) |

---

## Só um aparelho confirma

1. TalkBack e VoiceOver: anúncios de login, salvar, remover, sincronizar, enviar, descanso e internet (lacunas 1 a 4)
2. Foco no próximo exercício e no título do formulário de medição
3. "Atualizar" no rotor do VoiceOver e no menu do TalkBack
4. Fonte em 200% no menor aparelho: abas, treino com aviso de internet, relógio, calendário em lista e círculos da semana
5. Seletor de data: janela no Android (textos e dias futuros bloqueados) e controle compacto no iPhone
6. Roteiro Maestro, duas vezes seguidas
7. Gráficos em escala de cinza e legenda tracejada

---

## Rastreabilidade sugerida

| Requisito | Situação |
| --------- | -------- |
| HARD-02, 03, 04, 05, 08, 10, 11, 14, ECL-16, HOME-20, HOME-21 | Verificado |
| HARD-06, 09, 13 | Implementado, falta aparelho ou teste |
| HARD-07 | Precisa de correção |
| HARD-01, 12 | Fora desta verificação |
