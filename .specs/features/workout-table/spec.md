# workout-table Specification

**Status: aprovada em 2026-12-10.** Muda só o app, sem mudar o servidor. Substitui o layout de TRAIN-04, TRAIN-05 (uma carga por série), TRAIN-07 (botões "+" e "−"), TRAIN-09 (marcas de série) e TRAIN-45 (aparência do descanso). Os envios, a fila, a conclusão e o vídeo continuam como estão.

## Problem Statement

O cartão do exercício mostra uma carga só (ou uma por degrau, na pirâmide), botões "+" e "−" e uma fileira de quadrados numerados. O aluno não vê, na mesma linha, a série, o que fez da última vez, a carga e a repetição prescrita. O vídeo fica depois do título e o descanso é só um texto.

## Goals

- [ ] O aluno vê cada série como uma linha: Série, Anterior, KG, Reps e a marca de concluir
- [ ] O aluno digita a carga de cada série, sem botões "+" e "−"
- [ ] O vídeo abre na parte de cima do cartão e o descanso mostra minutos, segundos e "+15 s"

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Reps digitáveis | As repetições são prescritas pelo professor. O aluno segue a prescrição, e o app continua enviando a meta como repetições feitas |
| "Anterior" com repetições (ex.: "30 kg × 12") | O servidor só informa a carga da última sessão. Exigiria mudar o servidor |
| Barra de cima com "X", tempo do treino e botão "Senti dor" | A imagem é só a base do cartão. O pedido é sobre o cartão |
| Mudar o servidor ou o site | O servidor já aceita uma carga por série no formato da pirâmide ("30-32.5-32.5kg") |
| Miniatura do vídeo | Contataria outro domínio além do YouTube do player (AD-008) |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Carga por série | Todo exercício tem uma carga por série, não só a pirâmide | Escolha do responsável em 2026-12-10 | y |
| Reps | Coluna só de leitura: o valor da série numa pirâmide, senão `planned_reps`, senão "—" | "Repetições são geradas pelo personal" (responsável, 2026-12-10) | y |
| Anterior | A carga da última sessão em cada série, separada pelo mesmo algoritmo de TRAIN-06. Se a quantidade não bater com as séries, "—" em todas, e a linha "Última sessão" continua mostrando o texto inteiro | O servidor só manda `last_session_weight` | y |
| Valor inicial da carga | Continua LOAD-03: o registro da data, senão a última sessão do ciclo, senão vazio, nunca o padrão do professor | Regra já aprovada | y |
| Linha de carga vazia | Vale a carga da linha de cima (o campo mostra essa carga como dica, ou "Corpo" sem nenhuma). Primeira linha vazia é peso corporal | O aluno digita a carga uma vez e as séries seguintes a repetem, como na imagem | y |
| Envio da carga | Resolvidas as linhas vazias: tudo vazio envia `""` (peso corporal). Pirâmide envia `"a-b-ckg"` com os valores unidos por `-` (como hoje). Os demais exercícios enviam o valor único quando todas as séries são iguais, senão a lista unida por `-`. Peso corporal no meio de uma lista vai como `0` | Mantém o que o site já lê. TRAIN-06 já separa os dois formatos ao reabrir | y |
| Rascunho guardado com uma carga só num exercício que não é pirâmide | A carga aparece em todas as linhas | Nenhum valor digitado se perde | y |
| "+15 s" | Soma 15 s ao fim do descanso em andamento, no máximo 10 min restantes. Só aparece com o descanso em contagem | Imagem do responsável. O limite evita contagem sem fim | y |
| Descanso | Continua desligado por padrão e só aparece com a opção ligada em Perfil e com o tempo no exercício (CONF-06, TRAIN-44) | "Quando habilitado pelo usuário" | y |
| Vídeo | Uma área 16:9 no topo do cartão, com o ícone de play e "Ver vídeo", que toca ali mesmo. Sem vídeo válido, nenhuma área. As regras do player (YouTube apenas, sem cookies, fecha ao sair, precisa de internet) não mudam (VID-*) | Imagem do responsável e [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/playing-video) | y |
| Fonte grande | A partir de `largeText` cada série vira um bloco empilhado com os rótulos escritos | Quatro colunas de texto não cabem com a letra ampliada (HARD-*) | y |
| Alvo de toque | Campo de carga e marca de concluir com no mínimo `minTouch` | [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/accessibility) e [Material 3](https://m3.material.io/foundations/designing/structure) | y |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Séries em linhas ⭐ MVP

**User Story**: As a aluno, I want ver e preencher cada série numa linha so that eu sei o que fazer e o que fiz da última vez sem trocar de campo.

**Acceptance Criteria**:

1. WHEN o cartão de um exercício é exibido THEN the system SHALL listar uma linha por série (`setCount`) com as colunas "Série", "Anterior", "KG", "Reps" e a marca de concluir, sob um cabeçalho com esses nomes.  <!-- SETROW-01 -->
2. The system SHALL NOT exibir os botões "+" e "−" da carga.  <!-- SETROW-02 -->
3. WHEN o aluno digita a carga de uma série THEN the system SHALL alterar só a carga dessa série, aceitando o que TRAIN-08 aceita (0 a 999, uma casa decimal, vírgula).  <!-- SETROW-03 -->
4. IF a carga de uma série é inválida THEN the system SHALL exibir "Série N: informe uma carga válida (0 a 999 kg)." abaixo da tabela, SHALL destacar o campo e SHALL NOT permitir concluir o exercício.  <!-- SETROW-04 -->
5. WHILE a carga de uma série está vazia THEN the system SHALL exibir no campo a carga digitada mais próxima acima como dica, ou "Corpo" quando não há nenhuma, e SHALL dizer ao leitor de tela que vazio vale a carga de cima ou, na primeira linha, o peso corporal.  <!-- SETROW-05 -->
6. WHEN o exercício é concluído ou corrigido THEN the system SHALL enviar a carga de cada série pelas regras de Assumptions ("Envio da carga"), mantendo `sets_completed` e `reps_completed` como hoje.  <!-- SETROW-06 -->
7. WHEN o treino é aberto THEN the system SHALL preencher as linhas pelo registro da data, senão pela última sessão do ciclo, separando uma carga por série (TRAIN-06, LOAD-03).  <!-- SETROW-07 -->
8. WHERE existe a carga da última sessão e ela se separa em uma por série THEN the system SHALL exibir "<n> kg" em "Anterior" na linha da série, senão "—".  <!-- SETROW-08 -->
9. WHERE a série tem repetições prescritas THEN the system SHALL exibi-las em "Reps" como texto, sem permitir edição, senão "—".  <!-- SETROW-09 -->
10. WHEN o aluno toca na marca de uma série THEN the system SHALL alternar a marca dessa série, vibrar e iniciar o descanso se a série não é a última (TRAIN-09, TRAIN-45).  <!-- SETROW-10 -->
11. WHILE uma série está marcada THEN the system SHALL exibir a linha com a borda verde (`success`) e a marca preenchida, e a primeira série desmarcada SHALL ter a borda de destaque (`primary`, mais grossa).  <!-- SETROW-11 -->
12. WHEN um rascunho guardado tem uma carga só num exercício que não é pirâmide THEN the system SHALL mostrar essa carga em todas as linhas.  <!-- SETROW-12 -->
13. WHILE a letra do aparelho está em `largeText` ou mais THEN the system SHALL empilhar cada série num bloco com "Série N", "Anterior", "KG" e "Reps" escritos, sem cortar texto.  <!-- SETROW-13 -->
14. The system SHALL dar a cada campo de carga o rótulo "Carga da série N (kg)" e a cada marca o rótulo "Série N" com o estado marcado, e SHALL ler "Anterior" e "Reps" com o nome da coluna.  <!-- SETROW-14 -->

**Independent Test**: abrir um exercício de 4 séries com última sessão de 30 kg, ver quatro linhas com "30 kg" em Anterior, trocar a carga da série 3, marcar a 1 e ver o descanso.

### P1: Vídeo no topo ⭐ MVP

**User Story**: As a aluno, I want ver o vídeo antes do resto so that eu confira o movimento antes de começar.

**Acceptance Criteria**:

1. WHERE o exercício tem um vídeo válido THEN the system SHALL exibir, como primeiro elemento do cartão, uma área 16:9 com o ícone de play e o texto "Ver vídeo".  <!-- SETROW-20 -->
2. WHEN o aluno toca na área de um vídeo do YouTube THEN the system SHALL tocá-lo na própria área, com as regras do player de VID-02 a VID-07.  <!-- SETROW-21 -->
3. WHEN o endereço é `https` que não é do YouTube THEN the system SHALL mostrar na área "Abrir vídeo" e abri-lo no navegador do sistema (VID-08).  <!-- SETROW-22 -->
4. IF o exercício não tem vídeo válido THEN the system SHALL NOT reservar espaço para ele.  <!-- SETROW-23 -->

**Independent Test**: abrir um exercício com vídeo do YouTube, ver a área no topo e tocar nela para tocar o vídeo.

### P1: Descanso em minutos e segundos ⭐ MVP

**User Story**: As a aluno, I want ver o descanso em minutos e segundos e estendê-lo so that eu respeite o intervalo sem fazer conta.

**Acceptance Criteria**:

1. WHILE o descanso está em contagem THEN the system SHALL exibir "Descanso" e o tempo restante como `mm:ss`, com os botões "+15 s" e "Pular".  <!-- SETROW-30 -->
2. WHEN o aluno toca em "+15 s" THEN the system SHALL somar 15 s ao fim do descanso, até no máximo 10 minutos restantes, e SHALL NOT reiniciar o descanso nem repetir o aviso de início.  <!-- SETROW-31 -->
3. WHEN o aluno toca em "Pular" THEN the system SHALL encerrar o descanso sem vibrar (TRAIN-48).  <!-- SETROW-32 -->
4. WHEN o descanso termina THEN the system SHALL exibir "Descanso concluído" e vibrar uma vez (TRAIN-47).  <!-- SETROW-33 -->
5. The system SHALL ler o tempo restante ao leitor de tela como minutos e segundos por extenso e SHALL NOT anunciar a cada segundo (HARD-07).  <!-- SETROW-34 -->
6. WHILE a opção de descanso está desligada ou o exercício não informa o tempo THEN the system SHALL NOT exibir o descanso (CONF-06, TRAIN-44).  <!-- SETROW-35 -->

**Independent Test**: ligar o descanso no Perfil, marcar a série 1 de um exercício com `90seg`, ver "01:30", tocar em "+15 s" e ver "01:45".

---

## Edge Cases

- WHEN o rascunho de um exercício concluído é alterado THEN the system SHALL continuar exibindo "Salvar alteração" (TOG-08), mesmo se só a carga de uma linha mudou.
- WHEN a primeira linha fica vazia e uma de baixo tem carga THEN the system SHALL enviar `0` para as linhas vazias do começo (peso corporal).
- WHEN o exercício tem uma série só THEN the system SHALL exibir uma linha, sem a dica de carga da linha de cima.
- WHEN a carga registrada tem quantidade diferente das séries (professor mudou o treino) THEN the system SHALL deixar as linhas vazias, como em TRAIN-06.
- WHEN o descanso já tem 10 minutos restantes THEN the system SHALL desabilitar "+15 s".
- IF o aluno sai do exercício com o descanso em contagem THEN the system SHALL manter as regras de TRAIN-49 e TRAIN-50.
- IF "Anterior" não se separa em uma carga por série THEN the system SHALL manter a linha "Última sessão" com o texto inteiro.

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | SETROW-03, SETROW-04, "+15 s" limitado a 10 minutos |
| Failure / partial-failure states | N/A because: a tela não faz chamadas novas. Envio e erros de envio seguem TRAIN-26 e TOG-* |
| Idempotency / retry | N/A because: o envio continua o mesmo upsert por exercício |
| Auth boundaries | N/A because: mesmas rotas e mesma sessão |
| Concurrency / ordering | Toques seguem a fila serial do rascunho (TRAIN-16) |
| Data lifecycle | SETROW-12 cobre rascunhos guardados com o formato antigo. Itens já na fila têm o corpo pronto |
| Observability | N/A because: o app não tem coleta de métricas |
| External-dependency failure | SETROW-21 mantém as falhas do player (VID-*) |
| State-transition integrity | SETROW-10, SETROW-11 e TOG-08 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| SETROW-01 | P1: Séries em linhas | Specify | Verified |
| SETROW-02 | P1: Séries em linhas | Specify | Verified |
| SETROW-03 | P1: Séries em linhas | Specify | Verified |
| SETROW-04 | P1: Séries em linhas | Specify | Verified |
| SETROW-05 | P1: Séries em linhas | Specify | Verified |
| SETROW-06 | P1: Séries em linhas | Specify | Verified |
| SETROW-07 | P1: Séries em linhas | Specify | Verified |
| SETROW-08 | P1: Séries em linhas | Specify | Verified |
| SETROW-09 | P1: Séries em linhas | Specify | Verified |
| SETROW-10 | P1: Séries em linhas | Specify | Verified |
| SETROW-11 | P1: Séries em linhas | Specify | Verified |
| SETROW-12 | P1: Séries em linhas | Specify | Verified |
| SETROW-13 | P1: Séries em linhas | Specify | Verified |
| SETROW-14 | P1: Séries em linhas | Specify | Verified |
| SETROW-20 | P1: Vídeo no topo | Specify | Verified |
| SETROW-21 | P1: Vídeo no topo | Specify | Verified |
| SETROW-22 | P1: Vídeo no topo | Specify | Verified |
| SETROW-23 | P1: Vídeo no topo | Specify | Verified |
| SETROW-30 | P1: Descanso | Specify | Verified |
| SETROW-31 | P1: Descanso | Specify | Verified |
| SETROW-32 | P1: Descanso | Specify | Verified |
| SETROW-33 | P1: Descanso | Specify | Verified |
| SETROW-34 | P1: Descanso | Specify | Verified |
| SETROW-35 | P1: Descanso | Specify | Verified |

**Coverage:** 24 total

---

## Success Criteria

- [ ] Cada série é uma linha com Série, Anterior, KG, Reps e a marca
- [ ] Nenhum botão "+" ou "−" na carga
- [ ] O vídeo é o primeiro elemento do cartão e o descanso tem "+15 s"
