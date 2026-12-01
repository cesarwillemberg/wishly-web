# Product

<!-- impeccable:product-schema 1 -->

> Escrito a partir do código e do `AGENTS.md` do repositório, sem entrevista com o dono. Os itens marcados **[inferido]** não foram confirmados por ele e valem como hipótese até serem revisados.

## Platform

web

## Users

- **Quem mantém a lista [inferido]:** pessoas no Brasil que querem dizer ao que gostariam de ganhar (aniversário, casa nova) e juntar produtos de várias lojas num só lugar. Usam no celular e no computador.
- **Quem presenteia [inferido]:** amigos e familiares que abrem um link recebido por WhatsApp, sem conta, e escolhem o que dar sem repetir o presente de outra pessoa.
- **Colaboradores:** pessoas convidadas por e-mail ou link para uma lista, como "Dono", "Pode editar" ou "Só pode ver".

## Product Purpose

O Wishly guarda listas de desejos com foto e preço lidos do link da loja. O dono compartilha a lista e quem presenteia reserva um item, para que ninguém compre o mesmo presente (a frase de entrada do site diz o mesmo). Sucesso, hoje, é uma lista completa em poucos toques e um presente reservado sem conversa paralela. [inferido]

## Positioning

- A foto, o nome e o preço vêm do link da loja, sem digitação manual (o item é salvo mesmo que a leitura falhe).
- Dono e editores só veem quem reservou quando a lista liga `show_reservations`; o backend esconde o resto, então a tela mostra exatamente o que recebe.
- Alerta de queda de preço por e-mail e no sino de avisos.

## Operating Context

- Idioma único: português do Brasil. Moeda padrão: real (`R$ 1.632,40`).
- Links curtos `/s/{code}` ficam no backend (Render) para pré-visualização no WhatsApp e links nativos de Android e iOS.
- O site é um PWA instalável (Serwist). Convidados chegam por link e podem não ter conta.
- O servidor gratuito pode levar cerca de um minuto para acordar na primeira chamada; a interface avisa isso.
- O app nativo em Flutter (`wishly-mobile`) será a versão para as lojas. O site e o app compartilham a mesma API e os mesmos tokens.

## Capabilities and Constraints

- Papéis: Dono (renomear, excluir, compartilhar, membros, ajustes), editor (itens e categorias), leitor (ler e reservar).
- Itens: nome, link, preço, prioridade (Quero muito, Quero, Talvez), categoria, observação, cor, tamanho, voltagem, quantidade, comprado, histórico de preço.
- Orçamento por lista e total "Falta comprar" por moeda.
- Convite por e-mail expira em sete dias; falha de envio nunca aparece como sucesso.
- O token de reserva nunca vai em URL nem em log.
- O JWT fica só no cookie httpOnly; o navegador não o lê.
- O banco aceita SQLite e Postgres; o site nunca expõe a URL da API.

## Brand Commitments

- Nome: **Wishly**, escrito em itálico serifado na interface.
- Tema claro, escuro ou do sistema, guardado em `wishly_theme` e compartilhado com o app Flutter.
- Os tokens vêm de `wishly-mobile/lib/theme/tokens.dart`; o site deve continuar compatível com eles.
- Rótulos de papel: "Dono", "Pode editar", "Só pode ver".

## Evidence on Hand

- Não há depoimentos, números de usuários, logotipos de clientes nem casos de uso reais no repositório. Não invente nenhum.
- Existe `public/og.jpg` e os ícones do PWA.
- A produção tem usuários reais; não crie contas nem itens lá para demonstrar nada.

## Product Principles

1. **Ninguém compra o mesmo presente.** Reservar é a ação mais importante de quem recebe o link; ela precisa funcionar sem conta e sem explicação.
2. **O servidor decide o que aparece.** A interface mostra o que recebe, sem recalcular permissões nem esconder dados por conta própria.
3. **Salvar primeiro, enriquecer depois.** Um item nunca se perde porque a loja falhou; o erro aparece e dá para tentar de novo.
4. **Cabe numa mão.** O fluxo principal funciona em 390 px, no escuro e no claro.
5. **Português claro.** Rótulos dizem a ação ("Comprar", "Eu vou dar esse"), e erros dizem o problema e o que fazer.

## Accessibility & Inclusion

- Campos com rótulo (visível ou `sr-only`), alvos de toque de pelo menos 40 px, foco visível com anel laranja, `prefers-color-scheme` respeitado.
- Texto secundário deve manter contraste mínimo de 4,5:1; há um ponto conhecido que não cumpre (ver DESIGN.md, "Do's and Don'ts").
