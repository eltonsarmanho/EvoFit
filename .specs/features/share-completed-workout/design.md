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

## Arquitetura

```mermaid
graph TD
    D[Diário, dia] -->|dayConclusion| B[Botão]
    B --> R[compartilhar/date]
    R --> H[useShareDay]
    H --> Q[hooks do Diário, raw-data e relógios]
    H --> M[domain: day-share, watch, share-data]
    M --> P[ShareComposer]
    P --> A[ShareArt: 3 modelos]
    P --> X[export.ts: capturar, compartilhar, salvar]
```

| Parte | Local |
| ----- | ----- |
| Regra de concluído e montagem dos dados | `features/share/domain/day-share.ts` |
| Atividade do relógio | `features/share/domain/watch.ts`, `services/endpoints/activities.ts` |
| Textos e o que mostrar | `features/share/domain/share-data.ts` |
| Arte | `features/share/components/art/` |
| Tela | `features/share/components/share-composer.tsx`, `features/share/use-share-day.ts`, `app/compartilhar/[date].tsx` |
| Geração e envio | `features/share/export.ts` |

**Geração da imagem:** a arte é desenhada em 360 unidades de largura e tudo é multiplicado por `unit`. Uma cópia no tamanho final (`1080 / PixelRatio` pontos) fica sob a tela, invisível e fora do leitor de tela, e é capturada sem ampliar a prévia. Nada vai a servidor. O arquivo é temporário.

**Texto da arte:** não cresce com a fonte do aparelho, porque é imagem. `ArtText` é a única exceção nova no teste `large-font`, e o leitor de tela recebe a descrição (`describeArt`), que segue o que cada modelo desenha (`highlight` e `minimalNumbers` servem à arte e à descrição).

**Margens do Stories:** logo e nome ficam a pelo menos 58 unidades do topo e 71 do rodapé, dos 640 do desenho.

**Nome longo:** `byNameLength` escolhe o tamanho do título, da frase, do anel e do número grande em cinco faixas, até 255 caracteres. O nome quebra em linhas e nunca é cortado.

**Conferência da posição:** o Jest não calcula o desenho. Os 492 casos (modelo, formato, dados, relógio e nome de 5 a 255 caracteres) foram desenhados num navegador, sem sobreposição e sem nada fora da arte ou nas faixas cobertas. Essa medição não está no repositório, porque exigiria um navegador nas dependências. Quem mudar o desenho confere de novo, no navegador ou no aparelho.

**Nome:** a escolha de ocultar fica em `response_cache` (`share:show-name`), por aluno, e a tela espera a leitura antes de desenhar a arte.

**Busca do relógio:** `features/share/watch-search.ts` só responde "nenhum treino nesta data" quando os relógios conectados foram consultados e a leitura veio do servidor. Senão diz sem conexão, falha, conexão expirada ou sincronização em andamento.

**Bibliotecas** (versões do SDK 58, API lida nos pacotes instalados):

| Biblioteca | Para | Expo Go | Ponto a conferir no aparelho |
| ---------- | ---- | ------- | ---------------------------- |
| `react-native-view-shot` | Capturar a arte em PNG | Incluída | Tamanho exato em pixels e captura do logo |
| `expo-sharing` | Folha de compartilhamento | Incluída | Nada |
| `expo-media-library` | Salvar na galeria, permissão só de escrita | Incluída | Gravar no Android dentro do Expo Go, e os textos de permissão no build |

Permissão: o app só pede para "adicionar fotos" no iOS. O texto de leitura também é declarado, porque a Apple o exige quando a biblioteca vai no binário, mesmo sem pedir esse acesso. No Android não há leitura da galeria (`blockedPermissions`). Descartado: exportar pelo `react-native-svg`, que obrigaria a quebrar linhas à mão e arrisca as fontes.

---

## Riscos e limitações

| Ponto | Impacto | Tratamento |
| ----- | ------- | ---------- |
| Captura não testada em aparelho | A qualidade final e o logo na imagem precisam ser vistos | Testar em Android e iPhone antes do build. No iOS a captura usa `useRenderInContext` |
| Gravar na galeria dentro do Expo Go no Android | Pode ser recusado pelo Expo Go | Conferir num build |
| Arquivo do logo com 600 px | Sobra para os 420 px usados em 1080 | Nenhum |
| Histórico offline | Só funciona para dias já abertos no aparelho | Dizer "Sem conexão" e não oferecer a arte incompleta |
| Zona calculada com o pico da própria sessão | Tende a ficar entre 3 e 4 | É a mesma do Diário. Melhorar exige mudar o servidor |
| Esporte do relógio com outro nome | O bloco não aparece | Conferir com atividades reais na fase 2 |
| Tela de 320 pt | "Performance" fica justo no seletor | Margem menor já aplicada. Conferir num aparelho pequeno |
| Treino sem marcar séries | Arte sem séries | Regra da especificação |
| Professor muda o treino antes da conclusão ser gravada | A arte mostra os exercícios atuais | Mesmo comportamento do Diário |

## Ideias de UX ainda fora do escopo

- Deslizar a prévia para trocar de modelo.
- Lembrar o último modelo escolhido.
- Foto do aluno como fundo, com permissão de câmera.
- Aceitar no Treino Livre a atividade do relógio de qualquer esporte (hoje só musculação).

## Foto do aluno e só o principal (SHARE-18, SHARE-27 a SHARE-40)

| Peça | Onde | O que faz |
| ---- | ---- | --------- |
| Corte do que passa | `headline` e `subtitle` em `domain/share-data.ts`, aplicado uma vez em `ShareArt` e `PhotoArt` | Nome até 40 caracteres, 3 grupos ou atividades. Os grupos vêm ordenados por número de exercícios |
| Regras da foto | `domain/photo.ts` | Enquadramento, carimbo, o que cada estilo desenha e diz |
| Câmera e galeria | `photo-source.ts` | `expo-image-picker`, sem EXIF. Só apaga arquivo dentro do cache do app |
| Estado | `use-student-photo.ts` | Só em memória. Apaga a cópia ao trocar, remover e sair |
| Arte | `components/art/photo/` | Quatro estilos em `react-native-svg` e `Image` do React Native |
| Tela | `photo-panel.tsx` e `photo-stage.tsx` | Vazio, controles e gestos pelo sistema de toque do React Native, sem biblioteca nova |

- A imagem exportada é a mesma cópia escondida em 1080 px, agora com a foto. Ela é desenhada de novo, sem os dados do arquivo original
- Permissão: só a câmera pede. A galeria usa o seletor do sistema. `microphonePermission: false` tira o microfone do build
- Riscos a conferir no aparelho: a foto e o `TextPath` do carimbo na captura, foto muito grande na memória do Android, a câmera fechar o app num Android com pouca memória (o retorno não é recuperado)
- Acessibilidade: aproximar por botão e mover por ações do leitor de tela. Mover a foto sem arrastar e sem leitor de tela não tem botão (WCAG 2.5.7), registrado como resíduo

### Ajustes da verificação da foto

- O tamanho do nome conta a largura, não os caracteres: maiúscula, "m" e "w" valem 1,4.
- A mensagem de salvar ou compartilhar guarda de qual imagem falou e some quando a imagem muda.
- As imagens exportadas saem do cache: ao salvar, na hora. Ao compartilhar, quando a foto muda ou sai e quando a tela é fechada, porque o outro app pode ainda estar lendo o arquivo.
- Na "Moldura" em Stories a janela da foto tem 330 de altura, para caber a frase, os números e o nome.
- Com fonte acima de 1,15, os quatro estilos ficam em duas linhas (`SegmentedControl` com `grid`).
