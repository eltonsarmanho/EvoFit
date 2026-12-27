# workout-ui-tweaks Specification

**Status: aprovada em 2026-12-26.** O protótipo navegável em `design/prototipos/app-fidedigno-mobile/` (apenas na máquina do responsável) foi aprovado em 2026-12-26.

## Problem Statement

Durante o treino o músculo trabalhado passa despercebido, o fim do descanso não se ouve e os botões "+15 s" e "Pular" parecem texto. No Esforço, o filtro de período controla os gráficos, mas fica escondido abaixo do primeiro.

## Goals

- [ ] O aluno identifica o músculo do exercício sem ler a prescrição
- [ ] O fim do descanso é percebido sem olhar para o celular
- [ ] O período do Esforço é o primeiro controle da visão

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Desenho do corpo ou legenda "Músculo trabalhado" na tela | Recusados pelo responsável |
| Som com o app fechado ou em segundo plano | Exige notificação local, sem decisão |
| Servidor, banco e API | Nada nesta feature depende deles |

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Bip com o celular no silencioso | Não toca, só vibra | Respeitar o modo silencioso (HIG, Playing audio) | s |
| Onde fica a escolha do bip | Guardada só no aparelho, por aluno | Não exige mudança no servidor | s |
| Música do aluno tocando | O bip toca por cima, sem parar a música | Uso comum na academia | s |
| Regras antigas alteradas | UXS-27 (período deixa de ficar atrás do botão) | Pedido do responsável | s |

**Open questions:** none - all resolved or logged above.

## User Stories

### P1: Músculo em destaque ⭐ MVP

**User Story**: As a aluno, I want ver o músculo em destaque no cartão so that eu saiba o que estou treinando.

**Acceptance Criteria**:

1. WHEN o exercício tem categoria THEN the system SHALL mostrar o nome da categoria numa pílula com borda na cor de link, abaixo da prescrição e alinhada à esquerda com o nome do exercício. <!-- WUI-01 -->
2. WHERE a categoria é "Alongamento" ou "Aquecimento" the system SHALL mostrar a pílula em cor neutra. <!-- WUI-02 -->
3. IF o exercício não tem categoria THEN the system SHALL omitir a pílula. <!-- WUI-03 -->
4. The system SHALL anunciar a pílula ao leitor de tela como "Músculo trabalhado: <categoria>", ou "Tipo: <categoria>" nas neutras. <!-- WUI-04 -->

**Independent Test**: abrir um treino com um exercício de peito, um alongamento e um sem categoria.

### P1: Descanso com bip e botões com moldura ⭐ MVP

**User Story**: As a aluno, I want ouvir o fim do descanso e tocar em botões claros so that eu não precise vigiar o celular.

**Acceptance Criteria**:

1. WHILE o descanso conta the system SHALL mostrar o tempo, "+15 s" e "Pular" na mesma linha, os dois botões com borda e altura mínima de 44 pt. <!-- WUI-05 -->
2. WHILE a fonte grande está ativa the system SHALL quebrar a linha do descanso sem cortar texto. <!-- WUI-06 -->
3. WHEN o descanso termina com o app aberto, até 2 s depois do instante previsto, e o bip está ligado THEN the system SHALL tocar o bip uma vez junto com a vibração. <!-- WUI-07 -->
4. IF o aluno toca "Pular" ou sai do exercício THEN the system SHALL não tocar o bip. <!-- WUI-08 -->
5. IF o som não puder ser tocado THEN the system SHALL manter a vibração e "Descanso concluído" sem mostrar erro. <!-- WUI-09 -->
6. The system SHALL oferecer no Perfil o interruptor "Bip ao fim do descanso", ligado por padrão. <!-- WUI-10 -->
7. WHEN o aluno sai da conta ou outro aluno entra no aparelho THEN the system SHALL manter as escolhas do bipe e do nome na arte de cada aluno e apagar os demais dados locais, como antes. <!-- WUI-16 -->

**Independent Test**: no aparelho, contar um descanso com o bip ligado, desligado e no silencioso.

### P1: Período primeiro no Esforço ⭐ MVP

**User Story**: As a aluno, I want escolher o período antes de ler os gráficos so that eu saiba a que intervalo eles se referem.

**Acceptance Criteria**:

1. WHEN "Esforço" abre THEN the system SHALL mostrar "7 dias", "30 dias" e "90 dias" como primeiro componente da visão, com 30 dias escolhido. <!-- WUI-11 -->
2. WHEN o aluno troca o período THEN the system SHALL atualizar o gráfico de esforço, a intensidade e as semanas. <!-- WUI-12 -->
3. The system SHALL manter intensidade e semanas atrás do botão "Ver intensidade e semanas", com "Mostrar menos". <!-- WUI-13 -->

**Independent Test**: abrir o Esforço, trocar o período e expandir os gráficos.

## Edge Cases

- WHEN a categoria é longa THEN the system SHALL quebrar o texto dentro da pílula. <!-- WUI-14 -->
- WHEN "+15 s" leva o descanso a 10 minutos THEN the system SHALL desabilitar o botão. <!-- WUI-15 -->
- Demais dimensões (autorização, concorrência, persistência remota) não se aplicam a esta feature.

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| WUI-01 | Músculo | Execute | Verified |
| WUI-02 | Músculo | Execute | Verified |
| WUI-03 | Músculo | Execute | Verified |
| WUI-04 | Músculo | Execute | Verified |
| WUI-05 | Descanso | Execute | Verified |
| WUI-06 | Descanso | Execute | Verified |
| WUI-07 | Descanso | Execute | Verified |
| WUI-08 | Descanso | Execute | Verified |
| WUI-09 | Descanso | Execute | Verified |
| WUI-10 | Descanso | Execute | Verified |
| WUI-11 | Esforço | Execute | Verified |
| WUI-12 | Esforço | Execute | Verified |
| WUI-13 | Esforço | Execute | Verified |
| WUI-14 | Bordas | Execute | Verified |
| WUI-15 | Bordas | Execute | Verified |
| WUI-16 | Descanso | Execute | Verified |

## Success Criteria

- [ ] Testes, typecheck e lint passam
- [x] Testado e aprovado pelo responsável no celular em 2026-12-26
