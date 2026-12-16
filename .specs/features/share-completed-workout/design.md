# share-completed-workout Design

**Spec**: `.specs/features/share-completed-workout/spec.md`
**Status**: Aprovado

---

## Diagnóstico

| Pergunta | Resposta no código |
| -------- | ------------------ |
| Onde o treino é concluído | `concludeExercise` (`features/training/draft-store.ts:317`). O último exercício pede confirmação antes de gravar |
| Como o app sabe que concluiu | No aparelho, `selectWorkoutConcluded` (`draft-store.ts:294`). No histórico, `isDone` (`features/diary/domain/done-dates.ts:12`), que aceita o `completed` permanente do servidor |
| Onde aparece "Treino concluído" | `app/training/[date].tsx:123`, só quando o servidor confirmou todos os registros |
| Onde os dados ficam | Rascunhos e fila em SQLite. Cópias de leitura em `response_cache` (`exercises:{data}`, `executions:{agendamento}`, `cycle-trainings`, `calendar:{mês}`) |
| Histórico | `diario/[date]` junta o treino do dia, os registros e os rascunhos (`use-day-detail.ts`). Um dia concluído guarda os exercícios que tinha |

**Lacuna contornada:** sem internet a tela "Treino concluído" não aparece. O compartilhamento fica no dia do Diário, que já vale com envio pendente (SHARE-10).

## Mapa dos dados

| Informação pedida | Existe? | Fonte | Na arte |
| ----------------- | ------- | ----- | ------- |
| Nome do aluno | Sim | Sessão (`user.name`, pode vir vazio) | Primeiro nome, ocultável |
| Data | Sim | Data do agendamento | Sim |
| Nome do treino | Sim | `training_type` do dia | Sim |
| Quantidade de exercícios | Sim | Exercícios do dia | Sim |
| Séries concluídas | Parcial | Séries marcadas (`sets_completed`). Marcar é opcional | Só quando todo exercício tem marca |
| Grupos musculares | Parcial | `category`, que também traz "alongamento", "cardio" e afins | Sim, sem essas (`NOT_MUSCLES`) |
| Cargas que subiram | Sim | Carga do dia contra `last_session_weight`, anterior à data | Quantidade, nunca o peso |
| Treino na semana | Sim | Calendário do mês | Posição na semana |
| Duração | **Não** no app. Sim na atividade do relógio | `duration` de `raw-data` | Só com relógio |
| Calorias | Só do relógio | `calories` de `raw-data` | Só com relógio |
| Zona | Só do relógio, da sessão inteira | `intensity_zone` do calendário | Só com relógio |
| Volume total | **Não** | Faltam as repetições feitas | Fora |
| Frase de conquista | Novo | Lista fixa no app | Modelo Conquista |

### Dados do relógio

O servidor guarda por atividade: data, esporte, duração, calorias, FC média, FC máxima e Garmin ou Polar. Não há tempo por zona. Sem mudança no servidor:

- Duração, calorias e esporte vêm de `GET /health-data/raw-data`. Zero quer dizer que não há o dado.
- A zona vem do calendário do mês, que já a calcula. Só é usada quando a FC média e a máxima do dia são as da atividade escolhida, para não mostrar a zona de outro esporte nem repetir a conta no app.
- Vale a atividade de musculação da data (`strength_training` no Garmin, `STRENGTH_TRAINING` no Polar, a confirmar com atividades reais). Com mais de uma, a mais longa.
- O relógio pode não ter sincronizado. A tela de compartilhar usa a sincronização que o app já faz ao abrir, e na fase 2 oferece buscar de novo.

## Experiência

```mermaid
graph LR
    D[Diário, dia com todos os exercícios] -->|Compartilhar treino| E[Pré-visualização]
    E --> F[Modelo, formato, nome, relógio, frase]
    F -->|Compartilhar| G[Folha do aparelho]
    F -->|Salvar imagem| H[Galeria]
```

Decisões e base:

- A arte aparece já pronta, no modelo Conquista em Stories: 2 toques até a folha de compartilhamento.
- "Compartilhar treino" é um botão com contorno abaixo de "Abrir treino" (variante `secondary`, nova no `Button`). Sem todos os exercícios, uma linha diz o motivo.
- Com o relógio na arte, os números do treino caem para os dois que mais destacam, para não amontoar.
- "Compartilhar" é a única ação primária, fixa no rodapé. "Salvar imagem" é secundária (um primário por tela, design system, seção 14).
- Com fonte grande, as ações descem para a rolagem, para não cobrir a arte.
- A troca de modelo e formato usa o `SegmentedControl` que o app já tem, com alvos de 44 pt (HIG, Buttons. Material 3, Touch targets).
- O app nunca diz "Compartilhado": `shareAsync` não informa se o aluno enviou ou cancelou.

## Três modelos

| Modelo | Ideia | Por quê |
| ------ | ----- | ------- |
| A. Performance | Fundo noite, um número grande, os outros em blocos, corte azul e as três barras do "E" | "O número primeiro" (design system, seção 2). É o que mais informa |
| B. Conquista (padrão) | Azul Elétrico, anel fechado em ciano, frase curta, faixa noite com a marca | Fala de disciplina e é o mais reconhecível num feed. O anel é o de progresso do design system |
| C. Minimalista | Branco, muito respiro, nome do treino e até três números | Para quem não quer parecer propaganda. Mostra o logo de fundo claro |

- Cores só dos tokens e logo oficial na versão certa para cada fundo. A marca nunca é recriada com fonte.
- Desenhos próprios, sem mapa, traçado, cor ou layout do Strava.
- O Stories deixa livres cerca de 9% em cima e 11% embaixo.

---

## Arquitetura proposta

```mermaid
graph TD
    R[rotas compartilhar/date] --> H[useShareData]
    H --> Q[hooks do Diário e do Treino, já existentes]
    H --> M[domain/share-data: ShareData]
    M --> P[ShareComposer]
    P --> A[ShareArt: 3 modelos]
    P --> X[export.ts: capturar, compartilhar, salvar]
```

| Parte | Local | Estado |
| ----- | ----- | ------ |
| Tipos, textos e regras do que mostrar | `features/share/domain/share-data.ts` | No protótipo, será reaproveitado |
| Arte (3 modelos) | `features/share/components/art/` | No protótipo, será reaproveitado |
| Tela (modelo, formato, nome, ações) | `features/share/components/share-composer.tsx` | No protótipo. As ações chegam por propriedade |
| Montagem dos dados reais | `features/share/use-share-data.ts` | A fazer. Só junta leituras existentes, sem endpoint novo |
| Geração e envio | `features/share/export.ts` | A fazer |
| Rota | `app/compartilhar/[date].tsx` | A fazer. O parâmetro é só a data |

**Geração da imagem:** a arte é desenhada em 360 unidades de largura e tudo é multiplicado por `unit`. Na exportação, uma cópia fora da tela é desenhada no tamanho final (`1080 / PixelRatio` pontos) e capturada, sem ampliar a prévia. Nada vai a servidor. O arquivo é temporário.

**Texto da arte:** não cresce com a fonte do aparelho, porque é imagem. `ArtText` é a única exceção nova no teste `large-font`, e o leitor de tela recebe a descrição (`describeArt`).

**Bibliotecas** (documentação do Expo SDK 58 consultada, nada instalado ainda):

| Biblioteca | Para | Expo Go | Ponto a conferir no aparelho |
| ---------- | ---- | ------- | ---------------------------- |
| `react-native-view-shot` | Capturar a arte em PNG | Incluída | Tamanho exato em pixels e captura do logo |
| `expo-sharing` | Folha de compartilhamento | Incluída | Nada |
| `expo-media-library` | Salvar na galeria, permissão só de escrita | Incluída | Gravar no Android dentro do Expo Go, e os textos de permissão no build |

Todas entram com `npx expo install`, depois da aprovação. Descartado: exportar pelo `react-native-svg`, que obrigaria a quebrar linhas à mão e arrisca as fontes.

---

## Riscos e limitações

| Ponto | Impacto | Tratamento |
| ----- | ------- | ---------- |
| Prints feitos no navegador (react-native-web) | Fonte, sombra e controles podem diferir no aparelho | Testar no Expo Go antes de aprovar |
| Captura de imagem não provada | A qualidade final só aparece na fase 2 | Primeira tarefa da fase 2, testada em Android e iPhone |
| Arquivo do logo com 600 px | Sobra para os 420 px usados em 1080 | Nenhum |
| Histórico offline | Só funciona para dias já abertos no aparelho | Dizer "Sem conexão" e não oferecer a arte incompleta |
| Zona calculada com o pico da própria sessão | Tende a ficar entre 3 e 4 | É a mesma do Diário. Melhorar exige mudar o servidor |
| Esporte do relógio com outro nome | O bloco não aparece | Conferir com atividades reais na fase 2 |
| Tela de 320 pt | "Performance" fica justo no seletor | Margem menor já aplicada. Conferir num aparelho pequeno |
| Treino sem marcar séries | Arte sem séries | Regra da especificação |
| Professor muda o treino antes da conclusão ser gravada | A arte mostra os exercícios atuais | Mesmo comportamento do Diário |

## Protótipo

- Entrada: Perfil, "Protótipo: compartilhar treino". Só existe em desenvolvimento (`__DEV__`).
- Rotas `prototipo-compartilhar` (um dia do Diário inventado) e `prototipo-arte`, com dados inventados. Compartilhar e salvar são simulados, com opção de simular falha.
- Não toca em API, banco, persistência nem no fluxo de conclusão.
- Na fase 2 saem as duas rotas, `prototype-entry.tsx`, `demo.ts` (se os testes não usarem) e a entrada do Perfil.
- Prints em `prints/`.

## Ideias de UX ainda fora do escopo

- Deslizar a prévia para trocar de modelo.
- Lembrar o último modelo escolhido.
- Foto do aluno como fundo, com permissão de câmera.
