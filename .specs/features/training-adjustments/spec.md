# Ajustes de Treino (training-adjustments) — Specification

## Problem Statement

Dois pontos apareceram ao usar `training-execution` no aparelho. Primeiro, o aluno agenda um treino para uma data e não consegue desfazer: se escolher a data errada, fica preso a ela. Segundo, "Ver vídeo" abre o aplicativo do YouTube, o aluno sai do exercício e perde o foco do treino. Esta feature entrega "Remover agendamento" no detalhe do treino, só enquanto o treino do dia não foi concluído, e passa a mostrar o vídeo dentro do cartão do exercício.

O backend precisa mudar em dois pontos pequenos, no repositório privado: hoje `DELETE /diary/calendar/schedule/{date}` apaga o agendamento e, em cascata, todas as cargas registradas do dia, sem nenhuma verificação. A regra "treino concluído não pode ser desagendado" precisa valer no servidor, e o app precisa saber quais datas estão agendadas e quais já têm cargas.

## Contrato do backend usado (verificado no repositório privado)

| Chamada | Antes | Depois desta feature |
| ------- | ----- | -------------------- |
| `DELETE /diary/calendar/schedule/{YYYY-MM-DD}` | Apaga o agendamento do aluno na data e, em cascata, as execuções. 404 se não há agendamento. | Igual, mas devolve **409** e não apaga nada quando há execuções registradas na data. |
| `GET /diary/calendar/cycle-trainings` | Cada treino traz `scheduled_count`. | Cada treino traz também `scheduled_dates: [{date, has_executions}]`, em ordem crescente de data, para os mesmos agendamentos contados em `scheduled_count`. Campo aditivo: clientes antigos não quebram. |

O app autentica por token e nunca envia `google_id`. As duas mudanças do backend só valem depois do deploy, que exige autorização separada do responsável; até lá o app não mostra a remoção (UNSCH-14).

Os vídeos vêm em `urls` de cada exercício (`GET /diary/exercises/{date}`) e são, na prática, links do YouTube; a web extrai o ID do vídeo e usa o embed.

## Goals

- [ ] O aluno remove o agendamento de um treino ainda não concluído, com confirmação, e a lista reflete a mudança.
- [ ] Um treino com qualquer carga registrada nunca é desagendado, nem pelo app nem pela rota do servidor.
- [ ] O aluno assiste ao vídeo do exercício dentro do cartão, sem sair da tela e sem perder as cargas digitadas.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Trocar a data de um agendamento em um só passo | O aluno remove e agenda de novo; mover cargas entre datas é outra regra do backend. |
| Apagar execuções já registradas (`DELETE /diary/exercise-executions/{id}`) | Pertence a `diary-history`. |
| Desagendar offline e sincronizar depois | Desagendar exige conexão, como agendar (TRAIN-59); a fila offline cobre só cargas. |
| Guardar vídeos para ver offline, picture-in-picture, reprodução em segundo plano | Sem ganho para o treino na academia; aumenta tamanho e permissões. |
| Player para links que não são do YouTube | Esses links continuam abrindo no navegador do sistema. |
| Comentários, legendas e escolha de qualidade do vídeo | Controles do próprio player do YouTube. |
| Deploy do backend na VM | Exige autorização do responsável, item a item; segue o roteiro privado. |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Onde a regra "concluído não desagenda" é garantida | No servidor (409 no `DELETE`) e também no app (botão só aparece se pode) | O `DELETE` atual apaga as cargas em cascata; o botão sozinho não resiste a outro aparelho nem a itens ainda na fila | y |
| Onde fica "Remover agendamento" | No detalhe do treino, uma linha por data agendada | Decisão do responsável; a lista de treinos não ganha atalho | y |
| O que bloqueia a remoção | A data tem `has_executions = true` no servidor, ou há exercício concluído do dia no aparelho (fila ou rascunho concluído) | O aparelho pode ter cargas concluídas que o servidor ainda não recebeu; apagar o agendamento as deixaria órfãs | n |
| De onde vêm as datas agendadas de um treino | Do novo campo `scheduled_dates` em `cycle-trainings` | `calendar/month` só traz a letra do treino e `has_workout_log` vem de atividades de frequência cardíaca, não de cargas | n |
| Datas passadas sem cargas | Também podem ser removidas | A regra do responsável é só "concluído não remove"; o servidor decide se aceita | n |
| App com backend ainda sem as mudanças | Sem `scheduled_dates` na resposta, o app esconde a lista de datas e a remoção; o resto do detalhe segue igual | Evita chamar um `DELETE` sem guarda no servidor | n |
| Limpeza local depois de remover | Apaga a cópia guardada do treino do dia e os rascunhos não concluídos daquela data | Sem isso o app offline continuaria mostrando um treino que não existe mais | n |
| Formato do vídeo embutido | Player do YouTube no cartão, via `react-native-youtube-bridge` (`YoutubeView` com `useInlineHtml`: página HTML própria do pacote, sem `webViewUrl`, só o `videoId` validado) sobre `react-native-webview` | Decisão do responsável (player embutido). Três tentativas anteriores não tocaram no aparelho (Expo Go): WebView direto no embed (erro 153, sem origem), `react-native-youtube-iframe` com `baseUrl` `https://www.youtube.com` e com `https://com.evofit.app`. Evidência de campo: `react-native-youtube-iframe` não reproduziu no aparelho; `react-native-youtube-bridge` reproduziu num projeto de teste do responsável, no Expo Go, com `useInlineHtml` e as opções padrão de origem | y |
| Origem da página do player | A do padrão do pacote: `baseUrl` `https://localhost/` e `origin` `https://localhost` (`PLAYER_BASE_URL`, constante só para o filtro do VID-10); o app não passa `webViewUrl` nem `origin` | É a configuração que reproduziu no aparelho; o WebView nunca busca esse endereço (HTML inline). Trocar a origem é arriscar o que funcionou | y |
| Identificador do app | Não é mais usado como origem do player. NÃO se altera `app.json` | O `com.evofit.app` só valia para a hipótese descartada | n |
| Domínios que o player contata | Só `www.youtube.com` (`iframe_api` e embed `www.youtube.com/embed/<id>`) e o que o próprio YouTube carrega dentro do embed. Com `useInlineHtml` o pacote não carrega página de terceiro (o modo sem `useInlineHtml` usa `react-native-youtube-bridge.pages.dev`, que NÃO se usa). O pacote só faz requisição própria em `useYoutubeOEmbed`, que NÃO se usa | Pedido do responsável: nada de domínio de terceiros; auditoria do código instalado (ver design, "Auditoria do pacote") | y |
| Cookies | O app não aceita cookies. Android: o WebView do player recusa cookies de terceiros (o embed do YouTube é terceiro para a página `https://localhost/`), com `domStorageEnabled` e cache desligados e `incognito`. iOS: armazenamento só em memória (`incognito`), que some com o player. O iOS não tem opção para recusar cookies enquanto o player está aberto (o bloqueio de terceiros é o padrão do WebKit, não verificado aqui). O embed continua em `www.youtube.com`, porque o pacote não expõe a opção `host`. Resíduo aceito pelo responsável em 2026-12-07: no Android, um cookie criado pela própria página local do player (`https://localhost/`) não é recusado, e não foi provado que desligar o cache impede escrita em disco | Decisão do responsável em 2026-12-07 | y |
| Quais links viram player | Endereços `https` de YouTube (`youtu.be`, `youtube.com`, `m.youtube.com`, `youtube-nocookie.com`; formas watch, shorts, embed, live) com ID de 11 caracteres `[A-Za-z0-9_-]` | Mesmas formas que a web reconhece | n |
| Links que não são do YouTube e falta de internet | `https` que não é YouTube continua "Abrir vídeo" no navegador; sem conexão o botão mostra "Vídeo precisa de internet." | Decisão do responsável | y |
| Reprodução no aparelho | A reprodução só se confirma no aparelho | O WebView do Expo Go e as regras de origem do YouTube não são exercitáveis no jest; entra como verificação manual. A primeira versão falhou nesse teste (ver acima) | n |
| Player que não fica pronto | Sem o evento `ready` em 20 s o player conta como falha (VID-07) | O `iframe_api` pode não carregar sem o WebView sinalizar erro | n |
| Autoplay e mudo | `autoplay: false`, `muted: false`, `controls: true`, `playsinline: true` (constante `PLAYER_VARS`) | O aluno toca para iniciar (VID-02); `autoplay: true` e `muted: true` do exemplo de teste do responsável servem para testar o pacote, não para o produto. Se o vídeo não iniciar sem autoplay no aparelho, é só mudar a constante. `playsinline: true` (teste do responsável: com `false` o iOS abria tela cheia) toca dentro do cartão; a tela cheia fica a critério do aluno | n |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Remover o agendamento de um treino não concluído ⭐ MVP

**User Story**: Como aluno, quero remover um agendamento feito por engano, para escolher a data certa, sem poder apagar um treino que já fiz.

**Why P1**: Hoje um erro de data não tem volta; e o `DELETE` do servidor, sem guarda, pode apagar cargas.

**Acceptance Criteria**:

1. WHEN o `DELETE /diary/calendar/schedule/{date}` recebe uma data cujo agendamento tem execuções registradas THEN the backend SHALL responder 409 e SHALL NOT apagar o agendamento nem as execuções, com a mensagem "Já existem cargas registradas para o treino desta data. Remova os registros antes de desagendar.".  <!-- UNSCH-01 -->
2. The backend SHALL incluir em cada treino de `GET /diary/calendar/cycle-trainings` o campo `scheduled_dates`, uma lista de `{date, has_executions}` em ordem crescente de data, com os mesmos agendamentos contados em `scheduled_count`.  <!-- UNSCH-02 -->
3. WHERE a resposta de `cycle-trainings` traz `scheduled_dates` para o treino aberto THEN the system SHALL listar no detalhe uma linha "Agendado para dd/mm/aaaa" por data.  <!-- UNSCH-03 -->
4. WHERE uma data tem `has_executions` falso e não há exercício concluído daquela data no aparelho THEN the system SHALL exibir o botão "Remover agendamento" na linha da data.  <!-- UNSCH-04 -->
5. WHERE uma data tem `has_executions` verdadeiro, ou há exercício concluído daquela data no aparelho THEN the system SHALL NOT exibir o botão de remover e SHALL exibir na linha "Treino concluído" (DIARY-40) ou, se faltam exercícios, "Treino iniciado. Não pode ser removido.", e quando o servidor não informa `completed`, "Este treino já tem registros. Não pode ser removido.".  <!-- UNSCH-05 -->
6. WHEN o aluno toca em "Remover agendamento" THEN the system SHALL exibir a confirmação "Remover agendamento?" com o texto "O treino de dd/mm/aaaa deixa de estar agendado." e os botões "Cancelar" e "Remover", nessa ordem.  <!-- UNSCH-06 -->
7. WHEN o aluno confirma com conexão THEN the system SHALL chamar `DELETE /diary/calendar/schedule/{YYYY-MM-DD}` uma única vez.  <!-- UNSCH-07 -->
8. WHEN o servidor responde 2xx THEN the system SHALL exibir "Agendamento removido.", SHALL recarregar `cycle-trainings` e `available-trainings`, e SHALL apagar do aparelho a cópia guardada do treino daquela data e os rascunhos não concluídos dela.  <!-- UNSCH-08 -->
9. IF não há conexão ao confirmar THEN the system SHALL exibir "Remover precisa de internet." e SHALL NOT enviar a chamada; a checagem de conexão vem antes da checagem local de exercícios concluídos.  <!-- UNSCH-09 -->
10. IF o servidor responde 409 THEN the system SHALL exibir "Este treino já tem cargas registradas e não pode ser desagendado." e SHALL recarregar `cycle-trainings`.  <!-- UNSCH-10 -->
11. IF o servidor responde 404 THEN the system SHALL exibir "Este dia já não tem treino agendado." e SHALL recarregar `cycle-trainings`.  <!-- UNSCH-11 -->
12. IF a chamada falha por rede, tempo esgotado ou erro 5xx THEN the system SHALL exibir "Não foi possível remover o agendamento. Tente de novo." e SHALL manter a data e o botão "Remover agendamento" na lista.  <!-- UNSCH-12 -->
13. WHILE a remoção de uma data está em andamento the system SHALL desabilitar o botão daquela data e SHALL ignorar toques repetidos.  <!-- UNSCH-13 -->
14. IF a resposta de `cycle-trainings` não traz `scheduled_dates` THEN the system SHALL ocultar a lista de datas e o botão de remover, e SHALL manter o restante do detalhe.  <!-- UNSCH-14 -->

**Independent Test**: Agendar um treino para um dia sem cargas, tocar em "Remover agendamento", confirmar e ver a linha sumir; em outro dia com carga concluída ver "Treino iniciado" ou "Treino concluído" (DIARY-40), sem botão.

---

### P1: Assistir ao vídeo dentro do exercício ⭐ MVP

**User Story**: Como aluno, quero ver o vídeo de demonstração dentro da tela do exercício, para não perder o foco nem as cargas que digitei.

**Why P1**: Hoje o app do YouTube abre e o aluno sai do treino.

**Acceptance Criteria**:

1. WHERE o exercício tem endereços `https` de YouTube com ID válido THEN the system SHALL exibir um botão "Ver vídeo" por endereço.  <!-- VID-01 -->
2. WHEN o aluno toca em "Ver vídeo" com conexão THEN the system SHALL exibir no cartão do exercício, acima das cargas, um player (`react-native-youtube-bridge`, `YoutubeView` com `useInlineHtml`) que recebe só o `videoId` validado e carrega a própria página inline com o `iframe_api` do YouTube, com os controles do YouTube e sem iniciar sozinho, tocando dentro do cartão também no iOS (`playsinline: true`; o aluno pode ampliar pelo botão de tela cheia do YouTube), e SHALL trocar o rótulo do botão para "Fechar vídeo".  <!-- VID-02 -->
3. WHEN o aluno toca em "Fechar vídeo" THEN the system SHALL remover o player e SHALL voltar o rótulo para "Ver vídeo".  <!-- VID-03 -->
4. WHEN o aluno troca de exercício ou sai da tela de execução THEN the system SHALL remover o player, interrompendo o áudio.  <!-- VID-04 -->
5. WHILE um player está aberto, WHEN o aluno toca em "Ver vídeo" de outro endereço do mesmo exercício THEN the system SHALL substituir o player pelo do novo endereço.  <!-- VID-05 -->
6. IF não há conexão ao tocar em "Ver vídeo" THEN the system SHALL exibir "Vídeo precisa de internet." e SHALL NOT carregar o player.  <!-- VID-06 -->
7. IF o player falha ao carregar (evento `error` do player, que inclui o erro do WebView e a falha do `iframe_api`, ou sem o evento `ready` em 20 s) THEN the system SHALL exibir "Não foi possível carregar o vídeo (código N).", com N o `error.code` do player (os do YouTube `2`, `5`, `100`, `101`, `150`, `152`, `153`, ou os do pacote `1000` a `1004`, `-2`, `-3`) ou "sem código" quando não há número (tempo esgotado ou código inválido), e um botão "Abrir vídeo" que abre o endereço no navegador do sistema; o botão do exercício volta a "Ver vídeo" e, ao ser tocado, tenta carregar o player de novo. Qualquer `error` do player, inclusive embed não permitido (`101`, `150`, `152`, `153`) e vídeo indisponível (`100`), SHALL levar ao "Abrir vídeo" na hora, sem esperar os 20 s. WHERE o app roda em desenvolvimento (`__DEV__`) THEN the system SHALL registrar por falha uma linha `console.warn` `[video] erro <código|desconhecido|timeout>`, e SHALL NOT registrar endereço, id do vídeo, token nem carga; em produção SHALL NOT registrar nada.  <!-- VID-07 -->
8. WHERE o endereço é `https` mas não é de YouTube THEN the system SHALL exibir o botão "Abrir vídeo", que o abre no navegador do sistema.  <!-- VID-08 -->
9. IF um endereço de `urls` não usa `https` THEN the system SHALL ignorá-lo e SHALL NOT exibir botão para ele.  <!-- VID-09 -->
10. WHILE o player está aberto the system SHALL bloquear no WebView qualquer navegação fora de: `about:blank`, `about:srcdoc`, a página do próprio player (exatamente `https://localhost/`, o `baseUrl` do HTML inline do pacote, sem consulta nem fragmento) e o embed do próprio vídeo (`https://www.youtube.com/embed/<id>`, com os parâmetros de consulta do player), **em qualquer quadro**: o Android entrega `isTopFrame` sempre `true` (react-native-webview 14.0.1, `TopShouldStartLoadWithRequestEvent.kt:18`) e o iOS compara a URL com a do documento principal; qualquer outro destino é bloqueado (`http:`, `intent:`, `vnd.youtube:`, `data:`, `blob:`, `javascript:`, outros hosts e caminhos, inclusive `youtube.com/watch`, que o filtro padrão do pacote abriria no app do YouTube por `Linking.openURL`). O `originWhitelist` é `['*']` (o do pacote) de propósito: uma lista mais estreita manda a URL excluída para `Linking.openURL` antes do filtro. O WebView fica sem acesso a arquivos, sem janelas extras e sem conteúdo misto.  <!-- VID-10 -->
11. WHEN o aluno abre e fecha o vídeo THEN the system SHALL manter as cargas digitadas e as séries marcadas do exercício como estavam.  <!-- VID-11 -->
12. WHILE o player está aberto the system SHALL recusar cookies compartilhados e, no Android, cookies de terceiros (os do YouTube), e SHALL abrir o WebView em `incognito` e sem cache, com armazenamento não persistente no iOS e sem armazenamento local no Android.  <!-- VID-12 -->

**Independent Test**: Abrir um exercício com vídeo, tocar em "Ver vídeo", ver o player no cartão, mudar uma carga, fechar o vídeo e ver a carga mantida.

---

## Edge Cases

- WHEN o treino tem datas agendadas e todas já têm cargas THEN the system SHALL exibir só o estado de cada linha, sem botões (UNSCH-05).
- WHEN `scheduled_dates` vem vazia (`scheduled_count` 0) THEN the system SHALL NOT exibir a lista de datas (UNSCH-03).
- IF o aluno remove o agendamento de hoje THEN the system SHALL tirar a marca "Agendado para hoje" da lista de treinos depois de recarregar `available-trainings` (UNSCH-08).
- IF o exercício tem `urls` vazio ou nulo THEN the system SHALL NOT exibir botão de vídeo.
- IF o mesmo endereço aparece duas vezes em `urls` THEN the system SHALL exibir um botão por ocorrência, como o backend os entrega (VID-01).
- IF o endereço de YouTube não tem ID de 11 caracteres válidos THEN the system SHALL tratá-lo como endereço `https` comum (VID-08).

## Implicit-requirement dimensions (closure sweep)

| Dimension | Coverage |
| --------- | -------- |
| Input validation & bounds | UNSCH-07 (data `YYYY-MM-DD` vinda da lista, nunca digitada); VID-01 e VID-09 (ID de 11 caracteres, só `https`); VID-10 (origem do player) |
| Failure / partial-failure states | UNSCH-09 a UNSCH-12; VID-06 e VID-07 |
| Idempotency / retry / duplicate handling | UNSCH-13 (toque duplo); remover de novo uma data já removida cai em UNSCH-11 |
| Auth boundaries & rate limits | N/A because o app só chama rotas que o token do aluno já autoriza; o backend deriva o aluno do token e a remoção atua só nos agendamentos dele |
| Concurrency / ordering | UNSCH-01 e UNSCH-05 (outro aparelho ou item ainda na fila); UNSCH-10 recarrega a lista |
| Data lifecycle / expiry | UNSCH-08 (cópia guardada e rascunhos não concluídos da data) |
| Observability | N/A because o app não tem telemetria; nada de token ou carga em logs (TRAIN-38 segue valendo) |
| External-dependency failure | VID-06 e VID-07 (YouTube e rede) |
| State-transition integrity | UNSCH-01 e UNSCH-05 (agendado sem cargas para removido; com cargas nunca removido) |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| UNSCH-01 | P1: Remover o agendamento | Specify | Verified |
| UNSCH-02 | P1: Remover o agendamento | Specify | Verified |
| UNSCH-03 | P1: Remover o agendamento | Specify | Verified |
| UNSCH-04 | P1: Remover o agendamento | Specify | Verified |
| UNSCH-05 | P1: Remover o agendamento | Specify | Verified |
| UNSCH-06 | P1: Remover o agendamento | Specify | Verified |
| UNSCH-07 | P1: Remover o agendamento | Specify | Verified |
| UNSCH-08 | P1: Remover o agendamento | Specify | Verified |
| UNSCH-09 | P1: Remover o agendamento | Specify | Verified |
| UNSCH-10 | P1: Remover o agendamento | Specify | Verified |
| UNSCH-11 | P1: Remover o agendamento | Specify | Verified |
| UNSCH-12 | P1: Remover o agendamento | Specify | Verified |
| UNSCH-13 | P1: Remover o agendamento | Specify | Verified |
| UNSCH-14 | P1: Remover o agendamento | Specify | Verified |
| VID-01 | P1: Vídeo no exercício | Specify | Verified |
| VID-02 | P1: Vídeo no exercício | Specify | Verified |
| VID-03 | P1: Vídeo no exercício | Specify | Verified |
| VID-04 | P1: Vídeo no exercício | Specify | Verified |
| VID-05 | P1: Vídeo no exercício | Specify | Verified |
| VID-06 | P1: Vídeo no exercício | Specify | Verified |
| VID-07 | P1: Vídeo no exercício | Specify | Verified |
| VID-08 | P1: Vídeo no exercício | Specify | Verified |
| VID-09 | P1: Vídeo no exercício | Specify | Verified |
| VID-10 | P1: Vídeo no exercício | Specify | Verified |
| VID-11 | P1: Vídeo no exercício | Specify | Verified |
| VID-12 | P1: Vídeo no exercício | Execute | Verified |

**Coverage:** 26 total, 25 mapped to tasks, 26 verified (`validation.md`). Device-only checks are listed there.

**Substitui:** TRAIN-64 e TRAIN-65 de `training-execution`. VID-08 mantém o comportamento de TRAIN-64 para links que não são do YouTube, e VID-09 repete TRAIN-65. Os requisitos UNSCH-01 e UNSCH-02 são implementados e testados no repositório privado do backend.

---

## Success Criteria

- [ ] O aluno remove um agendamento sem cargas em até 3 toques (Remover, Remover na confirmação, ler a mensagem).
- [ ] Nenhum teste e nenhuma rota permite apagar um agendamento com cargas.
- [ ] O vídeo toca dentro do cartão do exercício no aparelho, sem abrir outro aplicativo, e as cargas digitadas continuam lá depois de fechar o vídeo.
