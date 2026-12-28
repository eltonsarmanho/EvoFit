# Relatório de evolução do aluno no app

Status: aprovada em 2026-12-27. Protótipo aprovado em 2026-12-27, com a entrada na aba Perfil.

## Problem Statement

O backend já gera o PDF de evolução do aluno (`GET /student/report`, só com o token, sem IA), mas o app não oferece o documento. O aluno precisa gerar, abrir e guardar o próprio relatório pelo celular.

## Goals

- [ ] O aluno gera o PDF do período que quiser a partir do Perfil.
- [ ] O aluno abre, salva ou envia o arquivo pelos recursos do sistema.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Relatório do professor (parecer) | Só o site, só o professor |
| Orientações da revisão do professor no PDF do app | A rota não as inclui hoje, mudança no backend |
| Ajuste do PDF de período sem treinos ("Próximos passos" vazio) | Mudança no backend |
| Leitor de PDF dentro do app | O sistema já abre PDF |
| Histórico de relatórios gerados | O servidor não guarda o documento |
| Entrada na aba Evolução | O responsável escolheu o Perfil |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Períodos | 30, 45, 60 e 90 dias, 30 marcado | Pedido do responsável, o serviço aceita de 7 a 365 | y |
| Tamanhos | Resumido (`compacto`), marcado, e Completo (`completo`) | Protótipo aprovado | y |
| Botões com o relatório pronto | iOS: "Abrir ou salvar" (folha do sistema). Android: "Abrir" e "Salvar ou enviar" | A folha de compartilhar do Android não abre o arquivo para leitura | y |
| Pacote novo | `expo-intent-launcher`, só para "Abrir" no Android | Pacote do próprio Expo, entra no build 1.0.8 ainda não gerado | y |
| Quantidade de páginas, que o protótipo mostrava | Não é exibida | O app não a conhece sem ler o PDF por dentro | y |
| Arquivo no aparelho | Fica na área temporária e é apagado ao sair da tela ou gerar outro | O PDF tem dados pessoais de treino e coração | y |
| Tempo limite | 60 segundos | O PDF é montado na hora do pedido | y |

**Open questions:** none, all logged above.

---

## User Stories

### P1: Gerar e abrir o relatório ⭐ MVP

**User Story**: As a student, I want to generate my evolution report so that I can read it and keep it.

**Why P1**: É a funcionalidade inteira.

**Acceptance Criteria**:

1. The Perfil tab SHALL show the row "Relatório de evolução", with the text "Gerar PDF dos seus treinos", right below the personal data. <!-- REL-01 -->
2. WHEN the student taps that row THEN the app SHALL open the screen "Relatório" with the periods "30 dias", "45 dias", "60 dias", "90 dias" (30 selected) and the sizes "Resumido" (selected) and "Completo". <!-- REL-02 -->
3. WHEN the student taps "Gerar relatório" THEN the app SHALL request `GET /student/report` once, with `days` and `report_type` of the selection and the student's token. <!-- REL-03 -->
4. WHILE the request runs the app SHALL show "Preparando seu relatório…" with the action "Cancelar". <!-- REL-04 -->
5. WHEN the student taps "Cancelar" or leaves the screen during the request THEN the app SHALL abort it and discard any answer. <!-- REL-05 -->
6. WHEN the PDF arrives THEN the app SHALL show "Relatório pronto" with the period dates, the size and the file name of the server, announced to the screen reader. <!-- REL-06 -->
7. WHERE the device runs iOS, WHEN the student taps "Abrir ou salvar" THEN the app SHALL hand the PDF to the system share sheet. <!-- REL-07 -->
8. WHERE the device runs Android, WHEN the student taps "Abrir" THEN the app SHALL open the PDF in a viewer of the device, with read access to that file only. <!-- REL-08 -->
9. WHERE the device runs Android, WHEN the student taps "Salvar ou enviar" THEN the app SHALL hand the PDF to the system share sheet. <!-- REL-09 -->
10. IF the device has no app that opens PDF or the system refuses the action THEN the app SHALL show "Não foi possível abrir o PDF. Tente salvar ou enviar o arquivo." on Android and "Não foi possível abrir o PDF." on iOS. <!-- REL-10 -->
11. WHEN the student taps "Mudar período ou tamanho" THEN the app SHALL return to the selection, keeping the last choice. <!-- REL-11 -->

**Independent Test**: No aparelho, gerar os dois tamanhos, abrir e salvar o arquivo.

---

## Edge Cases

- WHILE the device is offline the app SHALL keep "Gerar relatório" disabled and show "Sem conexão. Para gerar o relatório, conecte-se à internet." <!-- REL-12 -->
- IF the request fails, takes more than 60 seconds or answers something that is not a PDF THEN the app SHALL show "Não foi possível gerar o relatório." with "Tentar de novo". <!-- REL-13 -->
- WHEN the student leaves the screen, generates another report or signs out THEN the app SHALL delete the previous PDF from the device cache. <!-- REL-14 -->
- The app SHALL NOT write the PDF, its address or the token to logs, route params, SQLite or a persisted cache. <!-- REL-15 -->
- WHILE the system font is large the app SHALL stack the period options without cutting text. <!-- REL-16 -->
- IF another student signs in before the answer arrives THEN the app SHALL discard the PDF. <!-- REL-17 -->

---

## Implicit-requirement dimensions

Entrada: só as opções da tela. Falha: REL-10, REL-13. Repetição: um pedido por vez (REL-03, REL-04). Acesso: o token define o aluno (REL-03, REL-17). Concorrência: REL-05. Ciclo de vida: REL-14, REL-15. Serviço externo: REL-13. Observabilidade: N/A, o app não registra eventos. Transições: seleção, gerando, pronto, erro.

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| REL-01 | P1: Gerar e abrir o relatório | Execute | Implementing |
| REL-02 | P1: Gerar e abrir o relatório | Execute | Implementing |
| REL-03 | P1: Gerar e abrir o relatório | Execute | Implementing |
| REL-04 | P1: Gerar e abrir o relatório | Execute | Implementing |
| REL-05 | P1: Gerar e abrir o relatório | Execute | Implementing |
| REL-06 | P1: Gerar e abrir o relatório | Execute | Implementing |
| REL-07 | P1: Gerar e abrir o relatório | Execute | Implementing |
| REL-08 | P1: Gerar e abrir o relatório | Execute | Implementing |
| REL-09 | P1: Gerar e abrir o relatório | Execute | Implementing |
| REL-10 | P1: Gerar e abrir o relatório | Execute | Implementing |
| REL-11 | P1: Gerar e abrir o relatório | Execute | Implementing |
| REL-12 | Edge cases | Execute | Implementing |
| REL-13 | Edge cases | Execute | Implementing |
| REL-14 | Edge cases | Execute | Implementing |
| REL-15 | Edge cases | Execute | Implementing |
| REL-16 | Edge cases | Execute | Implementing |
| REL-17 | Edge cases | Execute | Implementing |

## Success Criteria

- [ ] O aluno sai do Perfil e abre o PDF em até quatro toques.
- [ ] Nenhum PDF fica no aparelho pela área temporária do app depois de sair da tela.
