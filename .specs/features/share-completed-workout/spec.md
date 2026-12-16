# share-completed-workout Specification

**Status: aprovada em 2026-12-16 (protótipo e modelos com relógio).** Muda só o app.

## Problem Statement

O aluno conclui um treino e não tem como mostrá-lo. O app já guarda o que foi feito, mas não o transforma em algo que dê orgulho de publicar.

## Goals

- [ ] Transformar um treino concluído numa arte da marca EvoFit, em 1080 × 1920 ou 1080 × 1080
- [ ] Compartilhar e salvar a arte pelos recursos do próprio aparelho, sem servidor
- [ ] Mostrar só o que o aluno fez, nunca uma estimativa

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Volume total movimentado | O app não registra repetições feitas, só as planejadas |
| Publicar direto numa rede social | Nada é publicado sem o aluno escolher no aparelho |
| Foto do aluno ou da câmera no fundo | Não foi pedido, traz permissão de câmera e mais privacidade a tratar |
| Carga levantada, batimentos (FC), composição corporal | Dado sensível ou pessoal demais para uma publicação |
| Link ou QR code na arte | Não há página pública do app para apontar |
| Vídeo ou animação | A arte é uma imagem parada |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Duração do treino | Só quando há atividade do relógio na data. Sem relógio não aparece, nem no Treino Livre | Pedido do responsável | y |
| Dados do relógio na arte | Só tempo, calorias e zona. Sem FC média e máxima e sem o nome ou a marca do relógio | Pedido do responsável | y |
| Exibição do relógio | Ligada quando há dados, com "Mostrar dados do relógio" para desligar | Calorias e zona são dados de saúde numa publicação | y |
| Qual atividade vale | Só atividade de musculação da data. Com mais de uma, a mais longa | Uma corrida do mesmo dia não pode entrar no treino. O nome do esporte precisa ser conferido numa atividade real | y |
| Zona | A mesma do Diário: FC média sobre a máxima da própria atividade | Não há tempo por zona nem a FC máxima do aluno | y |
| Séries | Soma das séries marcadas, só quando todo exercício concluído tem ao menos uma marcada. Senão a arte não fala de séries | Dá para concluir um exercício sem marcar série, e o total ficaria menor que o real | y |
| Volume total | Fora | Carga × repetição planejada é estimativa | y |
| Cargas que subiram | Quantidade de exercícios cuja maior carga passou a da sessão anterior do ciclo. Zero não aparece | O servidor já informa a carga anterior à data do treino, também no histórico | y |
| Treinos na semana | Posição do treino na semana de domingo a sábado, contando os concluídos até a data dele | Mesma semana da Início | y |
| Grupos musculares | Categorias distintas dos exercícios, até 4 e depois "+N" | A categoria vem do servidor e pode faltar | y |
| Nome do aluno | Só o primeiro nome, com opção de ocultar. A escolha fica no aparelho | Pedido do responsável | y |
| Modelos | Conquista (padrão), Performance e Minimalista | Pedido do responsável | y |
| Frases | As iniciais mais as de rede social ("Treino pago.", "Hoje foi pela disciplina."), em até 34 caracteres, com "Trocar frase" | Pedido do responsável. O limite mantém a frase dentro da arte | y |
| Tema da arte | Cada modelo tem cores próprias e não muda com o tema do aparelho | A imagem publicada é a mesma para quem vê | y |
| Formatos | Stories 9:16 (serve ao Status do WhatsApp) e Feed 1:1 | Os três tamanhos pedidos cabem em dois desenhos | y |
| Onde oferecer | Só no dia do Diário, abaixo de "Abrir treino" | Pedido do responsável. A tela "Treino concluído" não muda | y |
| Quando oferecer | Todos os exercícios concluídos, sem exigir todas as séries, mesmo com envio pendente | Pedido do responsável e regra do Diário | y |
| Margens do Stories | Conteúdo fora dos 9% de cima e 11% de baixo | A rede cobre essas faixas com nome e campo de resposta. Conferir no aparelho | y |

**Open questions:** none - all resolved or logged above. O responsável aprovou os padrões junto com os modelos.

---

## User Stories

### P1: Compartilhar pelo Diário ⭐ MVP

**User Story**: As a aluno, I want compartilhar um treino concluído so that eu mostre minha constância.

**Acceptance Criteria**:

1. WHILE todos os exercícios do dia estão concluídos the system SHALL oferecer "Compartilhar treino" abaixo de "Abrir treino" no dia do Diário.  <!-- SHARE-01 -->
2. The system SHALL considerar o treino concluído mesmo com séries sem marcar.  <!-- SHARE-02 -->
3. WHEN o aluno toca em "Compartilhar treino" THEN the system SHALL mostrar a pré-visualização da arte antes de qualquer envio.  <!-- SHARE-03 -->
4. The system SHALL oferecer os modelos "Conquista", "Performance" e "Minimalista" nos formatos "Stories" e "Feed".  <!-- SHARE-04 -->
5. WHEN o aluno toca em "Compartilhar" THEN the system SHALL gerar um PNG de 1080 × 1920 no Stories ou 1080 × 1080 no Feed e abrir a folha de compartilhamento do aparelho.  <!-- SHARE-05 -->
6. WHILE a imagem está sendo gerada the system SHALL mostrar "Gerando imagem…" (ou "Salvando…", ao salvar) e impedir um segundo toque.  <!-- SHARE-06 -->
7. IF a geração ou o compartilhamento falha THEN the system SHALL mostrar o erro e o botão "Tentar de novo".  <!-- SHARE-07 -->
8. WHEN a pré-visualização abre THEN the system SHALL começar no modelo "Conquista" em "Stories".  <!-- SHARE-08 -->
9. IF falta algum exercício do dia THEN the system SHALL não oferecer "Compartilhar treino".  <!-- SHARE-09 -->
10. WHILE o aparelho está sem internet e tem os dados do dia guardados the system SHALL gerar a arte com eles.  <!-- SHARE-10 -->

**Independent Test**: abrir no Diário um dia concluído, trocar de modelo e enviar para um contato.

### P1: Dados do relógio ⭐ MVP

**User Story**: As a aluno com relógio, I want mostrar o esforço do treino so that a arte destaque o que fiz.

**Acceptance Criteria**:

1. WHERE há atividade de musculação do relógio na data the system SHALL mostrar os minutos, as kcal e a zona, sem o nome do relógio.  <!-- SHARE-21 -->
2. IF a atividade não tem frequência cardíaca THEN the system SHALL mostrar minutos e kcal sem zona.  <!-- SHARE-22 -->
3. WHEN o aluno desliga "Mostrar dados do relógio" THEN the system SHALL tirar o bloco da arte e da imagem gerada.  <!-- SHARE-23 -->
4. IF não há atividade de musculação na data THEN the system SHALL não mostrar duração, calorias nem zona.  <!-- SHARE-24 -->
5. WHEN há mais de uma atividade de musculação na data THEN the system SHALL usar a mais longa.  <!-- SHARE-25 -->
6. WHILE há relógio conectado e a data não tem atividade de musculação the system SHALL oferecer "Buscar dados do relógio", que sincroniza e atualiza a arte, e, quando nada chegar, dizer o motivo (sem conexão, falha na busca, conexão expirada, sincronização em andamento ou nenhum treino nesta data).  <!-- SHARE-26 -->

### P1: Privacidade e dados reais ⭐ MVP

**User Story**: As a aluno, I want decidir o que aparece so that nada pessoal saia sem eu ver.

**Acceptance Criteria**:

1. WHEN o aluno desliga "Mostrar meu nome" THEN the system SHALL tirar o nome da arte e da imagem gerada, e lembrar a escolha deste aluno no aparelho.  <!-- SHARE-11 -->
2. The system SHALL mostrar no máximo o primeiro nome.  <!-- SHARE-12 -->
3. IF um dado não existe THEN the system SHALL omitir o bloco dele, sem zero, traço ou estimativa.  <!-- SHARE-13 -->
4. The system SHALL mostrar a logomarca oficial EvoFit em todo modelo e formato.  <!-- SHARE-14 -->
5. The system SHALL nunca mostrar carga, esforço percebido, observação, batimentos por minuto ou composição corporal.  <!-- SHARE-15 -->

### P2: Salvar na galeria

**User Story**: As a aluno, I want salvar a arte so that eu publique quando quiser.

**Acceptance Criteria**:

1. WHEN o aluno toca em "Salvar imagem" e permite o acesso THEN the system SHALL gravar o PNG na galeria e dizer "Imagem salva.".  <!-- SHARE-16 -->
2. IF o acesso à galeria é negado THEN the system SHALL explicar como liberar e manter o compartilhamento disponível.  <!-- SHARE-17 -->

---

## Edge Cases

- WHEN o nome do treino é longo THEN the system SHALL quebrar em linhas e manter todos os blocos dentro da arte, até os 255 caracteres que o servidor aceita.  <!-- SHARE-18 -->
- The system SHALL manter o texto da arte no mesmo tamanho com a fonte do aparelho grande, e descrever para o leitor de tela o que o modelo e o formato mostrados desenham.  <!-- SHARE-19 -->
- WHEN o treino é livre THEN the system SHALL mostrar, nos três modelos, os nomes das atividades em português no lugar de exercícios e séries.  <!-- SHARE-20 -->

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| SHARE-01 | P1: Compartilhar pelo Diário | Execute | Implemented |
| SHARE-02 | P1: Compartilhar pelo Diário | Execute | Implemented |
| SHARE-03 | P1: Compartilhar pelo Diário | Execute | Implemented |
| SHARE-04 | P1: Compartilhar pelo Diário | Execute | Implemented |
| SHARE-05 | P1: Compartilhar pelo Diário | Execute | Implemented |
| SHARE-06 | P1: Compartilhar pelo Diário | Execute | Implemented |
| SHARE-07 | P1: Compartilhar pelo Diário | Execute | Implemented |
| SHARE-08 | P1: Compartilhar pelo Diário | Execute | Implemented |
| SHARE-09 | P1: Compartilhar pelo Diário | Execute | Implemented |
| SHARE-10 | P1: Compartilhar pelo Diário | Execute | Implemented |
| SHARE-11 | P1: Privacidade e dados reais | Execute | Implemented |
| SHARE-12 | P1: Privacidade e dados reais | Execute | Implemented |
| SHARE-13 | P1: Privacidade e dados reais | Execute | Implemented |
| SHARE-14 | P1: Privacidade e dados reais | Execute | Implemented |
| SHARE-15 | P1: Privacidade e dados reais | Execute | Implemented |
| SHARE-16 | P2: Salvar na galeria | Execute | Implemented |
| SHARE-17 | P2: Salvar na galeria | Execute | Implemented |
| SHARE-18 | Edge cases | Execute | Implemented |
| SHARE-19 | Edge cases | Execute | Implemented |
| SHARE-20 | Edge cases | Execute | Implemented |
| SHARE-21 | P1: Dados do relógio | Execute | Implemented |
| SHARE-22 | P1: Dados do relógio | Execute | Implemented |
| SHARE-23 | P1: Dados do relógio | Execute | Implemented |
| SHARE-24 | P1: Dados do relógio | Execute | Implemented |
| SHARE-25 | P1: Dados do relógio | Execute | Implemented |
| SHARE-26 | P1: Dados do relógio | Execute | Implemented |

**Coverage:** 26 total, todos em tarefas (`tasks.md`).

---

## Success Criteria

- [ ] Do dia no Diário à folha de compartilhamento em no máximo 2 toques
- [ ] A imagem sai nítida em 1080 px de largura num aparelho Android e num iPhone
