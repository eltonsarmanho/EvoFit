# STATE

## Decisions

### AD-001
- **Decision**: O app se identifica somente com tokens emitidos pela API (`/api/auth/mobile/*`): access token JWT de 15 minutos e refresh token opaco rotativo. Os tokens ficam apenas no `expo-secure-store`. O app nunca envia `google_id`.
- **Reason**: A API deriva a identidade do token por middleware; o app não guarda e-mail nem senha como credencial e não duplica regra de negócio do backend.
- **Trade-off**: A renovação é reativa (acontece após um 401) e a sessão depende da rotação de refresh do backend. Perder a resposta de uma renovação obriga a entrar de novo.
- **Scope**: `src/services/api`, `src/features/auth`, toda feature que chame a API.
- **Date**: 2026-12-04
- **Status**: active

### AD-002
- **Decision**: Dados secretos (senha, access token, refresh token) nunca passam por `useMutation` nem `useQuery`. Fluxos com segredo são funções assíncronas com estado local.
- **Reason**: O `MutationCache` guarda `variables` e o cache de queries guarda os dados; ambos ficam em memória e visíveis a ferramentas de depuração.
- **Trade-off**: Esses fluxos não ganham retry, estado de mutação nem devtools do TanStack Query.
- **Scope**: `src/features/auth`, e qualquer feature futura que envie senha (por exemplo, alterar senha em `profile-devices`).
- **Date**: 2026-12-04
- **Status**: active

### AD-003
- **Decision**: Todo erro HTTP sai de `src/services/api` como `AppApiError` (`kind`, `status`, `retryAfter`). Telas, hooks e cache nunca veem `AxiosError`.
- **Reason**: O `AxiosError` carrega o cabeçalho Authorization e o corpo da requisição (senha, refresh token).
- **Trade-off**: Detalhes do corpo de erro do backend não chegam à UI; a UI usa textos fixos por `kind` e `status`.
- **Scope**: `src/services/api`, `src/services/endpoints/*`, toda feature que chame a API.
- **Date**: 2026-12-04
- **Status**: active

### AD-004
- **Decision**: O estado local persistente do app (rascunho de execução, fila de envio e respostas guardadas para leitura offline) vive no SQLite (`expo-sqlite`), com `user_id` em toda linha e toda função de repositório recebendo o usuário. As consultas que leem esse estado usam `networkMode: 'always'` e caem para o SQLite quando a rede falha.
- **Reason**: Uma tecnologia só, apagar os dados de um usuário numa transação e sobreviver ao `resetQueryCache()` do fim de sessão; a persistência do TanStack Query seria um blob sem dono por usuário.
- **Trade-off**: A leitura com fallback é código nosso para cada consulta offline, e o banco não é criptografado (nenhum token ou senha entra nele, AD-002).
- **Scope**: `src/services/local-store`, `src/features/training`, e toda feature futura com leitura ou escrita offline (`diary-history`, `home-dashboard`, `evolution`).
- **Date**: 2026-12-04
- **Status**: active

### AD-005
- **Decision**: Regra que impede perda de dados do aluno vale no servidor; o app só a reflete. Uma ação destrutiva (por exemplo desagendar um treino que apaga cargas em cascata) só é chamada pelo app depois da checagem local e o servidor continua a recusar com 409 quando a regra é violada.
- **Reason**: O app não enxerga outro aparelho, a fila de outro dispositivo nem dados guardados velhos; só o servidor tem o estado completo.
- **Trade-off**: Cada regra assim exige uma mudança no backend e um deploy autorizado antes de o botão aparecer; até lá o app esconde a ação (por exemplo UNSCH-14); no Diário, em vez de esconder em silêncio, o dia diz o motivo (DUNS-03) e o botão aparece com a regra do servidor presente mesmo que a data não conste em `scheduled_dates`.
- **Scope**: Toda ação destrutiva ou irreversível do app (`training-adjustments`, `diary-history` ao apagar execuções).
- **Date**: 2026-12-05
- **Status**: active

### AD-006
- **Decision**: Os gráficos do app são componentes próprios sobre `react-native-svg` (linha, barras horizontais e barras empilhadas em `src/components/charts`), sem biblioteca de gráficos; só tokens de tema, resumo em texto para leitor de tela e no máximo 120 pontos por série.
- **Reason**: `react-native-svg` já está instalado; três formas simples cobrem a aba Evolução, são testáveis no jest, evitam dependência nativa nova no Expo Go e deixam a identidade visual toda nos tokens.
- **Trade-off**: Escala, eixos e acessibilidade são código nosso; sem zoom, toque em ponto ou animação. Uma forma nova (dispersão, área) exige novo componente ou revisão desta decisão.
- **Scope**: `src/components/charts`, `src/features/evolution` e toda feature futura que desenhe gráfico (`ai-reports`, `profile-devices`).
- **Date**: 2026-12-06
- **Status**: active

### AD-007
- **Decision**: O relógio Garmin é conectado pelo próprio app, com as rotas que a web já usa. A senha passa pelo app só para essa chamada e nunca é guardada. A sincronização automática acontece só com o app aberto, no máximo uma vez por hora, e só quando o servidor informa `last_successful_sync`.
- **Reason**: O aluno não deve depender do site, e a API oficial da Garmin exige programa de acesso e segredo no servidor.
- **Trade-off**: Login não oficial, que pode parar quando a Garmin mudar. Sem sincronização com o app fechado.
- **Scope**: `src/features/garmin`, substitui a regra anterior de conectar o Garmin pela web.
- **Date**: 2026-12-07
- **Status**: active

### AD-008
- **Decision**: O app não aceita cookies. Todo WebView abre em `incognito` e sem cache, recusa cookies compartilhados e, no Android, os de terceiros, sem armazenamento local. No iOS o armazenamento é só em memória, sem opção para recusar cookies. Resíduo aceito: no Android, um cookie da própria página local não é recusado. A autenticação com a API usa só token.
- **Reason**: Decisão do responsável sobre privacidade.
- **Trade-off**: O YouTube pode pedir confirmação ou recusar algum vídeo sem cookies. O embed continua em `www.youtube.com`.
- **Scope**: `src/features/training/components/video-player.tsx` e qualquer WebView futuro.
- **Date**: 2026-12-07
- **Status**: active

### AD-009
- **Decision**: Preferências do aluno ficam numa tabela do servidor, uma linha por aluno, com cópia no aparelho (`response_cache`). A escolha vale na hora e é reenviada depois se o envio falhar.
- **Reason**: Decisão do responsável: as configurações acompanham o aluno.
- **Trade-off**: Sem login o app segue o aparelho, e sair com um envio pendente o descarta.
- **Scope**: `src/features/settings` e toda preferência futura do aluno.
- **Date**: 2026-12-07
- **Status**: active

### AD-010
- **Decision**: Só um relógio fica conectado por vez e o último conectado é o principal. Ao conectar um, o app desconecta o outro depois da confirmação do servidor, e a Início mostra o relógio conectado ou o convite "Conecte seu relógio".
- **Reason**: Decisão do responsável. Os dois relógios gravam em `activities` sem deduplicar entre fontes, então o mesmo treino registrado nos dois seria contado duas vezes nos gráficos.
- **Trade-off**: Só o app aplica a regra, o servidor e o site continuam aceitando os dois (o app mostra os dois com um aviso). Regra no servidor e deduplicação entre fontes dependem de autorização.
- **Scope**: `src/features/watches`, `src/features/garmin/sync.ts`, `src/features/profile/polar.ts` e telas dos relógios.
- **Date**: 2026-12-16
- **Status**: active

### AD-011
- **Decision**: A arte de compartilhamento do treino é gerada no aparelho, a partir das leituras que o app já faz mais `GET /health-data/raw-data`. Ela é oferecida só no dia concluído do Diário e nunca mostra carga, batimentos, marca do relógio ou número estimado.
- **Reason**: Não há outro backend, a imagem funciona offline e a publicação sai do app, onde o aluno vê antes o que vai.
- **Trade-off**: Duração, calorias e zona só existem com relógio. A captura depende do desenho de cada plataforma. A zona é a do calendário e só aparece quando ele leu a mesma atividade.
- **Scope**: `src/features/share`, `src/app/compartilhar`, o dia do Diário.
- **Date**: 2026-12-16
- **Status**: active

### AD-012
- **Decision**: A foto do aluno é opcional na arte, fica só no aparelho e em memória, e a cópia do cache é apagada ao trocar, remover ou sair. A arte mostra só o principal quando há texto demais.
- **Reason**: Decisão do responsável: a arte precisa da pessoa e de impacto, sem poluição visual. A foto é dado pessoal.
- **Trade-off**: A foto escolhida se perde ao sair da tela. Um nome longo aparece cortado.
- **Scope**: `src/features/share` e qualquer foto do aluno no app.
- **Date**: 2026-12-16
- **Status**: active

### AD-013
- **Decision**: Treino encerrado com pendências é treino concluído. O exercício que faltou é um registro `status: skipped` com motivo opcional, na mesma rota e fila, e nunca conta como feito em relatório, progressão, plano ou arte.
- **Reason**: Decisão do responsável: o aluno sem tempo precisa encerrar, e registros com zero séries seriam lidos como feitos.
- **Trade-off**: Muda o banco e o servidor. Séries parciais de um exercício pulado não são guardadas.
- **Scope**: Regra de dia concluído (altera DIARY-40 e SHARE-01), servidor e app.
- **Date**: 2026-12-20
- **Status**: active

## Handoff

- **Feature**: `.specs/features/evolution-insights` (só o app, nenhuma mudança de servidor, API ou banco)
- **Phase / Task**: fase 5 implementada (2026-12-27): a visão Esforço usa Ritmo C, Intensidade A e Semanas A, e o laboratório saiu. Três rodadas de verificação independente, todas FAIL, a última por um caso de leitura antiga na memória, corrigido depois em 36f4d01 com teste e sem nova verificação
- **Aprovação**: o responsável testou e aprovou em 2026-12-27, incluindo as colunas semanais menores que 44 pt com os botões anterior e próxima (EVI-14)
- **Next step**: juntado à `main` a pedido do responsável antes do build 1.0.8 (2026-12-27). O build fica com o responsável
- **Blockers**: none
- **Uncommitted files**: `design/prototipos/` (auditoria e imagens de antes e depois, não vai para o repositório público)
- **Branch**: main (veio de feat/evolucao-graficos)

---

### Handoff anterior (ux-simplification)

- **Feature**: `.specs/features/ux-simplification` (só o app, nenhuma mudança de servidor, API ou banco)
- **Phase / Task**: T1 a T16 implementadas, PASS na primeira verificação com uma rodada de correção (2026-12-21)
- **Completed**: treino com um botão principal, resumo e fim do treino mais curtos, agendar com um toque e "Desfazer", calendário e Meus treinos na mesma aba, folha do dia, Evolução em Cargas, Esforço e Corpo, Perfil em lista, Compartilhar com "Personalizar", Início enxuto. Versão do app 1.0.7
- **Next step**: o responsável testa no Expo Go (Android e iPhone) e aprova. Push, PR e build só com o aval dele. Vídeo próprio no servidor ficou para outro momento
- **UX ideas (em `validation.md`)**: devolver o foco do leitor de tela ao abrir a folha fechada, testar o aviso com fonte 2.0, limitar as barrinhas com 12 ou mais exercícios, avisar "Toque de novo para confirmar" ao leitor de tela
- **Blockers**: none
- **Uncommitted files**: `design/prototipos/` (diagnóstico e protótipos, não vai para o repositório público)
- **Branch**: feat/ux-simplification

---

### Handoff anterior (partial-finish)

- **Feature**: `.specs/features/partial-finish` (app e repositório privado)
- **Phase / Task**: T1 a T27 implementadas, PASS na terceira verificação (2026-12-20)
- **Completed**: encerrar com pendências pelo resumo, pulado com motivo guardado no servidor, ida ao próximo pendente sem aviso na tela (a barra "Desfazer" saiu em 2026-12-21)
- **Next step**: commit e teste no aparelho (encerrar com pendências, leitor de tela). Servidor publicado com a migração em 2026-12-21, com aval do responsável. App ainda não publicado
- **UX ideas (em `validation.md`)**: avisar na confirmação que as séries marcadas não são guardadas
- **Blockers**: none
- **Uncommitted files**: toda a feature, nos dois repositórios, a pedido do responsável
- **Branch**: feat/share-completed-workout (o repositório privado está em main)

---

### Handoff anterior (share-completed-workout)

- **Feature**: `.specs/features/share-completed-workout`
- **Phase / Task**: T1 a T13 e a troca para os dados do relógio do Diário implementadas. PASS na quarta verificação (2026-12-17, `4fb6a74..af14c98`)
- **Completed**: três modelos, quatro estilos sobre a foto, dados do relógio, compartilhar e salvar. Testado pelo responsável no Expo Go: foto tirada e escolhida e dados do relógio corretos
- **Next step**: build nova e teste no aparelho do que falta (folha de compartilhamento, galeria, gestos, leitor de tela, Android e iPhone). Push e PR só com o aval do responsável
- **UX ideas (opcionais, em `validation.md`)**: travar "Buscar dados do relógio" durante a exportação, "p /" com espaço num nome longo, asserções mais fortes em três testes
- **Blockers**: none
- **Uncommitted files**: prints do protótipo. `package.json` e o lock já tinham uma dependência (`convex`) fora desta feature
- **Branch**: feat/share-completed-workout

---

### Handoff anterior (watch-home e password-reset)

- **Feature**: `.specs/features/watch-home` e `.specs/features/password-reset`
- **Phase / Task**: implementadas e verificadas (PASS, 2026-12-16)
- **Completed**: relógio conectado na Início com um relógio por vez, tela de escolha, Perfil sem relógios e "Esqueci minha senha" no login
- **Next step**: teste no aparelho (TalkBack, VoiceOver, teclado, fonte grande, tema escuro). Sem push e sem build
- **UX ideas (fora do spec, não implementadas)**: o botão "Relógio Garmin" do vazio da Evolução abrir `/relogios`. Aviso de pasta de spam e de que o reenvio invalida o link anterior
- **Blockers**: none
- **Branch**: main

---

### Handoff anterior (polar-connection)

- **Feature**: `.specs/features/polar-connection` (e `polar-mobile-connect` no repositório privado)
- **Phase / Task**: implementadas e verificadas na segunda rodada (PASS, 2026-12-07). `profile-devices` PASS na terceira rodada
- **Completed**: conectar, sincronizar (manual e ao abrir) e desconectar o Polar no app
- **Next step**: servidor publicado em 2026-12-07. Conectar, desconectar e sincronizar testados pelo responsável. Aceitar as linhas "n" das specs. Pendente: ver um treino chegar pela sincronização (sem relógio e sem dados na Polar no momento). O endereço de teste do Expo Go foi removido do servidor, então conectar pelo Expo Go não funciona até ser redefinido
- **UX ideas (fora do spec, não implementadas)**: mostrar no cartão do Polar a hora da última sincronização, como no Garmin
- **Blockers**: none
- **Branch**: main

---

### Handoff anterior (garmin-connection)

- **Feature**: `.specs/features/garmin-connection`
- **Phase / Task**: T1-T8 e correções concluídas, verificação independente aprovada na segunda rodada (2026-12-07)
- **Completed**: endpoints, regras, sincronização (manual, após conectar e ao abrir o app), formulário, tela "Relógio Garmin", cartão na Início e botão na Evolução
- **Next step**: VoiceOver, TalkBack, fonte grande e modo escuro (não testados). Teste no aparelho aprovado: conectar, desconectar, reconectar, teclado sem cobrir "Conectar", sem nova sincronização antes de 1 hora, sem duplicadas. Reverificação de 2026-12-07: todas as features PASS. Resíduo do player no Android aceito pelo responsável. Voltar do Android (NAV-24) confirmado. Próximas features do roadmap, ainda sem spec: `profile-devices`, `ai-reports`, `hardening`. Com o responsável: teste no Android (inclusive o voltar do sistema), offline, fonte grande, tema escuro e leitor de tela
- **UX ideas (fora do spec, não implementadas)**: anunciar o resultado da sincronização com `AccessibilityInfo.announceForAccessibility` (iOS não anuncia o papel `alert` sozinho); avaliar o preenchimento automático da senha quando houver domínio associado; puxar para atualizar na Início também sincronizar o relógio
- **Blockers**: none
- **Branch**: main

---

### Handoff anterior (evolution-clarity)


- **Feature**: `.specs/features/evolution-clarity`
- **Phase / Task**: `evolution-clarity` concluída, terceira verificação PASS-WITH-GAPS (2026-12-06)
- **Completed**: `mobile-auth` (PASS); `training-execution` (PASS, TRAIN-01..65); `training-adjustments` (PASS-WITH-GAPS com as lacunas fechadas, UNSCH-01..14, VID-01..11); `diary-history` (PASS-WITH-GAPS, DIARY-01..39); `diary-unschedule` (PASS-WITH-GAPS, DUNS-01..20); `navigation-ux` (PASS-WITH-GAPS, NAV-01..24); `home-dashboard` (PASS-WITH-GAPS, HOME-01..19); `evolution` (PASS-WITH-GAPS, EVO-01..23); `evolution-clarity` (Execute e correções concluídos, testado pelo responsável no iPhone em 2026-12-06: visualizações, salvar e excluir)
- **In-progress** (file:line): none
- **Next step**: com o responsável, teste no Android (inclusive o voltar do sistema), offline, fonte grande, tema escuro e leitor de tela, e `git push`. No backend: recalcular os campos derivados no `PUT` de composição corporal
- **UX ideas (fora do spec, não implementadas)**: seletor de data nativo no lugar do campo AAAA-MM-DD (HIG, Pickers; Material 3, Date pickers); anunciar resultados com `AccessibilityInfo.announceForAccessibility` (o papel `alert` não é anunciado sozinho no iOS); revisar o contraste de `zone0` e de `onPrimary` sobre `primary` no escuro (WCAG 1.4.3, 1.4.11); trocar "sua carga" no texto de vazio de Treino por linguagem simples
- **Blockers**: verificação em aparelho da Evolução, da Início, da barra de navegação e da remoção no Diário; M5 do `mobile-auth` no aparelho
- **Uncommitted files**: none
- **Branch**: main
