# Wishly Web

Site do Wishly em Next.js. O app de Android e iOS continua em Flutter ([wishly-mobile](https://github.com/cesarwillemberg/wishly-mobile)). A API continua o FastAPI no Render ([wishly-core-api](https://github.com/cesarwillemberg/wishly-core-api)), sem rota nova.

Esta versão cobre a base (tema, entrar, criar conta, sessão) e as listas: criar, renomear, excluir, abrir o detalhe, adicionar e editar itens, marcar comprado, filtrar e reordenar no modo Manual. A tela de acesso da lista permite que donos gerenciem participantes, convites por e-mail, links de convite e compartilhamento público; editores e leitores consultam o acesso e podem sair da lista. A página pública `/l/{token}` mostra a lista em cards e deixa qualquer visitante reservar um item sem conta (“Eu vou dar esse”) e desfazer a reserva no mesmo navegador; o código de desfazer fica só no `localStorage` (`wishly_reservation_claims_v1`) e a identidade de quem reservou não aparece. Convites em `/c/{code}` têm prévia pública e aceite com conta. Em Configurações, cada pessoa troca nome, foto (com recorte), e-mail e senha e liga ou desliga os e-mails de queda de preço. O sino de avisos mostra as quedas de preço, cada item tem o histórico de preço em gráfico e o dono ajusta orçamento e reservas da lista em Ajustes. PWA, bookmarklet e o cutover continuam em etapas seguintes.

## Requisitos

- Node.js 26 (`engines` fixa `26.x`, a mesma versão usada no build da Vercel)
- npm

## Rodar localmente

```bash
cp .env.example .env.local   # PowerShell: Copy-Item .env.example .env.local
npm install
npm run dev
```

Com `API_BASE_URL` vazio o site fala com a API de produção. Para usar a API local (`python -m app` no `wishly-core-api`), preencha `API_BASE_URL=http://127.0.0.1:47231` no `.env.local`. O e2e passa a URL da sua própria API e não depende do `.env.local`.

Abra http://localhost:3000. A primeira chamada ao Render no plano gratuito pode levar cerca de um minuto enquanto o serviço acorda. A tela de entrar avisa isso e, se passar de 70 segundos, pede para tentar de novo.

`localhost` e `127.0.0.1` em qualquer porta já entram no regex de CORS do backend. O login deste site não depende disso: o browser fala só com o Next.js, e o servidor coloca o `Authorization: Bearer`.

## Variáveis de ambiente

Defina estas variáveis em `.env.local` e em Settings → Environment Variables na Vercel (Production e Preview). O `.env.local` fica só na sua máquina (o `.gitignore` ignora `.env*`); o `.env.example`, com os nomes e os valores vazios, é o único que vai para o git. Um valor vazio usa o padrão abaixo.

| Nome                        | Obrigatória | Valor                                                                                                                                                                                  |
| --------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `API_BASE_URL`              | sim         | Produção: `https://lista-desejos-backend.onrender.com` (sem barra no fim; também é o padrão). API local: `http://127.0.0.1:47231`. Só o servidor lê. Não use o prefixo `NEXT_PUBLIC_`. |
| `WISHLY_BFF_SECRET`         | não         | Mesmo valor de `WISHLY_BFF_SECRET` na API (16+ caracteres). Sem ele, todos os visitantes dividem o limite de tentativas do servidor.                                                   |
| `NEXT_PUBLIC_SITE_URL`      | não         | Origem canônica, sem barra no fim. Padrão: `https://wishly-web-sigma.vercel.app`. Entra em canonical, Open Graph e no sitemap.                                                         |
| `NEXT_PUBLIC_GA4_ID`        | não         | ID do GA4, no formato `G-XXXXXXXX`. Vazio não carrega o script.                                                                                                                        |
| `NEXT_PUBLIC_GOOGLE_ADS_ID` | não         | ID do Google Ads, no formato `AW-XXXXXXXX`. Vazio não carrega o script.                                                                                                                |
| `NEXT_PUBLIC_META_PIXEL_ID` | não         | ID numérico do Meta Pixel. Vazio não carrega o script.                                                                                                                                 |
| `NEXT_PUBLIC_CLARITY_ID`    | não         | ID do projeto no Microsoft Clarity. Vazio não carrega o script.                                                                                                                        |
| `CEP_VIACEP_URL`            | não         | Base do ViaCEP. Padrão: `https://viacep.com.br/ws`. Só o servidor lê; o e2e aponta para um servidor falso.                                                                             |
| `CEP_BRASILAPI_URL`         | não         | Base da BrasilAPI, usada quando o ViaCEP não acha o CEP ou cai. Padrão: `https://brasilapi.com.br/api/cep/v2`.                                                                         |

Os quatro pixels ficam de fora do HTML inicial. O navegador só pede o JavaScript de cada um depois do primeiro `pointerdown`, `keydown`, `scroll` ou `touchstart`. Não há espera ociosa: sem interação, nenhum desses scripts entra na página. Um ID vazio ou fora do formato do fornecedor também não é injetado.

## Cookies e consentimento

Na primeira visita um aviso pede a escolha sobre cookies de **estatísticas** (GA4, Clarity) e de **marketing** (Google Ads, Meta Pixel). Os necessários (sessão, cadastro pendente e a própria escolha) ficam sempre ativos. A escolha vive no cookie `wishly_consent` (12 meses) e muda em Configurações ou no link “Preferências de cookies” das páginas legais. Sem escolha, nenhuma ferramenta de terceiros carrega. Regras em `lib/consent.ts`. Ao acrescentar uma ferramenta, defina a categoria, as origens na CSP (`lib/csp.ts`), a seção 10 de `lib/legal-text.ts` e aumente `CONSENT_VERSION`.

## Scripts

```bash
npm run dev            # desenvolvimento
npm run build          # produção
npm run start          # servir o build
npm run lint           # ESLint
npm run format         # Prettier
npm test               # rotas hash, conta, pixels e o JSON-LD
npm run e2e             # bateria Playwright (veja abaixo)
npm run e2e:report      # abre o último relatório HTML
npm run api:generate   # regera lib/api/schema.d.ts a partir de openapi/wishly.json
```

O spec em `openapi/wishly.json` é uma cópia de `https://lista-desejos-backend.onrender.com/openapi.json`. As respostas de autenticação não estão tipadas nesse spec (o FastAPI devolve `{}`). O cliente gerado cobre os caminhos e os corpos; `lib/api/parse.ts` lê o JSON real (`token` e `user`).

## Testes de ponta a ponta (Playwright)

A bateria em `e2e/` abre o site de verdade, em Chromium e WebKit, em tela de computador (1280×720) e de celular (390×864). Ela cobre entrar e sair, listas e itens, filtros, ordem manual, leitura de preço pendente, reservas (visitante e membro), convites, acesso, a página pública, conta (nome, foto, e-mail, senha, alertas, tema), sino de avisos, histórico de preço, ajustes da lista, redirects de hash e os links curtos da API. As telas principais também são conferidas nos temas claro e escuro, sem rolagem lateral.

Antes da primeira vez:

```bash
npm install
npx playwright install chromium webkit
```

A API fica em `../wishly-core-api` e precisa de um ambiente Python com as dependências instaladas (`python -m venv .venv` e `pip install -r requirements.txt` nessa pasta; o pacote opcional `psycopg`, usado só com Postgres, pode ficar de fora). Para usar outro caminho, defina `WISHLY_API_DIR` e, se preciso, `WISHLY_API_PYTHON`.

```bash
npm run e2e                                  # tudo, nos quatro projetos
npx playwright test --project=webkit-phone   # um projeto
npx playwright test e2e/account.spec.ts      # um arquivo
```

O Playwright sobe sozinho a API (porta 47300, SQLite novo em `e2e/.tmp/`) e o site (porta 3100, com `npm run build`), então não use o servidor de desenvolvimento nem as portas de sempre. Para reaproveitar servidores já ligados, use `E2E_REUSE=1`. A API de teste liga com os limites de taxa desligados, e os itens são criados direto no banco por `e2e/support/seed.py`, porque criar item pela API exige uma loja real acessível.

O WebKit do Playwright ajuda a achar diferenças de layout e de CSS em relação ao Chromium, mas não é o Safari do iPhone: a barra do navegador, o teclado do iOS e o PWA instalado ainda pedem um aparelho ou o simulador.

## Deploy na Vercel (Hobby)

1. Importe este repositório na Vercel. O framework é Next.js. Deixe os comandos de build e o diretório padrão.
2. Em Settings → Environment Variables, defina `API_BASE_URL` com a URL acima, para Production e Preview. Se o domínio canônico não for `https://wishly-web-sigma.vercel.app`, defina também `NEXT_PUBLIC_SITE_URL`. Os IDs de GA4, Google Ads, Meta Pixel e Clarity são opcionais: sem eles o site não chama esses serviços.
3. Faça o deploy. O plano Hobby serve o App Router com os Route Handlers.

Não é preciso `output: 'export'`. O site precisa do servidor para o cookie httpOnly.

### CORS no Render

O browser desta versão não chama o Render. Mesmo assim, a origem da Vercel precisa entrar em `CORS_ORIGINS` antes de qualquer chamada direta do browser (o site Flutter em paralelo, e o cutover). O backend monta a lista em `app/main.py` do wishly-core-api:

- `CORS_ORIGINS` é uma lista separada por vírgula. Cada origem é cortada e perde a barra do fim. Se a variável não existir, o padrão é `https://cesarwillemberg.github.io`.
- `https://cesarwillemberg.github.io` é sempre incluída de novo, mesmo se você não repetir.
- Além da lista, este regex já é aceito, sem variável:

```text
https?://(localhost|127\.0\.0\.1)(:\d+)?|chrome-extension://[\w-]+|moz-extension://[\w-]+
```

`*.vercel.app` não entra nesse regex, e `allow_origins` não aceita curinga. Inclua a origem exata, sem barra no fim:

```text
CORS_ORIGINS=https://SEU-PROJETO.vercel.app,https://cesarwillemberg.github.io
```

Cada preview (`https://wishly-web-git-….vercel.app`) também é uma origem diferente. Acrescente a que for usar no browser, ou use um domínio fixo. Métodos e cabeçalhos já estão em `*`.

Não mude `PUBLIC_SHORT_BASE`. Ele continua `https://lista-desejos-backend.onrender.com`, porque os links curtos `/s/` e `/c/` e os deep links do app apontam para lá.

`PUBLIC_WEB_BASE` hoje cai em `https://cesarwillemberg.github.io/wishly-mobile` quando não está definida. Os HTML de `/s/{code}` e `/c/{code}` redirecionam para `PUBLIC_WEB_BASE/#/l/…` e `#/c/…`. Este site lê esse hash e abre o caminho equivalente, então os links antigos funcionam mesmo antes de trocar a variável. Na hora de trocar o site canônico, defina `PUBLIC_WEB_BASE` com a origem da Vercel, sem barra no fim.

O limite de login no Render é 20 tentativas por minuto por IP visto pelo FastAPI (`WISHLY_AUTH_RATE`). Com o BFF, esse IP é o da Vercel, não o de cada visitante.

## Rotas

| Caminho                                                        | Quem entra                                  | Hash antigo do Flutter       |
| -------------------------------------------------------------- | ------------------------------------------- | ---------------------------- |
| `/entrar`                                                      | público                                     | —                            |
| `/cadastro`                                                    | público                                     | —                            |
| `/confirmar-email`                                             | cadastro pendente (cookie `wishly_pending`) | —                            |
| `/esqueci-senha`                                               | público                                     | —                            |
| `/redefinir-senha#t=…`                                         | público (link do e-mail)                    | —                            |
| `/termos`, `/privacidade`                                      | público                                     | —                            |
| `/`                                                            | sem sessão: landing; com sessão: as listas  | `#/`                         |
| `/listas`                                                      | conta                                       | —                            |
| `/configuracoes`                                               | conta                                       | `#/configuracoes`            |
| `/list/{id}`                                                   | conta                                       | `#/list/{id}`                |
| `/list/{id}/acesso`                                            | conta                                       | —                            |
| `/compartilhar?url=&title=`                                    | conta                                       | `#/compartilhar?url=&title=` |
| `/l/{token}`                                                   | público                                     | `#/l/{token}`                |
| `/c/{code}`                                                    | público                                     | `#/c/{code}`                 |
| `/amigo-secreto`, `/amigo-secreto/novo`, `/amigo-secreto/{id}` | conta                                       | —                            |
| `/eventos`, `/eventos/novo`                                    | conta                                       | —                            |
| `/eventos/novo/{tipo}`, `/eventos/{id}`                        | conta                                       | —                            |
| `/e/{slug}`                                                    | público, sem conta                          | —                            |
| `/g/{slug}` (`#p=` com o link pessoal)                         | público, sem conta                          | —                            |
| `/plano`, `/plano/obrigado?session_id=`                        | conta                                       | —                            |

O hash não chega ao servidor. Um script no layout troca `#/…` pelo caminho antes da página assentar. Links `/s/` e `/c/` do Render que ainda mandam para `#/l/` e `#/c/` caem na rota certa.

A sessão é o cookie httpOnly `wishly_session` (`Secure` em HTTPS, `SameSite=Lax`). Com "Manter conectado" ele dura 30 dias; sem, é um cookie de sessão (some ao fechar o navegador) e o token vale 12 horas. O JavaScript da página não vê o JWT. Trocar a senha no backend invalida o token pelo `token_version`; a próxima página pede para entrar de novo.

### Página inicial (landing)

- Sem o cookie `wishly_session`, o `proxy.ts` reescreve `/` para `app/inicio/page.tsx`; o endereço continua `/`. Com o cookie, `/` são as listas, como antes. Uma visita direta a `/inicio` volta para `/`. O Next passa a reescrita de novo pelo proxy, que a deixa seguir pelo cabeçalho `x-wishly-landing`.
- A página não depende de quem visita, então é gerada no build (`○ /inicio`). Metadados próprios com `canonical: "/"`, JSON-LD `FAQPage`, `robots.txt` com `Allow: /$` e `/` no sitemap. As outras rotas continuam fechadas para buscadores.
- Textos, passos, perguntas e funções ficam em `lib/landing.ts` (com teste em `lib/landing.test.ts`). Preços e limites vêm de `lib/plans.ts` (`PLAN_FEATURES`, `PLUS_PRICES`, `PASS_PRICES`): mudou lá, muda na landing. Sem sessão não há `billing/offers`, então os valores são os fixos.
- Seções em `components/landing/`: cabeçalho, topo com a lista de exemplo (`SamplePreview`), como funciona, funções com desenhos, amigo secreto, planos, perguntas, convite final e rodapé. `PlanCard` (`components/plans/plan-card.tsx`) é o mesmo de `/plano`.
- Os desenhos (`components/landing/illustrations.tsx`) são feitos com as cores do tema, `aria-hidden` e só com `div`/`p`/`span`: nada de `article`, título ou link.
- "Assinar o Plus" leva a `/cadastro?next=%2Fplano` e "Criar um amigo secreto" a `/cadastro?next=%2Famigo-secreto%2Fnovo`. A extensão do navegador aparece com "Em breve", porque não está em nenhuma loja.
- `LandingReveal` (`components/landing/reveal.tsx`) faz aparecer os blocos `[data-reveal]` que começam abaixo da tela. Sem JavaScript ou com `prefers-reduced-motion`, nada se mexe. As grades usam `grid-cols-1` (`minmax(0, 1fr)`) no celular; sem isso, o endereço comprido do desenho alargava a página.
- Quem instalar o PWA sem ter entrado abre a landing (`start_url` é `/`). O e2e é `e2e/landing.spec.ts`.

### Cadastro, confirmação e recuperação

- O cadastro tem três etapas (`components/auth/signup-form.tsx`, regras em `lib/signup.ts`, `lib/cpf.ts`, `lib/cep.ts`, `lib/password-policy.ts`). A API repete todas as regras e decide.
- O CEP é consultado no servidor (`app/api/cep/[cep]`: ViaCEP, depois BrasilAPI), então a CSP continua em `connect-src 'self'`.
- Depois do cadastro, ou ao entrar com um e-mail não confirmado, o token de pendência fica no cookie httpOnly `wishly_pending` (1 hora) e só abre `/confirmar-email`.
- O link de recuperação leva o token depois do `#`, que não chega a servidor nem a `Referer`. A página tira o token do endereço depois de usar.
- O medidor de força usa zxcvbn-ts com dicionário pt-BR (`lib/zxcvbn.ts`), carregado por `import()` só quando a pessoa digita uma senha.
- Termos e Política (`lib/legal.ts`, `lib/legal-text.ts`) são um rascunho. Um `[PREENCHER]` que sobrar quebra o build de produção (`VERCEL_ENV=production`). Mudou o texto? Troque a versão aqui e em `wishly-core-api/app/account_rules.py`.
- O e2e lê os códigos e links nos arquivos que a API grava em `e2e/.tmp/outbox` (`WISHLY_MAIL_OUTBOX`).

O tema fica no navegador, na chave `wishly_theme` (`system`, `light` ou `dark`), a mesma do app Flutter.

### Amigo secreto

- Organizador (conta): `/amigo-secreto` lista os grupos, `/amigo-secreto/novo` é o assistente em 3 passos (rascunho em `sessionStorage`, só o nome é obrigatório) e `/amigo-secreto/{id}` é o painel (convite por `wa.me`, quem entrou, restrições, sortear, sortear de novo, reabrir, liberar nome, "Lembrar quem não viu", editar dados, excluir). Componentes em `components/secret-santa/`; regras puras em `lib/secret-santa.ts`; chamadas em `lib/client-api.ts`.
- Participante (sem conta): `/g/{slug}` pelo BFF público (`lib/santa-public-client.ts`). O token pessoal fica só no `localStorage` (`wishly_secret_santa_v1`, `lib/secret-santa-token.ts`) e vai no cabeçalho `x-participant-token`. O link pessoal leva o token depois de `#p=`; a página guarda e limpa o endereço com `history.replaceState`. "Usar uma lista minha" e a lista das listas usam o BFF autenticado com chamadas próprias que não mandam para `/api/auth/clear` num 401.
- Segurança: o BFF público aceita só os caminhos de `santaMethodAllowed` (`lib/public-bff-path.ts`), repassa `x-participant-token` só em `me/*` e só `v`/`sig` na foto assinada. BotID protege `claim`, `join` e o PUT de `me/email`. `/g/*` sai com `Referrer-Policy: no-referrer`, o Insights troca o slug por `[slug]` e o preview (OG) mostra só o nome do grupo.
- A revelação é CSS (`.santa-reveal` em `globals.css`, desligada com `prefers-reduced-motion`). O tamanho do JS da página está em `docs/performance-audit.md`.
- Organizador participando: "Eu também participo" no assistente (marcado por padrão, `organizer_index`), ou "Esse sou eu" / "Não sou eu" e "Incluir meu nome" no painel (`PUT secret-santa/groups/{id}/me`). A pessoa ligada à conta abre `/g/{slug}` logada, sem escolher o nome nem link: a página chama `fetchAccountMe` pelo BFF autenticado (`me`, `me/viewed`, `me/wishes`, `me/list`; nunca `me/email`) quando não há token no `#p=` nem no navegador. Um token sempre ganha da conta. Ali não aparecem o link pessoal nem o e-mail.
- Faixa de valor: só avisa. O formulário do desejo mostra "Fora do valor combinado (…). Dá para salvar mesmo assim." e os itens fora da faixa (desejos e itens em reais da lista ligada) ganham a marca "Fora do valor combinado" para o participante e para quem o tirou (`budgetStatus`, `linkedItemCents` em `lib/secret-santa.ts`). A marca é calculada na tela, então mudar a faixa vale na hora.
- A data de exclusão aparece na revisão do assistente, no painel, no rodapé de `/g/{slug}` e nos e-mails. O e2e é `e2e/secret-santa.spec.ts`; a API precisa estar num branch com a migração 016.
- Participante com conta: logado, "Quem é você?" mostra "Guardar na minha conta Wishly" (marcado por padrão; desmarque ao escolher por outra pessoa). Marcado, `claim` e `join` vão pelo BFF autenticado, o nome fica ligado à conta, nenhum token vai para o `localStorage` e o grupo entra em "Meus eventos". Com um token do navegador e sessão, "Salvar na minha conta" troca o token pela conta (`POST me/account`). Ligado pela conta e sem ser o organizador (`SantaMe.organizer`), "Remover da minha conta" devolve um link pessoal novo, guardado no navegador (`DELETE me/account`).

### Suas listas

- Na tela inicial, "Suas listas" mostra as 6 primeiras listas na ordem da API, da última alterada para a mais antiga (`homeLists` em `lib/lists.ts`). O cabeçalho da seção tem "Ver todas" (com pelo menos uma lista) e "Nova lista". O header do site não tem mais o botão de criar lista.
- `/listas` (`components/lists/all-lists-page.tsx`) mostra todas, em "Minhas listas" (as que a conta é dona, compartilhadas ou não) e "Compartilhadas comigo" (de outras pessoas, como editor ou leitor), com busca pelo nome que ignora acentos e maiúsculas (`searchLists`, `splitLists`). Não tem tour nem "Primeiros passos".
- Cartões, "Nova lista" e os diálogos de criar, renomear e excluir ficam em `components/lists/list-cards.tsx`, usados pelas duas telas. O e2e é `e2e/all-lists.spec.ts`.

### Meus eventos

- A seção "Meus eventos" fica abaixo das listas na tela inicial (`components/events/home-events.tsx`): até 3 eventos, sem os que aconteceram há mais de 7 dias (`homeEvents` em `lib/events.ts`), "Ver todos" e "Criar evento". Sem eventos, um card vazio com o botão.
- "Criar evento" (na seção e em `/eventos`) leva a `/eventos/novo` (`components/events/new-event-page.tsx`), um card por tipo a partir de `EVENT_TYPES` em `lib/events.ts`: Amigo secreto, Chá de bebê, Aniversário, Vaquinha, Ajuda, Doação e Outro (os ids são as categorias da API). Só o tipo com `href` é link: o amigo secreto abre `/amigo-secreto/novo` e cada evento personalizado abre `/eventos/novo/{tipo}`. Um tipo sem `href` aparece esmaecido com "Em breve", sem link nem botão. Os ícones dos tipos ficam em `components/events/event-icons.tsx`, os mesmos dos cards.
- `/eventos` (`components/events/events-page.tsx`) mostra todos, em "Próximos" (também os sem data) e "Já aconteceram" (`splitEvents`). No menu da conta, "Meus eventos" substituiu "Amigo secreto"; `/amigo-secreto` continua existindo.
- Os dados vêm de `GET me/events` (`fetchEvents`, chave `EVENTS_KEY`). A API escreve os textos de status; o site escolhe o link (`eventHref`: o organizador vai ao painel, `/amigo-secreto/{id}` ou `/eventos/{id}`; o participante a `/g/{slug}` ou `/e/{slug}`) e o ícone (`components/events/event-icons.tsx`). Um tipo que o site não conhece é descartado em `parseEvents`. Tudo que muda um grupo invalida `EVENTS_KEY`.
- Cards e skeletons nunca são `article` nem `h3`. O e2e é `e2e/events.spec.ts`; a API precisa estar num branch com a migração 021.

### Eventos personalizados

Chá de bebê, Aniversário, Vaquinha, Ajuda, Doação e Outro (a API precisa da migração 023; detalhes no README da API, "Custom events").

- Criar (conta): `/eventos/novo/{tipo}` (`components/custom-events/create-event.tsx`). Um formulário só, com os campos do tipo a partir de `KIND_INFO` em `lib/custom-events.ts` (as mesmas regras de `app/event_kinds/`, em `eventFormBody`), Pix com aviso para chave CPF, os interruptores "Mostrar quem confirmou" e "Mostrar recados" (desligados) e "Receber resumo diário por e-mail" (ligado), e a lista: nenhuma, uma lista sua ou "Criar uma lista nova". No limite de listas do plano grátis, "Criar uma lista nova" fica desligada e a API responderia 402. O rascunho do formulário fica em `sessionStorage`.
- Publicar: com Wishly Plus o evento nasce publicado ("Criar e publicar"). Sem ele, nasce rascunho e o painel oferece o passe de evento (`pass_event`, cartão ou Pix, `startCheckout`); `/plano/obrigado` volta ao evento. Vale também para contas antigas. Quando o Plus acaba, o painel mostra "Só para leitura" e oferece o passe para liberar a edição.
- Painel (conta): `/eventos/{id}` (`components/custom-events/organizer-event-panel.tsx`, chave `["custom-event", id]`): publicar, convidar (`wa.me` e copiar o link `/e/{slug}`), encerrar e reabrir as respostas, meta com barra (o valor arrecadado é marcado à mão em Editar), detalhes e edição, lista vinculada (vincular, trocar, desvincular, criar), o Pix, as respostas (apagar recado, remover) e apagar o evento. Chamadas em `lib/client-api.ts`; tudo que muda um evento invalida `EVENTS_KEY`.
- Página pública (sem conta): `/e/{slug}` (`components/custom-events/public-event-page.tsx`, `lib/event-public-client.ts`). Mostra os dados do tipo, o Pix (chave, "Copiar chave", "Pix copia e cola" e o QR estático desenhado no navegador com `qrcode`, BR Code em `lib/pix.ts`), "Confirme a presença" (nome, Vou/Talvez/Não vou e recado), a lista com "Reservar"/"Desfazer" e, se o organizador ligou, quem vai e os recados. O token do convidado fica no `localStorage` (`wishly_event_guest_v1`) e vai em `x-guest-token`; as reservas usam `lib/public-claims.ts` com a chave `event-{slug}`. Com sessão, "Guardar na minha conta Wishly" responde pelo BFF autenticado, e "Salvar na minha conta" troca o token pela conta; o evento entra em "Meus eventos" como Participante.
- Segurança: o BFF público aceita só os caminhos de `eventMethodAllowed` e repassa `x-guest-token` só em `me`; BotID protege o POST de `guests` e das reservas. `/e/*` sai com `Referrer-Policy: no-referrer`, o Insights troca o slug por `[slug]` e o preview mostra só o nome e o tipo do evento, nunca o Pix nem quem respondeu.
- O sino mostra "Abrir evento" nas notificações com `event_id`. O e2e é `e2e/custom-events.spec.ts`.

### Planos e Wishly Plus

- Os limites e a cobrança são da API (README do `wishly-core-api`, "Plans and Wishly Plus"). Nada é limitado até `WISHLY_PLANS_START` no Render.
- Um limite volta como `402` com a mensagem da API. `PlanLimitNotice` (`components/plans/plan-limit.tsx`) mostra a mensagem com o link para `/plano` no diálogo e na barra lateral de nova lista, na página de acesso, no aceite de convite e no amigo secreto. Regras puras em `lib/plans.ts`.
- `/configuracoes` ganha a seção "Plano" (`id="plano"`, uso e limites) só quando os planos valem ou a conta tem Plus. Depois do Plus, ela deixa escolher as listas que continuam editáveis (`PUT me/plan/editable-lists`). Uma lista só leitura (`writable: false`) mostra o aviso e esconde "Novo item", "Categorias" e "Ajustes".
- Os dois menus da conta (cabeçalho e barra lateral da lista) mostram "Wishly Plus", em destaque e no topo, com link para `/plano`, só quando `offerPlus` (plano grátis com os planos valendo). O item vem de `components/plans/plus-menu-item.tsx`; `usePlusOffer` lê `me/plan` no componente dono do menu, porque o conteúdo do menu só monta ao abrir.
- Assinar: `/plano` pede `billing/checkout` e manda o navegador para a página da Stripe (`isStripeUrl` aceita só `checkout.stripe.com` e `billing.stripe.com`); nenhum script da Stripe entra no site, então a CSP não muda. A volta é `/plano/obrigado`, que chama `billing/sync` a cada 3 segundos por até um minuto (um Pix demora). "Gerenciar assinatura" abre o portal da Stripe.
- Sem `STRIPE_SECRET_KEY` na API, `billing/offers` responde `available: false` e os botões ficam desligados ("A assinatura abre em breve.").
- Passes em `/plano` (`components/plans/pass-shop.tsx`): os dois passes aparecem para todos, com o preço da Stripe (ou o fixo de `PASS_PRICES`). Só a conta grátis com os planos valendo compra (`passSaleMode` em `lib/plans.ts`, a mesma regra de `offerPass`): escolhe a lista ou o grupo (`passTargets`: só listas de que é dona e grupos que organiza, sem os que já têm passe), Cartão ou Pix, e "Liberar lista"/"Liberar grupo". O checkout manda `back: "plano"`, então quem desiste na Stripe volta para `/plano`; o `EventPass` dos ajustes da lista e do painel do grupo não manda e volta para lá. Com o Plus, aparece "O Wishly Plus já tira esses limites…" sem compra. "Seus passes" lista `plan.passes` com o nome e a data (`livePassRows`); um passe de lista ou grupo apagado fica como "Lista excluída"/"Grupo excluído", sem link. `lists` e `santa-groups` só são lidos quando há compra ou passe. O botão depende da oferta do passe, não de `available`.
- O e2e é `e2e/plans.spec.ts`: a API de teste roda sem os planos ligados, então os 402, a Stripe e o plano são respondidos no navegador com `page.route`; `setPlan` no `e2e/support/api.ts` põe uma conta no Plus pelo banco.
