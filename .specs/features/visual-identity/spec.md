# visual-identity Specification

**Status: aprovada em 2026-12-11** (pedido do responsável: aplicar o design system v1.1, só cores, tipografia e logo, sem mudar componentes). Muda só o app. As telas do pacote são ideias e não são implementadas. O design system e os arquivos de marca ficam em `design/`.

## Problem Statement

O app usa uma paleta e uma tipografia provisórias (azul `#2563EB`, fonte do sistema). O responsável entregou o design system EvoFit v1.1 e o logo oficial EvoFit Nexus. O app deve adotar as cores, a tipografia e o logo, sem mudar nenhum componente nem fluxo.

## Goals

- [ ] Cores, tema claro e escuro, como os tokens semânticos do design system (seção 6.2)
- [ ] Exo 2 nos títulos e Inter no texto, na escala mobile (seção 7)
- [ ] Logo no login, no Início, na abertura (splash) e no ícone do app

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Componentes novos do design system (TopBar com sino e avatar, WorkoutCard, ProgressRing, MetricCard, AISuggestion, EmptyState) | O responsável pediu para não mudar componentes. As telas do pacote são ideias |
| Mudar espaçamento, cantos, sombras e ícones | O pedido é só cor, tipografia e logo. Fica como melhoria opcional |
| Navegação inferior com Ciclo e pílula | É mudança de componente e de destinos |
| Texto da interface (voz do design system, seção 3) | É conteúdo, não design visual |
| Telas desktop e de administrador | O app é só do aluno e só mobile |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Nomes dos tokens | O app mantém os nomes (`background`, `surface`, `text`...) e recebe os valores do design system (`bg`, `surface`, `ink`...) | Nenhum componente muda | y |
| `onPrimary` no tema escuro | Branco, como o design system. Sobre o verde `success` do tema escuro entra `onSuccess` (`#0A0D1F`) | Branco sobre `#34D399` dá 1,9:1 e viola o 4,5:1 | y |
| `primary` como texto ou marca sobre cartão | Texto e marcas sobre cartão usam `link` (`#7C88FF` no escuro). `primary` fica em fundos e botões | O design system admite 2,9:1 de `primary` sobre `surface` no escuro e manda não usar sozinho ([seção 6.3](../../../design/EvoFit-design-system.md)) | y |
| Verde `success` do tema claro | `#04744F` em vez de `#047857` | O verde do design system dá 4,48:1 sobre `surfaceMuted` e o app exige 4,5:1 (HARD-08). A diferença não se vê | y |
| Cores das zonas de esforço | Mantidas, só `zone2` do tema claro vai a `#15803D` para ter 3:1 sobre o novo cartão | O design system não define cores de zona | y |
| Linha da carga crônica e do volume nos gráficos | `primaryAccent` vira o ciano `ai` (`#22D3EE` e `#0E7490`), e a série `primary` vira `link` | Ciano é a cor da evolução (seção 6.3) | y |
| Fontes | Exo 2 700 e Inter 400, 500 e 600, pelos pacotes `@expo-google-fonts`, importados por arquivo para empacotar só esses quatro | Um peso é um arquivo de fonte. `fontWeight` com fonte própria engrossa duas vezes no Android | y |
| Escala | `title` 28/34, `heading` 20/26 (Exo 2), `body` 16/24 (Inter), `caption` 12/16 (Inter 500) | Escala mobile da seção 7. Inter não diminui no mobile | y |
| Fonte que falha | O app abre com a fonte do sistema, sem travar | Um erro de fonte não pode impedir o treino | y |
| Qual logo | Tema escuro: branco e azul. Tema claro: escuro e azul. Login e abertura: com "NEXUS". Cabeçalho do Início: só as letras "EVOFIT" (112 por 24 pt, o mínimo de tela do design system) | A 24 pt o "NEXUS" não se lê. O design system manda não usar o azul original sobre `noite` em tamanho pequeno, por isso o cabeçalho usa a versão `azul-vivo` do pacote de marca | y |
| Fundo dos arquivos | Os PNG do logo vêm com fundo preto e branco. O app usa cópias com fundo transparente, geradas do original (`assets/brand`) | Sobre `noite` e `grafite` um retângulo preto apareceria | y |
| Ícone do app | O ícone preto fornecido (logo com NEXUS). No Android a imagem de primeiro plano é o logo na área segura de 66% sobre `noite` | Arquivos entregues pelo responsável | y |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Cores do design system ⭐ MVP

**User Story**: As a aluno, I want ver o app com as cores da marca EvoFit so that ele pareça o mesmo produto do site.

**Acceptance Criteria**:

1. The system SHALL usar para cada token de cor do app os valores do design system v1.1 nos temas escuro e claro (fundo, cartão, linha, linha forte, texto, texto secundário, `primary`, `link`, `onPrimary`, aviso, erro e ciano), e os dois temas SHALL ter os mesmos nomes.  <!-- BRAND-01 -->
2. The system SHALL manter todos os pares de cor usados nas telas com 4,5:1 para texto e 3:1 para marcas e contornos, nos dois temas (HARD-08), usando `link` e `onSuccess` onde o valor do design system não alcança.  <!-- BRAND-06 -->

**Independent Test**: abrir o app no tema escuro e ver o fundo `#0A0D1F`, os cartões `#1B1F33` e o botão principal azul `#3D4FFF`.

### P1: Tipografia Exo 2 e Inter ⭐ MVP

**User Story**: As a aluno, I want ler títulos em Exo 2 e o texto em Inter so that a leitura siga a marca.

**Acceptance Criteria**:

1. The system SHALL escrever títulos em Exo 2 700 (28/34 e 20/26) e o texto em Inter (16/24 em 400, legenda 12/16 em 500, destaque em 600), sem usar `fontWeight` em nenhum estilo.  <!-- BRAND-02 -->
2. WHILE as fontes carregam THEN the system SHALL manter a abertura e não mostrar tela, e WHEN uma fonte falha THEN the system SHALL abrir o app com a fonte do sistema. O app SHALL empacotar só os quatro arquivos usados.  <!-- BRAND-03 -->

**Independent Test**: abrir o Início e ver "Olá, <nome>" em Exo 2 e o resto em Inter.

### P1: Logo ⭐ MVP

**User Story**: As a aluno, I want ver o logo da EvoFit so that eu reconheça o app.

**Acceptance Criteria**:

1. The system SHALL mostrar o logo com "NEXUS" no topo do login e as letras "EVOFIT", com 24 pt de altura e alinhadas à esquerda, no topo do Início, cada um na versão do tema (branco e azul no escuro, escuro e azul no claro), com o nome "EvoFit" para o leitor de tela.  <!-- BRAND-04 -->
2. The system SHALL usar o logo na abertura (fundo `noite` no escuro e branco no claro), no ícone do app e no primeiro plano do ícone adaptável do Android sobre `noite`.  <!-- BRAND-05 -->

**Independent Test**: abrir o login nos dois temas e ver o logo na versão certa e sem retângulo ao redor.

---

## Edge Cases

- WHEN o aluno troca o tema do aparelho com o app aberto THEN the system SHALL trocar o logo junto com as cores.
- WHEN o texto do aparelho está em 200% THEN the system SHALL manter a leitura (as alturas de linha crescem com a fonte).
- WHEN a imagem do logo não carrega THEN the system SHALL mostrar o nome "EvoFit" ao leitor de tela e nada quebra.

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | N/A because: não há entrada nova |
| Failure / partial-failure states | BRAND-03: fonte que falha não trava |
| Idempotency / retry | N/A because: não há chamada nova |
| Auth boundaries | N/A because: mesmas rotas e sessão |
| Concurrency / ordering | N/A because: sem estado novo |
| Data lifecycle | N/A because: nada é salvo |
| Observability | N/A because: o app não tem coleta de métricas |
| External-dependency failure | BRAND-03: o pacote de fonte é local, sem rede |
| State-transition integrity | N/A because: sem transição nova |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| BRAND-01 | P1: Cores do design system | Specify | Implemented |
| BRAND-06 | P1: Cores do design system | Specify | Implemented |
| BRAND-02 | P1: Tipografia Exo 2 e Inter | Specify | Implemented |
| BRAND-03 | P1: Tipografia Exo 2 e Inter | Specify | Implemented |
| BRAND-04 | P1: Logo | Specify | Implemented |
| BRAND-05 | P1: Logo | Specify | Implemented |
