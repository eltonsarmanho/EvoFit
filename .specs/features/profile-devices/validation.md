# profile-devices Validation

## Validation: profile-devices - PASS

**Verdict**: PASS (rodada 3 de 3)
**Data**: 2026-12-07
**Spec**: `.specs/features/profile-devices/spec.md` (PROF-01..17 e 5 casos de borda)
**Faixa do diff**: `8885ded..e83f953`. Rodada 3: só as lacunas da rodada 2, no commit `e83f953`, e a conferência em `557d19a`, onde `polar-connection` reescreveu o mesmo código
**Verifier**: sub-agente independente (autor != verificador). Sensor e reproduções em `git worktree` descartável, já removido, sem `git stash` e sem alterar a árvore real. Nenhuma chamada a servidor ou banco.

Veredito em uma linha: o cartão do Polar não fica mais preso quando a sessão muda, em `e83f953` e em `557d19a`. Resta um teste fraco, e `polar-connection` trouxe um problema novo de PROF-16 que está registrado no relatório daquela feature.

**ACs**: PROF-16 e PROF-17 corrigidos em `e83f953`. PROF-15 foi substituído por `polar-connection` (POL-01) em `557d19a`.
**Gate**: em `e83f953` typecheck e 2636 testes verdes (156 suítes, lint não repetido ali). Em `557d19a` `npm run typecheck && npm run lint && npm test` verde com 2669 testes (158 suítes), nenhum pulado.
**Sensor**: rodada 3 com 4 mutantes em `e83f953` (3 mortos, 1 sobrevivente) e 2 repetidos em `557d19a` (2 mortos).

Não há `tasks.md` nem `design.md`. A rastreabilidade cita T2 a T4, e os commits `feat(profile)` cobrem o escopo.

---

## Rodada 3: lacunas da rodada 2

| Lacuna | Evidência (arquivo:linha e asserção) | Situação |
| ------ | ------------------------------------ | -------- |
| 1. Cartão preso em "Sincronizando" (PROF-16, PROF-17) | `tests/profile/polar-card.test.tsx:208-209` em `e83f953` (`:394-395` em `557d19a`): sem andamento e botão ativo após nova sessão. `:213` (`:399`) nova chamada. Reproduzido nas duas revisões: sair durante a chamada que termina com sucesso ou erro e entrar de novo deixa o cartão livre e a nova sincronização mostra a contagem | Fechada |
| 2. Isolamento entre sessões (teste) | N2 agora morre nas duas revisões. `:214` (`:400`) a resposta atrasada com sucesso não apaga o andamento novo. N3 ainda sobrevive: nenhum teste faz a chamada antiga falhar com a nova em andamento. O comportamento foi reproduzido e está correto | Fechada no comportamento, um teste pendente |
| 3. Resultado antigo volta após entrar de novo | `:228` (`:414`) "2 atividades novas." ausente | Fechada |

## Sensor de discriminação (rodada 3)

| # | Arquivo:linha em `src/features/profile/polar.ts` | Mutação | Resultado |
| - | ------------------------------------------------ | ------- | --------- |
| N2 | `:62` em `e83f953`, `:174` em `557d19a` | Uma sessão vê o andamento da outra | Morto nas duas |
| N3 | `:39` em `e83f953`, `:60` em `557d19a` | Gravação ignora a troca de sessão | **Sobreviveu** nas duas |
| N5 | `:53` em `e83f953`, `:87` em `557d19a` | Trava nunca liberada | Morto nas duas |
| N11 | `:44` em `e83f953` | Sucesso atrasado aceito | Morto |

## Pendências

1. **Menor (teste).** N3: falhar a chamada da sessão anterior com a nova sincronizando e ver o andamento mantido. Registrado também em `polar-connection`.
2. **Em `557d19a`, fora desta rodada.** Depois de uma desconexão recusada, a sincronização não mostra andamento nem contagem (PROF-16). Detalhe e correção em `.specs/features/polar-connection/validation.md`, lacuna 1.

As tabelas abaixo são da rodada 2. As linhas marcadas FAIL em PROF-16 e PROF-17 foram resolvidas na rodada 3.

---

## Critérios de aceite (evidência ou zero)

Caminhos em `tests/profile/`: `dom` = `domain.test.ts`, `ep` = `endpoints.test.ts`, `tela` = `profile-screen.test.tsx`, `senha` = `password-form.test.tsx`, `segredo` = `password-secrets.test.tsx`, `sessao` = `password-session.test.ts`, `polar` = `polar-card.test.tsx`.

| AC | Resultado esperado | Evidência (arquivo:linha e asserção) | Situação |
| -- | ------------------ | ------------------------------------ | -------- |
| PROF-01 | Seis campos com unidade e "Não informado" | `dom:28` `'Altura: 168,0 cm'`, `dom:39`, `tela:96-98` | PASS |
| PROF-02 | Só o alterado, apagado como vazio, "Dados salvos." após o 2xx | `tela:111` ausente antes, `tela:114` `[[{ name: 'Ana Maria', height: 170 }]]`, `tela:115`, `dom:69` | PASS |
| PROF-03 | Mensagem do limite no campo e nada enviado | `dom:96`, `dom:100-101`, `tela:137-138` | PASS |
| PROF-04 | "Salvar" desabilitado e "Precisa de internet." | `tela:156-157` | PASS |
| PROF-05 | Mantém o digitado e a mensagem | `tela:167-168` | PASS |
| PROF-06 | Cópia com "Atualizado há", sem cópia mensagem e retry | `tela:177-178`, `tela:193-197`, `tests/diary/use-diary-queries.test.tsx:104` | PASS |
| PROF-07 | Mesmo portão no Perfil e sem "Sair" na Início | `tests/auth/home-screen.test.tsx:201-202`, `tests/auth/home-screen.test.tsx:102`, `tests/routes/home.test.tsx:214` | PASS |
| PROF-08 | Três campos ocultos com mostrar, só com senha | `senha:41-43`, `tela:219` | PASS |
| PROF-09 | 8 caracteres, 72 bytes, repetição e diferença | `dom:117`, `dom:122-124` quatro emojis recusados e oito aceitos, `dom:128-129`, `senha:51-52` | PASS (corrigido) |
| PROF-10 | Apaga os campos, "Senha alterada.", mantém sessão | `senha:62-67`, `tela:233-235` | PASS |
| PROF-11 | "Senha atual incorreta." e sessão aberta | `senha:82-84`, `sessao:35-37` | PASS |
| PROF-12 | Senha fora de cache, armazenamento, log, rota e mutation | `segredo:42-43` console, armazenamento, caches e SQLite sem a senha, `ep:35-41` | PASS (corrigido) |
| PROF-13 | Garmin com estado e abre a tela | `tests/routes/home-route.test.tsx:84`, `tests/garmin/entry-points.test.tsx:42-43` | PASS |
| PROF-14 | "Conectado" ou "Não conectado" | `polar:70`, `polar:78` | PASS |
| PROF-15 | Texto do site e "Abrir o site" só com endereço | `polar:79-80`, `polar:93`, `tests/env.test.ts:18-21` | PASS |
| PROF-16 | Uma chamada por vez com andamento visível, contagem, recarga | `polar:104-109`, `polar:118-120`, `polar:180-185`. Se a sessão muda durante a chamada, o andamento fica na tela sem chamada nenhuma e novos toques não fazem nada | **FAIL** na rodada 2, resolvido na rodada 3 |
| PROF-17 | Mensagem e nova tentativa | `polar:133-135`. Uma falha durante a troca de sessão não mostra mensagem nem permite tentar de novo | **FAIL** na rodada 2, resolvido na rodada 3 |

## Casos de borda

| Caso | Evidência | Situação |
| ---- | --------- | -------- |
| Outro aluno no mesmo aparelho | `tela:187`, `tela:282-284` resposta atrasada não muda nada, `polar:148-149` | PASS (ver lacuna 2) |
| Sexo fora das opções | `dom:50-51`, `dom:57` | PASS |
| Toques durante o salvamento | `tela:109-114` | PASS |
| Valor guardado fora do limite | `dom:79` | PASS |
| Troca de senha sem resposta | `senha:73-75` rede, 502 e 504, `senha:82` | PASS |

---

## Sensor de discriminação (rodada 2, histórico)

| # | Arquivo:linha em `src/` | Mutação | Resultado |
| - | ----------------------- | ------- | --------- |
| M4 | `services/endpoints/profile.ts:43` | Log das duas senhas | Morto (`segredo`) |
| M6 | `features/profile/use-save-profile.ts:30` | Sem checagem de outro aluno | Morto |
| M7 | `features/profile/use-save-profile.ts:32` | Leitura em andamento não cancelada | Morto |
| M9 | `features/profile/queries.ts:14` | Sem `networkMode: 'always'` | Sobreviveu (quase equivalente: o app não liga o `onlineManager`) |
| M12 | `features/profile/components/profile-screen.tsx:53` | Voltar do Android fecha durante o envio | Morto |
| M14 | `features/profile/components/password-form.tsx:52` | Senha visível em segundo plano | Morto |
| N1 | `features/profile/polar.ts:34` | Sem a trava por aluno | Sobreviveu (quase equivalente: o botão já fica desabilitado) |
| N2 | `features/profile/polar.ts:59` | Um aluno vê o andamento do outro | **Sobreviveu** |
| N3 | `features/profile/polar.ts:37` | Resposta atrasada sobrescreve o estado de outro aluno | **Sobreviveu** |
| N4 | `features/profile/polar.ts:42` | Gráficos recarregados para outro aluno | Morto |
| N5 | `features/profile/polar.ts:51` | Trava nunca liberada | Morto |
| N6 | `features/profile/components/password-form.tsx:27` | 504 vira falha | Morto |
| N7 | `features/profile/domain.ts:151` | Volta a contar unidades UTF-16 | Morto |
| N8 | `features/profile/use-save-profile.ts:35` | Valores salvos continuam como cópia antiga | Morto |
| N9 | `features/profile/components/profile-screen.tsx:66` | Puxar para atualizar ignora o Polar | Sobreviveu (fora dos ACs) |
| N10 | `features/profile/components/profile-screen.tsx:91` | Aviso offline com o texto da fila | Morto |

Os mutantes mortos na rodada 1 (M1 a M3, M5, M8, M10, M11, M13, M15, M16) não foram repetidos.

---

## Revisão de código

- Conforme: senhas só no estado do formulário e no corpo do `PUT`, sem `useMutation`. Nenhum dado pessoal em rota, chave de query ou log. O armazenamento do Polar guarda só a fase, a contagem e o id do aluno. O contrato do `PUT` e o limite de 72 bytes conferem com o servidor.
- `resetPolarSync` só é usado em teste e não limpa a trava `running`.
- Fora desta feature: com `npx jest --no-cache`, cerca de 60 testes de rota estouram o limite de 5 s, tanto em `7989a35` quanto em `8885ded`. Em máquina fria ou CI sem cache o gate pode falhar. Vale aumentar o `testTimeout`.

## Ideias de UX (não bloqueiam)

- Rolar e focar o primeiro campo com erro, que pode ficar fora da tela (WCAG 3.3.1).
- Reler o estado do Polar quando o app volta ao primeiro plano, para quem acabou de conectar pelo site.
- Ocultar as senhas também ao trocar de aba.
- No formulário de senha, informar o e-mail como campo de usuário para o gerenciador atualizar a credencial certa (Apple, Password AutoFill).
- Android: testar a miniatura dos apps recentes, que pode ser capturada antes de a senha ser ocultada.
- Confirmar antes de descartar alterações não salvas (Apple HIG, Modality).
- Dar a "Trocar senha" uma variante secundária, para haver hierarquia (Material 3, Buttons).

## Não verificado

Nenhum teste em aparelho (Android ou iOS) foi feito: teclado sobre os campos, autofill, leitor de tela, fonte grande, voltar do sistema e miniatura dos apps recentes.
