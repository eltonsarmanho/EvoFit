# EvoFit — Design System

> Especificação completa da identidade visual e da interface da EvoFit (app de treino com IA + site).
> Versão 1.1 · dezembro de 2026 · inclui as telas do aluno e do administrador, no desktop e no mobile (seção 18)

---

## Sumário

1. [Visão geral](#1-visão-geral)
2. [Objetivos e valores](#2-objetivos-e-valores)
3. [Conteúdo e voz](#3-conteúdo-e-voz)
4. [Logo](#4-logo)
5. [Ícone e símbolo](#5-ícone-e-símbolo)
6. [Cores](#6-cores)
7. [Tipografia](#7-tipografia)
8. [Espaçamento](#8-espaçamento)
9. [Cantos (radius)](#9-cantos-radius)
10. [Sombras](#10-sombras)
11. [Estados, foco e movimento](#11-estados-foco-e-movimento)
12. [Iconografia](#12-iconografia)
13. [Imagens](#13-imagens)
14. [Componentes](#14-componentes)
15. [Acessibilidade](#15-acessibilidade)
16. [Código](#16-código)
17. [Arquivos da marca](#17-arquivos-da-marca)
18. [Telas e layout mobile](#18-telas-e-layout-mobile)

---

## 1. Visão geral

A EvoFit é um app de treino com IA e um site que leva até ele. A ideia central da marca é **evolução contínua**: a fita do logo (o "VO") não tem começo nem fim e, no meio do caminho, troca de cor. O branco é o ponto de partida; o Azul Elétrico é o resultado do treino. As três barras do "E" são linhas de velocidade.

O sistema se organiza nas quatro partes de um design system:

| Parte | Onde está neste documento |
| --- | --- |
| Objetivos e valores | Seção 2 |
| Guia de estilo | Seções 3 a 13 |
| Biblioteca de componentes | Seção 14 |
| Código | Seção 16 |

**Temas:** Escuro (principal) e Claro (alternativo, para site, documentos e uso sob sol forte).
**Plataformas:** app mobile e site. O mesmo app roda em dois layouts: desktop (a partir de 761 px, com navegação lateral) e mobile (até 760 px, com barra superior e navegação inferior). Veja a seção 18.

---

## 2. Objetivos e valores

### Propósito

Ajudar qualquer pessoa a treinar com constância e **ver a própria evolução**, com uma IA que ajusta o plano ao que realmente aconteceu em cada treino.

### Objetivos do design system

1. **Consistência entre app e site** — o mesmo azul, a mesma voz e os mesmos componentes nos dois lugares.
2. **Velocidade** — telas novas montadas com peças prontas.
3. **Acessibilidade de base** — contraste conferido nos dois temas, foco visível, alvos de toque de 44 px.
4. **Uma fonte da verdade** — cores, fontes e espaçamentos vêm dos tokens; mudou o token, muda tudo.

### Valores → decisões de design

| Valor | Como aparece na interface |
| --- | --- |
| **Evolução contínua** | O ciano marca progresso (anéis, barras, variações). Toda tela mostra "onde você está" em relação à meta. |
| **Energia com precisão** | Exo 2 nos títulos, cortes retos, números grandes no estilo `metric`. Escuro como tema principal, azul elétrico como impulso. |
| **Inteligência que explica** | A IA tem voz visual própria (`AISuggestion`, selo IA) e sempre diz o porquê da sugestão. |
| **Honestidade** | Progresso medido, nada de promessa milagrosa; erros dizem o que fazer. |
| **Para todo mundo** | Linguagem simples, "você", contraste AA, nunca depender só da cor. |

### Princípios

- **Uma ação principal por tela.** Se tudo é azul, nada é importante.
- **O número primeiro.** Em telas de progresso, o dado vem antes do texto.
- **A IA sugere, a pessoa decide.** Toda recomendação pode ser recusada.
- **Escuro por padrão, claro quando ajuda.**

### Quem usa

- **Design:** telas do app e páginas do site.
- **Desenvolvimento:** tokens e componentes (seção 16).
- **Marketing e conteúdo:** peças, posts e textos com a voz da marca.

---

## 3. Conteúdo e voz

- Direta, motivadora, sem exagero. Frases curtas no imperativo: "Comece hoje", "Veja sua evolução", "Continuar treino".
- Fale de progresso medido, nunca de transformações milagrosas.
  - ✅ "Você levantou 12% a mais que no mês passado."
  - ❌ "Fique sarado em 7 dias!"
- Trate o usuário por **você**. A IA usa "nós" só quando age junto ("Ajustamos seu plano").
- Títulos em frase normal ("Treine com inteligência"), nunca tudo em maiúsculas — o logo já é a peça em caixa alta. Única exceção: o estilo `overline`.
- Números no formato brasileiro: `12.480 passos`, `78,4 kg`, `45 min`.
- Sem emoji na interface. Ponto de exclamação só em conquistas ("Meta batida!").
- Botões começam com verbo: "Iniciar treino", "Aplicar no treino", "Criar meu plano".
- Mensagens de erro dizem como corrigir: "Informe um valor entre 30 e 300."

---

## 4. Logo

O logo é lettering desenhado ("EVO" em fita branca que vira "FIT" em azul elétrico). **Nunca recrie as letras com uma fonte.**

### Orientações

- **Horizontal** (principal): cabeçalhos, banners, hero do site.
- **Vertical** (EVO em cima, FIT embaixo): lateral de site, stories, banners em pé, camisetas — quando a largura disponível for menor que a altura.
- Espaço quadrado ou pequeno: use o **ícone** (seção 5).

### Versões de cor (com degradê)

| Versão | Quando usar |
| --- | --- |
| `fundo-escuro` | **Principal.** Sobre `noite` ou `grafite`: hero, cabeçalho escuro, redes sociais. |
| `fundo-escuro-azul-vivo` | FIT mais luminoso, para fundos muito escuros ou telas pequenas. |
| `fundo-claro` | Sobre branco ou `branco-gelo` (EVO em `noite`, FIT azul). |
| `branco` | Sobre fotos escuras ou sobre `azul-eletrico`. |
| `azul` | Tudo em azul, sobre branco: camisetas, brindes, assinaturas. |
| `preto` | Tudo em `noite`: documentos e fundos claros onde o azul não cabe. |

**Versões planas (SVG, sem degradê):** só para bordado, vinil, carimbo, gravação a laser ou tamanhos muito pequenos.

### Área de proteção

Espaço livre em volta igual à **altura de uma barra do "E"** (≈ 1/4 da altura do logo). Nada de texto, borda ou foto encostando.

### Tamanho mínimo

| Meio | Mínimo |
| --- | --- |
| Tela | 24 px de altura (≈ 115 px de largura) |
| Cabeçalho do site | 32–40 px de altura (padrão: 36 px) |
| Impressão | 8 mm de altura |

Abaixo disso, use o ícone.

### Não faça

- Esticar ou achatar (sempre proporcional).
- Trocar as cores das duas partes.
- Usar a versão de fundo claro no escuro, ou o contrário.
- Aplicar sombra, contorno, brilho ou rotação.
- Usar o Azul Elétrico original sobre `noite` em tamanho pequeno (use `azul-vivo`).
- Recriar as letras com uma fonte.

---

## 5. Ícone e símbolo

O ícone é o **símbolo da fita**: o "VO" do logo isolado, com degradês e dobras.

| Arquivo | Uso |
| --- | --- |
| `evofit-icone-app-escuro` | **Principal**: app, favicon, perfil em redes. Símbolo original sobre `noite`. |
| `evofit-icone-app-azul` | Símbolo branco sobre `azul-eletrico`. |
| `evofit-icone-app-claro` | Símbolo em `noite` sobre `branco-gelo`. |
| `evofit-icone-redondo-escuro` / `-azul` | Recortes circulares (Instagram, WhatsApp). |
| `evofit-simbolo-*` (original, fundo-claro, branco, azul, preto) | Símbolo solto, fundo transparente: marca d'água, cantos de vídeo, estampas. |

- Tamanhos: 256, 512 e 1024 px (ícones); 1000 px de altura (símbolo).
- **Mínimo: 32 px.** Em 16 px (aba do navegador) os detalhes da fita somem.

---

## 6. Cores

### 6.1 Cores da marca

| Token | Hex | Papel |
| --- | --- | --- |
| `azul-eletrico` | `#0E21E0` | Cor da marca (medida no logo). Botões e links no tema claro. |
| `azul-eletrico-luz` | `#3D4FFF` | O azul para fundos escuros: botões e formas grandes com texto branco. |
| `noite` | `#0A0D1F` | Fundo escuro principal; texto no tema claro. |
| `grafite` | `#1B1F33` | Cartões e seções no tema escuro. |
| `branco-gelo` | `#F1F2F6` | O branco do logo; texto no escuro; fundo claro alternativo. |
| `cinza-aco` | `#9AA0B4` | Texto secundário no escuro; tom das dobras da fita. |
| `ciano-neon` | `#22D3EE` | Destaque pontual: IA, progresso, gráficos. **Nunca dentro do logo.** |

**Proporção numa tela escura:** ~70% `noite`/`grafite` · 20% `branco-gelo` (texto) · 8% `azul-eletrico` · 2% `ciano-neon`.

### 6.2 Tokens semânticos (use estes nos componentes)

| Token | Escuro | Claro | Uso |
| --- | --- | --- | --- |
| `bg` | `#0A0D1F` (noite) | `#FFFFFF` | Fundo da página/tela. |
| `surface` | `#1B1F33` (grafite) | `#F1F2F6` (branco-gelo) | Cartões, barras de navegação, painéis. |
| `surface-hover` | `#252A42` | `#E6E8EF` | Hover/pressionado de cartões e itens. |
| `line` | `#2B3150` | `#D9DCE6` | Divisores e bordas decorativas. |
| `line-strong` | `#767EA1` | `#858BA3` | Borda de campos e controles (≥ 3:1). |
| `ink` | `#F1F2F6` | `#0A0D1F` | Texto principal. |
| `ink-muted` | `#9AA0B4` | `#4A5068` | Texto secundário, legendas, rótulos. |
| `primary` | `#3D4FFF` | `#0E21E0` | Botão principal, item ativo da navegação. |
| `primary-hover` | `#5262FF` | `#0B1AB8` | Hover de `primary`. |
| `on-primary` | `#FFFFFF` | `#FFFFFF` | Texto/ícones sobre `primary`. |
| `primary-soft` | `#1A2366` | `#E4E7FD` | Chips/tags selecionados. Texto: `ink`. |
| `link` | `#7C88FF` | `#0E21E0` | Links em texto. |
| `ai` | `#22D3EE` | `#0E7490` | Texto e ícones de IA/progresso. |
| `ai-fill` | `#22D3EE` | `#0E7490` | Barras, anéis de progresso, selo IA. |
| `on-ai` | `#0A0D1F` | `#FFFFFF` | Texto sobre `ai-fill`. |
| `ai-soft` | `#0D2A35` | `#E0F6FB` | Fundo do cartão de sugestão da IA. |
| `success` | `#34D399` | `#047857` | Meta batida, concluído. |
| `success-soft` | `#0F3329` | `#E3F5EC` | Fundo de alerta de sucesso. |
| `warning` | `#FBBF24` | `#9A4A07` | Atenção (descanso curto, carga alta). |
| `warning-soft` | `#3A2E0E` | `#FCF1DC` | Fundo de alerta de atenção. |
| `danger` | `#F87171` | `#B91C1C` | Erros e ações destrutivas. |
| `danger-soft` | `#3D1C22` | `#FBE9E9` | Fundo de alerta de erro. |
| `focus-ring` | `#22D3EE` | `#0E21E0` | Anel de foco do teclado. |

### 6.3 Regras de uso

- `primary` é o azul da ação: **um botão principal por tela**. Texto sobre ele sempre `on-primary`.
- **Ciano é a cor da IA e da evolução.** `ai` para texto/ícones, `ai-fill` para barras e anéis, `ai-soft` para o fundo do cartão da IA. Nunca no logo, nunca como cor de botão.
- Links em texto usam `link`: o azul puro não tem contraste suficiente para texto pequeno sobre `noite`.
- Status (`success`, `warning`, `danger`) **sempre** com ícone ou palavra.
- Sem degradês na interface: o degradê é do logo.
- No tema escuro, `primary` (`#3D4FFF`) fica 2,9:1 sobre `surface`: não use como única marca de significado ali. Para progresso, use `ai-fill`.

### 6.4 Contrastes conferidos

| Par | Escuro | Claro |
| --- | --- | --- |
| `ink` sobre `bg` | 17,2:1 | 19,3:1 |
| `ink` sobre `surface` | 14,6:1 | 17,2:1 |
| `ink-muted` sobre `bg` | 7,4:1 | 8,0:1 |
| `ink-muted` sobre `surface` | 6,3:1 | 7,1:1 |
| `on-primary` sobre `primary` | 5,6:1 | 9,1:1 |
| `link` sobre `surface` | 5,3:1 | 8,1:1 |
| `ai` sobre `bg` | 10,7:1 | 5,4:1 |
| `on-ai` sobre `ai-fill` | 10,7:1 | 5,4:1 |

Todos os pares de texto ≥ 4,5:1 nos dois temas; `line-strong`, `focus-ring` e `ai-fill` ≥ 3:1 sobre `bg` e `surface`.

---

## 7. Tipografia

### Famílias

| Família | Uso | Pesos | Pilha CSS |
| --- | --- | --- | --- |
| **Exo 2** | Títulos e números | 600, 700, 800 | `"Exo 2", "Segoe UI", system-ui, sans-serif` |
| **Inter** | Texto e interface | 400, 500, 600 | `Inter, "Segoe UI", system-ui, sans-serif` |

As duas são gratuitas no Google Fonts.

### Escala

| Estilo | Família | Tamanho / altura de linha | Peso | Extra | Uso |
| --- | --- | --- | --- | --- | --- |
| `display` | Exo 2 | 56 / 60 px | 800 | letter-spacing −0,02em | Hero do site. Um por página. |
| `h1` | Exo 2 | 40 / 44 px | 700 | letter-spacing −0,01em | Título de página/tela. |
| `h2` | Exo 2 | 30 / 36 px | 700 | — | Título de seção. |
| `h3` | Exo 2 | 22 / 28 px | 700 | — | Título de cartão. |
| `metric` | Exo 2 | 36 / 40 px | 800 | — | Números de métricas (passos, kcal, kg). |
| `body-lg` | Inter | 18 / 28 px | 400 | — | Subtítulo do hero, introduções. |
| `body` | Inter | 16 / 24 px | 400 | — | Texto corrido. |
| `body-sm` | Inter | 14 / 20 px | 400 | — | Texto de apoio em cartões. |
| `label` | Inter | 14 / 20 px | 600 | — | Botões, rótulos de campos, abas. |
| `caption` | Inter | 12 / 16 px | 500 | — | Legendas, rótulos da barra inferior. |
| `overline` | Inter | 12 / 16 px | 600 | letter-spacing 0,08em, MAIÚSCULAS | Sobretítulos curtos ("SUGESTÃO DA IA"). |

**Regras:** um `display` por página; no app, comece em `h1`; títulos em frase normal.

### Escala no mobile (até 760 px)

Só os estilos em Exo 2 diminuem; os de Inter ficam iguais, porque 16 px é o mínimo confortável para ler e para campos (abaixo disso o iOS dá zoom no campo).

| Estilo | Desktop | Mobile |
| --- | --- | --- |
| `display` | 56 / 60 | 36 / 40 |
| `h1` | 40 / 44 | 28 / 34 |
| `h2` | 30 / 36 | 24 / 30 |
| `h3` | 22 / 28 | 20 / 26 |
| `metric` | 36 / 40 | 28 / 32 |

---

## 8. Espaçamento

Escala com base de 4 px.

| Token | Valor | Uso |
| --- | --- | --- |
| `space-1` | 4 px | Ícone ↔ texto. |
| `space-2` | 8 px | Entre chips; padding de badges. |
| `space-3` | 12 px | Entre itens de lista; entre cartões no app. |
| `space-4` | 16 px | Padding de cartões no app; margem lateral da tela no celular. |
| `space-5` | 20 px | Padding de botões grandes. |
| `space-6` | 24 px | Padding de cartões no site; entre cartões no site. |
| `space-8` | 32 px | Entre blocos de uma seção. |
| `space-12` | 48 px | Entre seções no app. |
| `space-16` | 64 px | Entre seções do site (desktop). |
| `space-24` | 96 px | Respiro do hero do site. |

**Alvos de toque:** mínimo 44 × 44 px.

---

## 9. Cantos (radius)

| Token | Valor | Uso |
| --- | --- | --- |
| `radius-sm` | 6 px | Badges, checkboxes. |
| `radius-md` | 10 px | Botões e campos. |
| `radius-lg` | 16 px | Cartões. |
| `radius-xl` | 24 px | Folhas inferiores (bottom sheet), hero card. |
| `radius-pill` | 999 px | Chips, barras de progresso, abas, selo IA. |

Nada totalmente quadrado, nada exageradamente redondo.

---

## 10. Sombras

| Token | Escuro | Claro | Uso |
| --- | --- | --- | --- |
| `shadow-sm` | `0 1px 2px rgba(0,0,0,.4)` | `0 1px 2px rgba(10,13,31,.08)` | Cartões sobre `bg`. |
| `shadow-lg` | `0 12px 32px rgba(0,0,0,.5)` | `0 12px 32px rgba(10,13,31,.14)` | Toasts, menus, folhas flutuantes. |

No tema escuro, a separação vem principalmente da diferença entre `noite` e `grafite`.

---

## 11. Estados, foco e movimento

| Estado | Especificação |
| --- | --- |
| Hover | Fundo `surface-hover` (neutros) ou `primary-hover` (botão principal). |
| Pressionado | Igual ao hover. |
| Desabilitado | Opacidade 45%, cursor `not-allowed`. |
| Carregando | Spinner no lugar do ícone + `aria-busy="true"`. |
| Erro (campo) | Borda `danger` de 2 px + ícone + mensagem. |
| **Foco (teclado)** | Anel sólido de 2 px em `focus-ring`, afastado 2 px do elemento, em **todo** elemento interativo. |

**Movimento:** transições de 150 ms em cor e fundo; anel de progresso anima em 400 ms (`ease`). Tudo respeita `prefers-reduced-motion` (sem rotação nem pulsação).

---

## 12. Iconografia

- Ícones de linha: grade de 24 px, traço de 2 px, pontas e junções arredondadas, cor herdada do texto (`currentColor`).
- Tamanhos: `sm` 16 px, `md` 20 px.
- Conjunto atual (17): `home`, `dumbbell`, `chart`, `user`, `spark`, `check`, `alert`, `info`, `x`, `play`, `clock`, `flame`, `steps`, `up`, `down`, `plus`, `target`.
- Extensão para as telas (24, mesmo traço e grade): `arrow-left`, `logout`, `calendar`, `heart`, `activity`, `watch`, `sliders`, `search`, `edit`, `trash`, `mail`, `lock`, `users`, `list`, `clipboard`, `save`, `refresh`, `link`, `globe`, `shield`, `chev-left`, `chev-right`, `ruler`, `grid`. Mais três só para o mobile: `menu`, `bell`, `more` (menu de ações em cartões).
- `spark` é **exclusivo da IA** e só aparece junto do ciano.
- Ícone sozinho (sem texto) precisa de `aria-label`.
- Nada de emoji como ícone.
- O pacote da marca não traz ícones; este conjunto foi desenhado para o sistema e pode ser trocado por uma biblioteca (ex.: Lucide) mantendo o traço de 2 px.

---

## 13. Imagens

- Fotos de treino reais, luz dura e contraste alto, sobre fundos escuros. Evite banco de imagens com sorrisos posados.
- Sobre foto, use o logo `branco` e garanta área escura atrás do texto.
- Imagem de compartilhamento do site (`og-image.png`): 1200 × 630 px.

---

## 14. Componentes

Todos os componentes usam apenas tokens. Prefixo das classes CSS: `ef-`. Biblioteca em React 18, global `window.EvoFit`.

### Básicos

#### Button

Dispara uma ação; rótulo começa com verbo, em frase normal.

| Prop | Tipo | Padrão | Descrição |
| --- | --- | --- | --- |
| `variant` | `primary` \| `secondary` \| `ghost` \| `danger` | `primary` | Estilo. |
| `size` | `sm` \| `md` \| `lg` | `md` | Altura 36 / 44 / 52 px. |
| `icon` | nome do Icon | — | Ícone antes do rótulo. |
| `block` | boolean | `false` | Largura total (rodapé de telas do app). |
| `loading` | boolean | `false` | Mostra spinner e desabilita. |
| + atributos de `<button>` | | | `onClick`, `disabled`, `type`… |

| Variante | Fundo | Texto | Borda |
| --- | --- | --- | --- |
| `primary` | `primary` | `on-primary` | — |
| `secondary` | transparente | `ink` | 1 px `line-strong` |
| `ghost` | transparente | `link` | — |
| `danger` | transparente | `danger` | 1 px `danger` |

Medidas: padding horizontal `space-5` (md), `space-4` (sm), `space-6` (lg); cantos `radius-md`; texto `label` (lg: 16 px); gap ícone–texto `space-2`.
**Regras:** no máximo um `primary` por vista; nunca texto em caixa alta.

#### TextField

Campo com rótulo sempre visível, dica e erro.

| Prop | Tipo | Descrição |
| --- | --- | --- |
| `label` | string (obrigatório) | Rótulo acima do campo. |
| `hint` | string | Dica abaixo. |
| `error` | string | Substitui a dica; borda `danger` 2 px + ícone. |
| + atributos de `<input>` | | `type`, `value`, `onChange`, `placeholder`… |

Medidas: altura 44 px; padding horizontal `space-3`; cantos `radius-md`; fundo `bg`; borda 1 px `line-strong`; texto 16/24; placeholder `ink-muted`; rótulo `label`; dica `caption`.

#### Badge

Uma ou duas palavras de status ou categoria.

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `tone` | `neutral` \| `primary` \| `ai` \| `success` \| `warning` \| `danger` | `neutral` |
| `icon` | nome do Icon | — |

| Tom | Fundo | Texto |
| --- | --- | --- |
| `neutral` | `surface-hover` | `ink` |
| `primary` | `primary-soft` | `ink` |
| `ai` | `ai-fill` | `on-ai` |
| `success` / `warning` / `danger` | `*-soft` | `success` / `warning` / `danger` |

Medidas: 12/16 px peso 600; padding `space-1` × `space-2`; cantos `radius-pill`. Estados sempre com ícone. Não é botão.

#### Card

Contêiner base.

| Prop | Tipo | Descrição |
| --- | --- | --- |
| `title` | string | Título em `h3`. |
| `subtitle` | string | Texto `body-sm` em `ink-muted`. |
| `width` | number \| string | Largura. |
| `onClick` | função | Torna o cartão clicável (vira `<button>` com hover e foco). |
| `children` | conteúdo | Corpo. |

Medidas: fundo `surface`; borda 1 px `line`; cantos `radius-lg`; padding `space-4` (app) / `space-6` (site); gap interno `space-3`; sombra `shadow-sm`.
**Não faça:** borda colorida à esquerda, degradê.

#### Icon

| Prop | Tipo | Descrição |
| --- | --- | --- |
| `name` | um dos 17 nomes | Ícone. |
| `size` | `sm` \| `md` | 16 / 20 px. |
| `label` | string | Obrigatório quando o ícone aparece sozinho. |

### Fitness e IA

#### WorkoutCard

Cartão de treino do app: o que fazer hoje e um botão para começar.

| Prop | Tipo | Exemplo |
| --- | --- | --- |
| `title` | string (obrigatório) | "Peito e tríceps" |
| `overline` | string | "Treino de hoje" |
| `focus` | string | "Hipertrofia · Semana 3" |
| `level` | string | "Intermediário" (vira Badge `primary`) |
| `duration` | string | "45 min" |
| `exercises` | number | 6 |
| `kcal` | number | 380 |
| `progress` | 0–100 | Mostra barra e muda o botão para "Continuar treino". |
| `actionLabel` | string | Substitui o rótulo do botão. |
| `onStart` | função | Ação do botão. |

Estrutura: overline → título (`h3`) → foco (`body-sm`) + badge de nível → linha de metadados (ícones `clock`, `dumbbell`, `flame` + texto `body-sm` em `ink-muted`, gap `space-4`) → barra de progresso (opcional) → Button `primary` `block` com ícone `play`. Largura de referência: 340 px.
**Regras:** o botão é o `primary` da tela; em listas, empilhe com `space-3`.

#### ProgressRing

Anel de progresso para metas.

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `value` | 0–100 | — |
| `size` | px | 120 |
| `stroke` | px | `size / 12` (mín. 6) |
| `label` | string | — |
| `display` | texto central | `value%` |

Arco `ai-fill` com ponta arredondada; trilho `line`; número central em Exo 2 800 (≈ `size / 4`); rótulo `caption` em `ink-muted`. Começa no topo, sentido horário. `role="progressbar"` com `aria-valuenow`.
**Regras:** um anel grande por tela; anéis de 88 px podem aparecer em grupo; não troque o ciano pelo azul.

#### ProgressBar

| Prop | Tipo |
| --- | --- |
| `label` | string (obrigatório) |
| `value` | 0–100 |
| `display` | texto à direita (padrão `value%`) |

Trilho 8 px, `line`, `radius-pill`; preenchimento `ai-fill`; rótulo `body-sm` à esquerda, valor em `ai` peso 600 à direita.

#### MetricCard

| Prop | Tipo | Exemplo |
| --- | --- | --- |
| `label` | string | "Passos" |
| `value` | texto formatado | "12.480" |
| `unit` | string | "kcal", "kg" |
| `icon` | nome do Icon | `steps` |
| `delta` | string | "+8% vs. ontem" |
| `trend` | `up` \| `down` \| `flat` | `up` |

Número no estilo `metric`; unidade 16 px peso 500 em `ink-muted`; variação 12 px peso 600 com seta (`success` para up, `danger` para down, `ink-muted` para flat). Largura de referência: 200 px.
**Atenção:** para peso, "subir" nem sempre é bom — escreva o texto pensando na meta do usuário.

#### AISuggestion

Cartão em que a IA fala com o usuário.

| Prop | Tipo | Descrição |
| --- | --- | --- |
| `title` | string | A recomendação, no imperativo. |
| `children` | conteúdo | O porquê, com dado real. |
| `overline` | string | Padrão "Sugestão da IA". |
| `actionLabel` / `onAction` | string / função | Ação principal (Button `sm`). |
| `secondaryLabel` / `onSecondary` | string / função | Ação secundária (Button `ghost`). |
| `onDismiss` | função | Mostra botão de fechar. |

Medidas: fundo `ai-soft`; borda `line`; cantos `radius-lg`; padding `space-4`; selo circular de 36 px em `ai-fill` com ícone `spark` em `on-ai`; sobretítulo `overline` em `ai`; título Exo 2 18/24 700; largura máx. 420 px.
**Regras:** uma sugestão por tela; sempre explique o motivo e permita recusar; nada de promessas.

### Navegação

#### BottomNav

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `items` | `{id, label, icon}[]` | Início (`home`), Treinos (`dumbbell`), Evolução (`chart`), Perfil (`user`) |
| `active` | id | primeiro item |
| `onChange` | função | — |

Medidas: fundo `surface`; borda superior 1 px `line`; padding `space-2` (+ `space-3` embaixo); itens com pílula de 56 × 32 px; item ativo: pílula `primary` + ícone `on-primary`, rótulo `ink` 600; inativos: `ink-muted`. Rótulo `caption`.
**Regras:** 3 a 5 destinos; sempre ícone + texto; respeite a área segura do iOS.

**Destinos por perfil (usados nas telas):**

| Perfil | Itens | Telas que acendem cada item |
| --- | --- | --- |
| Aluno | Início (`home`) · Diário (`calendar`) · Evolução (`chart`) · Ciclo (`activity`) · Perfil (`user`) | Perfil reúne Meus dados, Composição corporal e Dispositivos. |
| Administrador | Início (`home`) · Alunos (`users`) · Treinos (`dumbbell`) · Ciclos (`activity`) · IA (`spark`) | Alunos reúne Gerenciar alunos, Treinos do aluno e Dashboard de gráficos; Treinos reúne Exercícios e Templates globais. |

O item IA usa `spark`, mas a pílula ativa continua `primary`: o ciano fica para o conteúdo gerado pela IA, não para a navegação.

#### SideNav (desktop)

Navegação lateral do app no desktop. Some no mobile, onde a BottomNav assume.

Medidas: largura 256 px; fundo `surface`; borda direita 1 px `line`; padding `space-6` × `space-4`. De cima para baixo: logo `fundo-escuro-azul-vivo` (ou `fundo-claro` no tema claro) com 36 px de altura, sobretítulo `overline` ("Meu treino" ou "Administração"), itens de 44 px (ícone 20 px + `label`, gap `space-3`, `radius-md`), espaço flexível, cartão do usuário (avatar 40 px em `primary-soft` com iniciais, nome `label`, perfil `caption`) e botão `ghost` "Sair" com ícone `logout`.
Item ativo: fundo `primary-soft`, texto `ink`, ícone `link`. Inativo: texto e ícone `ink-muted`.

#### TopBar (mobile)

Barra superior do app no celular.

Medidas: altura 56 px (padding `space-3` × `space-4`); fundo `surface`; borda inferior 1 px `line`; fixa no topo. Logo com 24 px de altura à esquerda (o mínimo de tela); à direita, botão de notificações (`bell`, alvo 44 px, `aria-label="Notificações"`) e avatar de 36 px.

#### SiteHeader

| Prop | Tipo | Descrição |
| --- | --- | --- |
| `logoOnDark` | URL | Logo `fundo-escuro` (mostrado no tema escuro). |
| `logoOnLight` | URL | Logo `fundo-claro` (mostrado no tema claro). |
| `links` | `{label, href, current?}[]` | Links de navegação. |
| `ctaLabel` / `onCta` | string / função | Padrão "Comece grátis" (Button `primary` `sm`). |
| `loginLabel` | string \| `null` | Padrão "Entrar" (Button `ghost`); `null` esconde. |

Medidas: padding `space-4` × `space-8`; gap `space-8`; fundo `bg`; borda inferior `line`; logo 36 px de altura; links `label` em `ink-muted` (ativo/hover: `ink`), gap `space-6`.
No celular, troque os links por um menu.

#### Tabs

| Prop | Tipo |
| --- | --- |
| `items` | `{id, label}[]` |
| `value` | id |
| `label` | nome do grupo (leitores de tela) |
| `onChange` | função |

Contêiner `surface` com borda `line` e `radius-pill`, padding `space-1`; aba 36 px de altura, padding `space-4`, `label`; ativa: `primary` + `on-primary`. De 2 a 5 abas.

### Feedback

#### Alert

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `tone` | `info` \| `success` \| `warning` \| `danger` | `info` |
| `title` | string | — |
| `children` | texto | — |

Fundo `ai-soft` (info) ou `*-soft`; ícone na cor do tom (`info`, `check`, `alert`); título `label`; texto `body-sm` em `ink`; cantos `radius-md`; padding `space-3` × `space-4`; largura máx. 460 px. `danger` usa `role="alert"`, os demais `role="status"`.

#### Toast

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `tone` | `success` \| `danger` \| `info` | `success` |
| `children` | texto | — |
| `actionLabel` / `onAction` | string / função | ex.: "Desfazer" |
| `onClose` | função | — |

Fundo `surface`, borda `line`, sombra `shadow-lg`, cantos `radius-md`, largura 320–420 px. Posição: embaixo no celular, canto inferior direito no site. Some em 4–6 s (não some se tiver ação). Uma frase, sem exclamação.

#### EmptyState

| Prop | Tipo |
| --- | --- |
| `title` | string |
| `description` | string (o próximo passo) |
| `icon` | nome do Icon (padrão `target`) |
| `actionLabel` / `onAction` | string / função |

Centralizado, largura máx. 360 px; marca de 56 px (`surface`, borda `line`, `radius-lg`, ícone 28 px em `ai`); título Exo 2 22/28; descrição `body-sm` em `ink-muted`; botão com ícone `plus`. Sempre ofereça uma ação.

#### Loader

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `variant` | `spinner` \| `skeleton` | `spinner` |
| `label` | string | "Carregando…" |
| `width` | number \| string | 300 (skeleton) |

Spinner: 20 px, traço 2 px em `ai`, rótulo em `ink-muted`. Skeleton: blocos `surface-hover` com pulsação de 1,4 s dentro de um Card. Acima de ~2 s, o texto diz o que está acontecendo ("Gerando seu plano…").

---

## 15. Acessibilidade

- Contraste de texto ≥ 4,5:1 (≥ 3:1 para texto de 24 px+), nos **dois** temas.
- Bordas de controle, anel de foco, ícones com significado e barras de progresso ≥ 3:1.
- Foco visível em todo elemento interativo (seção 11).
- Alvos de toque ≥ 44 × 44 px.
- Status e variações nunca só pela cor: sempre ícone e/ou palavra.
- Campos com `<label>` associado; erros ligados via `aria-describedby` e `aria-invalid`.
- Progresso com `role="progressbar"` e `aria-valuenow`.
- Ícones decorativos com `aria-hidden`; ícones sozinhos com `aria-label`.
- Respeitar `prefers-reduced-motion`.

---

## 16. Código

### 16.1 Fontes

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Exo+2:wght@600;700;800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
```

### 16.2 Tokens em CSS

```css
:root, [data-theme="dark"] {
  /* marca */
  --azul-eletrico: #0e21e0;
  --azul-eletrico-luz: #3d4fff;
  --noite: #0a0d1f;
  --grafite: #1b1f33;
  --branco-gelo: #f1f2f6;
  --cinza-aco: #9aa0b4;
  --ciano-neon: #22d3ee;

  /* semânticos — escuro */
  --bg: #0a0d1f;
  --surface: #1b1f33;
  --surface-hover: #252a42;
  --line: #2b3150;
  --line-strong: #767ea1;
  --ink: #f1f2f6;
  --ink-muted: #9aa0b4;
  --primary: #3d4fff;
  --primary-hover: #5262ff;
  --on-primary: #ffffff;
  --primary-soft: #1a2366;
  --link: #7c88ff;
  --ai: #22d3ee;
  --ai-fill: #22d3ee;
  --on-ai: #0a0d1f;
  --ai-soft: #0d2a35;
  --success: #34d399;  --success-soft: #0f3329;
  --warning: #fbbf24;  --warning-soft: #3a2e0e;
  --danger: #f87171;   --danger-soft: #3d1c22;
  --focus-ring: #22d3ee;
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.4);
  --shadow-lg: 0 12px 32px rgba(0, 0, 0, 0.5);
}

[data-theme="light"] {
  --bg: #ffffff;
  --surface: #f1f2f6;
  --surface-hover: #e6e8ef;
  --line: #d9dce6;
  --line-strong: #858ba3;
  --ink: #0a0d1f;
  --ink-muted: #4a5068;
  --primary: #0e21e0;
  --primary-hover: #0b1ab8;
  --on-primary: #ffffff;
  --primary-soft: #e4e7fd;
  --link: #0e21e0;
  --ai: #0e7490;
  --ai-fill: #0e7490;
  --on-ai: #ffffff;
  --ai-soft: #e0f6fb;
  --success: #047857;  --success-soft: #e3f5ec;
  --warning: #9a4a07;  --warning-soft: #fcf1dc;
  --danger: #b91c1c;   --danger-soft: #fbe9e9;
  --focus-ring: #0e21e0;
  --shadow-sm: 0 1px 2px rgba(10, 13, 31, 0.08);
  --shadow-lg: 0 12px 32px rgba(10, 13, 31, 0.14);
}

:root {
  --font-display: "Exo 2", "Segoe UI", system-ui, sans-serif;
  --font-text: Inter, "Segoe UI", system-ui, sans-serif;

  --space-1: 4px;  --space-2: 8px;   --space-3: 12px;  --space-4: 16px;  --space-5: 20px;
  --space-6: 24px; --space-8: 32px;  --space-12: 48px; --space-16: 64px; --space-24: 96px;

  --radius-sm: 6px; --radius-md: 10px; --radius-lg: 16px; --radius-xl: 24px; --radius-pill: 999px;
}
```

Troque o tema com `data-theme="light"` ou `data-theme="dark"` no `<html>`.

### 16.3 Estilos de texto em CSS

```css
.display  { font: 800 56px/60px var(--font-display); letter-spacing: -0.02em; }
.h1       { font: 700 40px/44px var(--font-display); letter-spacing: -0.01em; }
.h2       { font: 700 30px/36px var(--font-display); }
.h3       { font: 700 22px/28px var(--font-display); }
.metric   { font: 800 36px/40px var(--font-display); }
.body-lg  { font: 400 18px/28px var(--font-text); }
.body     { font: 400 16px/24px var(--font-text); }
.body-sm  { font: 400 14px/20px var(--font-text); }
.label    { font: 600 14px/20px var(--font-text); }
.caption  { font: 500 12px/16px var(--font-text); }
.overline { font: 600 12px/16px var(--font-text); letter-spacing: 0.08em; text-transform: uppercase; }
```

### 16.4 Tokens em JSON (para app: Flutter, React Native, nativo)

```json
{
  "color": {
    "dark":  { "bg": "#0A0D1F", "surface": "#1B1F33", "surfaceHover": "#252A42", "line": "#2B3150", "lineStrong": "#767EA1",
               "ink": "#F1F2F6", "inkMuted": "#9AA0B4", "primary": "#3D4FFF", "primaryHover": "#5262FF", "onPrimary": "#FFFFFF",
               "primarySoft": "#1A2366", "link": "#7C88FF", "ai": "#22D3EE", "aiFill": "#22D3EE", "onAi": "#0A0D1F", "aiSoft": "#0D2A35",
               "success": "#34D399", "successSoft": "#0F3329", "warning": "#FBBF24", "warningSoft": "#3A2E0E",
               "danger": "#F87171", "dangerSoft": "#3D1C22", "focusRing": "#22D3EE" },
    "light": { "bg": "#FFFFFF", "surface": "#F1F2F6", "surfaceHover": "#E6E8EF", "line": "#D9DCE6", "lineStrong": "#858BA3",
               "ink": "#0A0D1F", "inkMuted": "#4A5068", "primary": "#0E21E0", "primaryHover": "#0B1AB8", "onPrimary": "#FFFFFF",
               "primarySoft": "#E4E7FD", "link": "#0E21E0", "ai": "#0E7490", "aiFill": "#0E7490", "onAi": "#FFFFFF", "aiSoft": "#E0F6FB",
               "success": "#047857", "successSoft": "#E3F5EC", "warning": "#9A4A07", "warningSoft": "#FCF1DC",
               "danger": "#B91C1C", "dangerSoft": "#FBE9E9", "focusRing": "#0E21E0" }
  },
  "font": { "display": "Exo 2", "text": "Inter" },
  "type": {
    "display": [56, 60, 800], "h1": [40, 44, 700], "h2": [30, 36, 700], "h3": [22, 28, 700], "metric": [36, 40, 800],
    "bodyLg": [18, 28, 400], "body": [16, 24, 400], "bodySm": [14, 20, 400], "label": [14, 20, 600],
    "caption": [12, 16, 500], "overline": [12, 16, 600]
  },
  "space": { "1": 4, "2": 8, "3": 12, "4": 16, "5": 20, "6": 24, "8": 32, "12": 48, "16": 64, "24": 96 },
  "radius": { "sm": 6, "md": 10, "lg": 16, "xl": 24, "pill": 999 }
}
```

`type` = `[tamanho, altura de linha, peso]` em px.

### 16.5 Logo no cabeçalho do site

```html
<a href="/" class="logo" aria-label="EvoFit, página inicial">
  <picture>
    <source srcset="/img/evofit-logo-fundo-escuro-1200px.webp" media="(prefers-color-scheme: dark)">
    <img src="/img/evofit-logo-fundo-claro-1200px.webp" alt="EvoFit" height="36">
  </picture>
</a>
```

Para telas retina, use o PNG de 2400 px no `srcset` (`2x`). Em construtores de site (Wix, WordPress, Webflow), use o PNG de 1200 px; no campo "Favicon", `android-chrome-512x512.png`.

### 16.6 Favicon e compartilhamento

Suba os arquivos da pasta `3-site-favicon` para a raiz do site e cole no `<head>` (troque `SEU-DOMINIO.com`):

```html
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#0E21E0">
<meta property="og:title" content="EvoFit">
<meta property="og:image" content="https://SEU-DOMINIO.com/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
```

### 16.7 Exemplo: botão principal

```css
.btn-primary {
  font: 600 14px/20px var(--font-text);
  height: 44px;
  padding: 0 var(--space-5);
  border: 0;
  border-radius: var(--radius-md);
  background: var(--primary);
  color: var(--on-primary);
  display: inline-flex; align-items: center; gap: var(--space-2);
  cursor: pointer;
  transition: background-color .15s ease;
}
.btn-primary:hover { background: var(--primary-hover); }
.btn-primary:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
.btn-primary:disabled { opacity: .45; cursor: not-allowed; }
```

---

## 17. Arquivos da marca

Do pacote `EvoFit-identidade-visual`:

| Pasta | Conteúdo | Formatos |
| --- | --- | --- |
| `1-logo/` | Logo horizontal em 6 versões de cor | PNG 600 / 1200 / 2400 / 4800 px, WebP 1200 px |
| `1-logo/vertical/` | Logo vertical em 6 versões de cor | PNG 600 / 1200 / 2400 px de altura, WebP 1200 px |
| `2-icone/` | Ícones do app (escuro, azul, claro, redondos) e símbolo solto | PNG 256 / 512 / 1024 px; símbolo PNG/WebP 1000 px e original |
| `3-site-favicon/` | Favicons, `site.webmanifest`, `og-image.png`, `COLAR-NO-HEAD.html` | ICO, SVG, PNG |
| `4-logo-plano-simplificado/` | Logo sem degradê (5 versões) | SVG e PNG |
| `cores.css` | Cores da marca como variáveis CSS | CSS |
| `LEIA-ME-guia-de-marca.md` | Guia de marca original | Markdown |

Junto deste documento, na pasta `telas/`:

| Pasta | Conteúdo | Formato |
| --- | --- | --- |
| `telas/desktop-escuro/` e `telas/desktop-claro/` | As 19 telas em 1440 px, página inteira | PNG |
| `telas/mobile-escuro/` e `telas/mobile-claro/` | As 19 telas em 390 × 844 (iPhone 14), a primeira tela visível | PNG em 2x |

---

## 18. Telas e layout mobile

O app tem 19 telas: 2 de login, 7 do aluno e 10 do administrador. Cada uma existe em quatro versões (desktop e mobile, nos temas escuro e claro), todas montadas só com os tokens e componentes deste documento.

### 18.1 Pontos de quebra

| Faixa | Layout | Navegação |
| --- | --- | --- |
| até 760 px | Mobile, uma coluna | TopBar + BottomNav |
| 761 px ou mais | Desktop, grade de até 4 colunas | SideNav |

Referências de desenho: 390 × 844 no mobile e 1440 × 900 no desktop.

### 18.2 Estrutura de uma tela

**Desktop:** SideNav (256 px) + área de conteúdo com padding de 40 px em cima e embaixo e `space-12` (48 px) nas laterais e `space-6` entre blocos. No topo, o cabeçalho da página: `overline` opcional, título `h1`, subtítulo `body` em `ink-muted` e, à direita, a ação da tela (um Button ou um Tabs).

**Mobile:** TopBar (56 px) + conteúdo com padding `space-5` × `space-4` (20 × 16 px) e `space-4` entre blocos + BottomNav fixa (o conteúdo ganha 84 px de respiro embaixo para não ficar atrás dela). O cabeçalho da página empilha: título, subtítulo e, abaixo, a ação alinhada à esquerda.

### 18.3 Como cada peça se adapta no mobile

| Peça | Desktop | Mobile |
| --- | --- | --- |
| Linhas de cartões lado a lado | 2 a 3 colunas | Uma coluna, na ordem do código |
| Grade de MetricCard | 4 colunas | 2 colunas; padding do cartão `space-3` |
| Grade de formulário | 2 a 4 colunas | 4 e 3 colunas viram 2; 2 colunas vira 1 |
| Card | padding `space-6` | padding `space-4`, gap `space-3` |
| Painel lateral (detalhe do dia, sincronização, perfil) | Coluna à direita, 320–400 px | Desce para baixo do conteúdo principal |
| Tabela (Gerenciar alunos) | Tabela completa | Lista de cartões: avatar, nome, dados em uma linha, Badge do ciclo e botão `more` com as ações |
| Calendário (Diário) | Célula de 104 px com o nome do treino | Célula de 52 px só com o número e um ponto (`success` feito, `link` planejado); o treino do dia aparece no cartão abaixo |
| Tabs | Largura do conteúdo | Ocupam a largura e reduzem o padding da aba para `space-2`; no máximo 4 abas |
| Atalhos (grade de "Acesso rápido") | Visíveis | Escondidos: a BottomNav já leva aos mesmos lugares |
| Explicações extras (zonas de FC, filtros secundários, colunas de descanso e carga) | Visíveis | Escondidas ou recolhidas |
| Toast | Canto inferior direito, 380 px | Largura total menos `space-4` de cada lado, acima da BottomNav |
| Login | Hero de marca à esquerda + cartão à direita | Sem hero: logo de 40 px centralizado no topo do cartão, cartão sem sombra |

Regras que não mudam no mobile: um `primary` por tela, alvos de 44 px, texto mínimo de 12 px só em `caption`, status sempre com ícone ou palavra.

### 18.4 Catálogo de telas

| # | Tela | Perfil | Ação principal | O que muda no mobile |
| --- | --- | --- | --- | --- |
| 01 | Login · Aluno | Aluno | Entrar | Sem hero; Google e e-mail empilhados |
| 02 | Login · Administrador | Admin | Entrar | Sem hero; só e-mail e senha |
| 03 | Início | Aluno | Continuar treino | WorkoutCard, meta da semana e sugestão da IA empilhados; métricas em 2 colunas; atalhos escondidos |
| 04 | Dashboard analítico | Aluno | Gerar relatório | Métricas em 2 colunas; explicação das zonas escondida |
| 05 | Diário de treino | Aluno | Registrar treino | Calendário em pontos; detalhe do dia abaixo; Tabs Calendário/Lista escondido |
| 06 | Ciclo de treino | Aluno | — (consulta) | Dados do ciclo em 2 colunas; gráfico em largura total, números de carga abaixo |
| 07 | Composição corporal | Aluno | Salvar medição | Formulário em 2 colunas |
| 08 | Dispositivos | Aluno | Conectar Polar | Cartão de sincronização desce para o fim |
| 09 | Meus dados | Aluno | Salvar alterações | Cartão de perfil no topo; formulários em uma coluna |
| 10 | Área administrativa | Admin | Novo aluno | Pendências e IA empilhadas; atalhos escondidos |
| 11 | Exercícios | Admin | Salvar exercício | Lista em cima, formulário embaixo |
| 12 | Templates globais | Admin | Novo template | Botão Editar some; o cartão inteiro abre a edição; Excluir fica como ícone |
| 13 | Novo template global | Admin | Salvar template | Formulário e lista de exercícios empilhados |
| 14 | Treinos do aluno | Admin | Novo treino | Cartões de treino em uma coluna; tabela só com exercício, séries e repetições |
| 15 | Ciclos · novo ciclo | Admin | Criar ciclo | Campos em uma coluna; listas de treinos empilhadas |
| 16 | Ciclos · histórico | Admin | — (consulta) | Por ciclo, só Ver progressão e Excluir; Treinos e Editar período ficam no desktop |
| 17 | Gerar plano (IA) | Admin | Criar ciclo com este plano | Passos sem as linhas entre eles; aluno, parâmetros e plano empilhados |
| 18 | Dashboard de gráficos | Admin | — (consulta) | Seletor de aluno e período empilhados; métricas em 2 colunas |
| 19 | Gerenciar alunos | Admin | Novo aluno | Tabela vira lista de cartões; filtros escondidos |

### 18.5 Imagens das telas

Mobile, tema escuro: `telas/mobile-escuro/03-inicio.png`

![Início do aluno no mobile, tema escuro](telas/mobile-escuro/03-inicio.png)

Mobile, tema claro: `telas/mobile-claro/03-inicio.png`

![Início do aluno no mobile, tema claro](telas/mobile-claro/03-inicio.png)

As outras telas seguem o mesmo padrão de nome (`<número>-<tela>.png`) nas quatro pastas.
