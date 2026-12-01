---
name: Wishly
description: Listas de desejos com foto e preço da loja, em papel quente e tinta escura, com um único acento framboesa para a ação.
colors:
  paper: "#f3eee6"
  ink: "#241c17"
  cream: "#fffcf8"
  surface: "#ffffff"
  muted: "#6e6258"
  line: "#e4dcd0"
  accent: "#ab1638"
  forest: "#1e5c45"
  danger: "#9c341f"
  note: "#f6e7d4"
  chip: "#f4d6db"
  brand: "#241c17"
  brand-dark: "#1c1c1c"
  brand-cream: "#fffcf8"
  on-ink: "#d7cdc2"
  on-ink-muted: "#b7ada3"
  avatar: "#5c4e44"
  accent-dark: "#fd959b"
  logo-dot: "#d1294a"
  on-accent-dark: "#141414"
  paper-dark: "#141414"
  ink-dark: "#f0f0f0"
  cream-dark: "#1c1c1c"
  surface-dark: "#262626"
  muted-dark: "#b0b0b0"
  line-dark: "#3d3d3d"
  control: "#8a7f74"
  control-dark: "#7d7d7d"
  forest-dark: "#8fcbb2"
  danger-dark: "#ffb4a2"
  note-dark: "#2b2b2b"
  chip-dark: "#4a2830"
typography:
  display:
    fontFamily: "Fraunces, Georgia, Times New Roman, serif"
    fontSize: "2rem"
    fontWeight: 600
    lineHeight: 1.05
  wordmark:
    fontFamily: "Fraunces, Georgia, Times New Roman, serif"
    fontSize: "4rem"
    fontWeight: 600
    lineHeight: 1.05
  title:
    fontFamily: "Fraunces, Georgia, Times New Roman, serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.25
  body:
    fontFamily: "Outfit, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "Outfit, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  sm: "4px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  card: "24px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
    height: "48px"
    padding: "0 16px"
  button-outline:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "48px"
    padding: "0 16px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "48px"
    padding: "0 16px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "48px"
    padding: "0 16px"
  card:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "16px"
  chip:
    backgroundColor: "{colors.chip}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "4px 8px"
---

# Design System: Wishly

## Overview

**Creative North Star: "O caderno de presentes"**

O Wishly parece uma página de papel quente com tinta escura: títulos serifados com personalidade, texto em sans geométrica, e um único acento framboesa para a ação que importa. A tela é tranquila porque quem abre uma lista quer olhar para produtos e preços, não para a interface. A marca aparece no logotipo em itálico e nos números em Fraunces, não em decoração.

O sistema é denso o bastante para listas longas e leve o bastante para um convidado que chega por um link no WhatsApp. Nasce de `wishly-mobile/lib/theme/tokens.dart` e precisa continuar compatível com ele. Os dois temas (claro e escuro) são cidadãos de primeira classe: o escuro troca o papel por um grafite neutro (`#141414`) e acende o verde e a framboesa em tons claros.

Este arquivo documenta o sistema que já está no código. A direção "caderno de presentes" é uma leitura do que existe **[inferido]**, não uma decisão confirmada pelo dono.

**Key Characteristics:**

- Superfícies planas em camadas tonais (papel, creme, superfície), sem sombra em repouso.
- Um acento (framboesa `#ab1638`; no escuro `#fd959b`) para ação primária e foco; o verde `forest` é só para dinheiro.
- Fraunces para títulos e valores; Outfit para todo o resto.
- Cantos generosos nos cartões (24 px) e discretos nos controles (8 px).
- Temas claro e escuro com os mesmos papéis de cor.

## Colors

Paleta de papel quente e tinta, com uma framboesa e um verde de uso muito específico. Os valores abaixo são do tema claro; o escuro está nas chaves `*-dark`.

### Primary

- **Framboesa de ação** (`#ab1638`; no escuro `#fd959b`, com texto `#141414` sobre ela): botão primário, anel de foco, link de ação ("Tentar de novo"), prioridade "Quero muito". Aparece em poucos pontos por tela.

### Secondary

- **Verde-floresta** (`#1e5c45`; no escuro `#8fcbb2`): todo valor monetário pendente ("Falta comprar", preço do item), a etiqueta "Quero" e o estado "Comprado".

### Neutral

- **Papel** (`#f3eee6`; escuro `#141414`): fundo da página.
- **Creme** (`#fffcf8`; escuro `#1c1c1c`): cartões, menus e diálogos.
- **Superfície** (`#ffffff`; escuro `#262626`): campos de texto e área de imagem do item.
- **Tinta** (`#241c17`; escuro `#f0f0f0`): texto principal.
- **Cinza-quente** (`#6e6258`; escuro `#b0b0b0`): texto secundário e rótulos.
- **Linha** (`#e4dcd0`; escuro `#3d3d3d`): divisórias, bordas de cartões e do painel lateral. Decorativa, fica discreta.
- **Controle** (`#8a7f74`; escuro `#7d7d7d`): borda de campos, botões de contorno, chips de filtro e o trilho dos interruptores desligados. Passa de 3:1 contra o papel, o creme e a superfície nos dois temas.
- **Marrom da marca** (`#241c17`; no escuro vira o grafite `#1c1c1c`): painel esquerdo da tela de entrada e cabeçalho; texto sobre ele em `#d7cdc2` e `#b7ada3`.
- **Perigo** (`#9c341f`; escuro `#ffb4a2`): erros e ações destrutivas.
- **Nota** (`#f6e7d4`) e **Chip** (`#f4d6db`; escuro `#4a2830`): realces suaves, como a etiqueta "Compartilhada".
- **Ponto do logo** (`#d1294a`): só nos ícones e na imagem de pré-visualização. É a framboesa da marca na versão que passa de 3:1 sobre o marrom `#241c17` do ícone; no site vale `accent`.

### Named Rules

**A Regra do Verde do Dinheiro.** O verde só marca valores em reais e estados de compra. Não o use como cor de sucesso genérica nem de decoração.

**A Regra da Framboesa Escassa.** A framboesa é o único acento. Um botão primário por região; o resto da ação é contorno ou texto.

## Typography

**Display Font:** Fraunces (com Georgia, Times New Roman, serif)
**Body Font:** Outfit (com ui-sans-serif, system-ui, sans-serif)

**Character:** Fraunces dá calor editorial a títulos e números; Outfit mantém a leitura de interface limpa e arredondada. Os valores em reais também usam Fraunces, o que faz o preço parecer parte da página.

### Hierarchy

- **Wordmark** (Fraunces 600 itálico, 64 px na entrada, 48 px no celular, 1.05): só o nome "Wishly".
- **Display** (Fraunces 600, 32 px, 1.05): título de página ("Suas listas").
- **Headline** (Fraunces 600, 24 px): título de lista e de categoria, nome do item (20 px), títulos de diálogo.
- **Valor** (Fraunces 400, 24 px; total da lista 30 px): preços e totais, sempre em verde.
- **Body** (Outfit 400, 16 px, 1.4): texto corrido, campos e botões.
- **Label** (Outfit 600–700, 12–14 px): etiquetas de prioridade, chips de filtro, contagem de itens.

### Named Rules

**A Regra do Número Serifado.** Preço e total usam Fraunces. Não passe valores monetários para Outfit.

**A Regra do Rótulo Sem Gritar.** Rótulos sobre números ("Falta comprar", "Já comprado") ficam em Outfit 600, 14 px, em caixa normal. Não use caixa alta com espaçamento largo como cabeçalho de seção.

## Layout

Aplicativo em duas colunas a partir de `lg`: barra lateral de listas (cerca de 280 px) e conteúdo. Abaixo disso, a barra lateral vira gaveta. A grade de cartões é `repeat(auto-fill, minmax(min(100%, 260px), 1fr))` com intervalo de 16 px, de uma coluna em 390 px a quatro em 1440 px. A unidade é a escala de 4 px do Tailwind. Pontos de quebra: 640, 768, 1024 e 1280.

Em 390 px, o título da lista continua visível e as ações passam para uma segunda linha. Respeitam-se as áreas seguras (`env(safe-area-inset-*)`).

## Elevation & Depth

Hierarquia por camadas tonais, não por sombra: papel, creme, superfície. Os cartões não têm sombra nem borda.

### Shadow Vocabulary

- **Menu** (`box-shadow: 0 6px 16px rgb(36 28 23 / 0.1)`): menus suspensos, sobre borda de 1 px.
- **Diálogo** (`box-shadow: 0 12px 40px rgb(0 0 0 / 0.25)`) com cortina `rgb(26 20 16 / 0.45)`: modais.

### Named Rules

**A Regra do Plano em Repouso.** Cartões e botões ficam planos. Só o que flutua sobre a página (menu, diálogo) recebe sombra.

## Shapes

Cartões e diálogos usam 24 px (`rounded-3xl`). Campos e botões usam 8 px (`rounded-lg`). Etiquetas, chips de filtro e botões de ação do item usam pílula completa. Menus usam 16 px por fora e 12 px por dentro. Controles interativos (campos, botões de contorno, chips) têm borda de 1 px em `control`, sempre visível. Divisórias e painéis usam `line`, mais suave. Menus usam `control` a 60%. Cartões não têm borda.

## Components

### Buttons

- **Shape:** cantos de 8 px; altura de 48 px (padrão) ou 40 px (`sm`); texto Outfit 600.
- **Primary:** fundo `#ab1638` com texto branco (7,23:1); no escuro, fundo `#fd959b` com texto `#141414` (8,64:1). No hover, 90% de opacidade. O texto vem do token `on-accent`.
- **Outline:** fundo creme, borda `control`, texto tinta; no hover vai para o papel.
- **Ghost:** transparente, hover em framboesa a 6%. É o estilo das ações secundárias do cabeçalho da lista.
- **Danger:** transparente com texto `danger`; hover em `danger` a 10%.
- **Foco:** anel de 1,4 px em framboesa. Desabilitado: opacidade 55%.

### Chips

- **Filtro (prioridade):** pílula com borda de 1 px; selecionado com fundo `chip`.
- **Etiqueta de prioridade no item:** pílula pequena, 12 px 700; "Quero muito" em framboesa a 15%, "Quero" em verde a 15%, "Talvez" em cinza.

### Cards / Containers

- **Cartão de lista:** creme, 24 px, 20 px de padding, valor "Falta comprar" em duas linhas (rótulo e valor), menu `⋮` para renomear e excluir.
- **Cartão de item:** creme, 24 px; imagem em proporção 155:100 com `object-contain`, ou, sem foto, uma faixa de 96 px com ícone de presente; nome em 2 linhas, preço e prioridade na mesma linha, e uma linha de ações (Comprar, histórico, menu).
- **Ação do item:** pílula de 40 px; "Comprar" em contorno, "Comprado" em verde cheio, "Eu vou dar esse" em framboesa.

### Inputs / Fields

- **Style:** 48 px de altura, 8 px de raio, borda `control`, fundo `surface`, placeholder em `muted`.
- **Focus:** borda e anel de 1,4 px em framboesa.
- **Erro:** mensagem em `danger` sob o campo, com `role="alert"`.

### Navigation

- **Cabeçalho:** marrom da marca com o wordmark, botão "Nova lista", sino e avatar.
- **Barra lateral:** itens de lista com ícone e contagem; o item ativo ganha fundo framboesa suave.
- **Menu de itens:** raio de 16 px, itens de 12 px, realce em `chip`.

### Tela de entrada

Dois painéis a partir de `lg`: marrom da marca à esquerda, com o wordmark, a frase de valor e uma lista de exemplo decorativa; papel à direita, com o formulário. Abaixo de `lg`, só o formulário com o wordmark em 48 px.

## Do's and Don'ts

### Do:

- **Do** usar a framboesa `#ab1638` só em ação primária, foco e prioridade alta.
- **Do** mostrar todo valor em reais em Fraunces e em verde, pendente ou não.
- **Do** manter a mesma estrutura de papéis nos dois temas; troque só os valores.
- **Do** manter o título da lista visível em 390 px e deixar as ações quebrarem para a linha de baixo.
- **Do** dar rótulo e nome acessível a todo controle só de ícone (`aria-label`).

### Don't:

- **Don't** usar sombra em cartões em repouso.
- **Don't** usar o verde como cor genérica de sucesso.
- **Don't** colocar cabeçalhos em caixa alta com espaçamento largo acima de números ou seções.
- **Don't** usar cantos de 24 px em campos e botões, nem 8 px em cartões.
- **Don't** repetir "Renomear" e "Excluir" como botões soltos em cada cartão; ficam no menu.
- **Don't** usar o acento do tema claro como texto abaixo de 4,5:1. A framboesa #ab1638 sobre o papel dá 6,26:1; não clareie o tom sem medir.
