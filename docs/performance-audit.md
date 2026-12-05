# Auditoria de desempenho e imagens (2026-12-02)

Base: skill `react-best-practices` (Vercel). Branch `perf/images-webp-cache`.

## Causa da lentidão nas fotos dos cards

1. A resposta de foto de item saía com `Cache-Control: private, no-store`. Cada card que montava baixava a foto de novo, e o BFF recomprimia a imagem com `sharp` a cada pedido.
2. A saída preferida era AVIF (qualidade 50, até 1600 px). No servidor, AVIF custa de 3 a 4 vezes mais CPU que WebP.
3. A foto saía com até 1600 px para um card de cerca de 320 px (390 px no celular).

## Medições

Script: `node --experimental-strip-types scripts/bench-images.mjs`. Imagens sintéticas, por isso os tamanhos em KB não representam fotos reais; o tempo é o que vale. Mediana de 5 execuções, `compressImage` com `Accept` de navegador moderno.

| Entrada      | Antes (AVIF) | Depois (WebP, 800 px) |
| ------------ | ------------ | --------------------- |
| 800 px JPEG  | 369 ms       | 66 ms                 |
| 1600 px JPEG | 1009 ms      | 70 ms                 |
| 1600 px PNG  | 915 ms       | 86 ms                 |
| 3000 px JPEG | 648 ms       | 84 ms                 |
| 3000 px PNG  | 586 ms       | 161 ms                |

Verificação no build de produção: `node scripts/verify-image-headers.mjs` sobe uma API falsa e o `next start`, e lê os cabeçalhos reais.

| Caso                       | Tipo                    | Cache-Control                          |
| -------------------------- | ----------------------- | -------------------------------------- |
| Item com `?v`, aceita WebP | `image/webp`            | `private, max-age=31536000, immutable` |
| Item sem `?v`              | `image/webp`            | `private, no-store`                    |
| Item, cliente sem WebP     | original (`image/jpeg`) | `private, max-age=31536000, immutable` |
| Imagem pública             | `image/webp`            | `private, max-age=300`                 |

Uma foto de 3000x2000 chegou como WebP. Todas as respostas de imagem levam `Vary: accept`.

Não medido: LCP e peso real da lista no navegador. As fotos de itens locais dependem de uma loja alcançável (a API recusa endereços privados), e a produção só pode ser lida, sem criar itens. Também não foi verificado na Vercel nem em celular real.

## O que mudou

- `lib/image-compress.ts`: só WebP (qualidade 75), borda máxima 800 px. WebP pequeno passa sem recodificar. Cliente sem WebP recebe o original.
- `lib/image-cache.ts` e as duas rotas (`app/api/bff`, `app/api/public`): cache longo para foto de item com `?v=`, cache de 5 minutos para foto pública (o link não tem versão, e um link revogado deve parar de mostrar fotos logo).
- `components/lists/item-card.tsx` e `public-list.tsx`: `priority` (depreciado no Next 16) trocado por `loading="eager"` e `fetchPriority="high"` no primeiro card, `decoding="async"` em todos. O lazy load nos demais continua.
- Testes: `lib/image-compress.test.ts` e `lib/image-cache.test.ts`.

## Achados da auditoria, por regra

| Prioridade | Regra                                        | Situação                                                                                                                                                                                                       |
| ---------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Alta       | `server-` (CPU da imagem)                    | Corrigido nesta branch.                                                                                                                                                                                        |
| Alta       | cache do navegador                           | Corrigido nesta branch.                                                                                                                                                                                        |
| Média      | Versão da foto = `updated_at` do item        | Qualquer edição (comprar, reservar, prioridade) muda a URL e baixa a foto de novo para aquele item. É seguro, mas perde cache. Recomendação (API): expor um campo de versão só da imagem (`image_at` ou hash). |
| Média      | API baixa a foto da loja a cada pedido       | O cache em memória guarda só 24 imagens. Com o cache do navegador isso só pesa na primeira visita por foto. Recomendação (API): guardar a imagem já reduzida.                                                  |
| Baixa      | `rendering-content-visibility`               | Não usado. Pode ajudar listas com muitos itens, mas toca no dnd-kit e nos testes e2e; avaliar com medição no navegador antes.                                                                                  |
| Baixa      | Primeira foto só começa depois da hidratação | Os cards só aparecem após o React iniciar (decisão documentada no AGENTS.md por causa do WebKit). Sem ganho simples.                                                                                           |
| Ok         | `async-`, `bundle-`, `rerender-`             | Já cobertos: prefetch no servidor sem bloquear, recharts e dnd-kit sob demanda, cards em `memo`, busca com `useDeferredValue`, `lucide-react` com imports nomeados.                                            |

## Fora do escopo, registrado

- `e2e/layout.spec.ts` "Configurações can be reached from the account menu in the list sidebar" falha de forma intermitente no WebKit desktop (1 em 6 execuções; o item de menu não aparece em 60 s). O código é da sidebar (PR #31) e não tem relação com imagens. Não foi comparado com a `main`.

## Animações com GSAP (2026-12-03)

Branches `feat/motion-base`, `feat/motion-cards`, `feat/motion-micro` e `feat/motion-showcase`. Entraram `gsap` 3.15 e `@gsap/react` 2.1, sem o plugin Flip: o deslize dos cards é um FLIP só de posição feito com o núcleo (`components/motion/card-motion.tsx`), que não anima largura nem altura.

Medição: todo o JavaScript de `/_next/static` baixado até a rede ficar parada (build de produção, Chromium 1280×720, dona com 3 itens, onboarding desligado, contexto novo por página). Inclui os pedaços carregados depois da hidratação (dnd-kit para quem edita, diálogos pré-carregados), por isso os números são maiores que os de "primeira carga" medidos antes. Gzip calculado no próprio script.

| Página       | `main` (bruto / gzip) | Com animações (bruto / gzip) | Diferença (gzip) |
| ------------ | --------------------- | ---------------------------- | ---------------- |
| `/list/[id]` | 797 KB / 248 KB       | 880 KB / 279 KB              | +31 KB           |
| `/`          | 702 KB / 218 KB       | 779 KB / 247 KB              | +29 KB           |
| `/entrar`    | 525 KB / 158 KB       | 601 KB / 188 KB              | +30 KB           |

O custo ficou dentro do combinado (25 a 30 KB gzip). `/entrar` também paga, porque a lista de exemplo anima. Não medido: tempo de execução e LCP no navegador, Vercel e celular real.

## Página do participante do amigo secreto (2026-12-03)

Medição igual à das animações: todo o JavaScript de `/_next/static` baixado até a rede ficar parada, build de produção, Chromium 1280×720, contexto novo, gzip calculado no script.

| Página                              | Bruto  | Gzip   |
| ----------------------------------- | ------ | ------ |
| `/offline` (só o layout raiz)       | 611 KB | 191 KB |
| `/termos`                           | 626 KB | 197 KB |
| `/g/[slug]` (escolher nome)         | 652 KB | 206 KB |
| `/g/[slug]` (com nome, já sorteado) | 652 KB | 206 KB |
| `/entrar`                           | 671 KB | 213 KB |

A rota do participante custa cerca de 15 KB gzip além do layout raiz. A meta de 100 KB gzip do plano do amigo secreto não cabe: só os providers do layout raiz (React Query, tema, consentimento, analytics adiados, service worker, Insights) já passam de 190 KB. A página do participante não importa GSAP nem `components/motion`: a revelação é CSS (`.santa-reveal`) e os diálogos usam `PlainDialog` (`components/ui/plain-dialog.tsx`, entrada em CSS, `.plain-sheet`), que divide com o `Modal` só o contador de rolagem (`components/ui/scroll-lock.ts`). O número quase não muda porque o GSAP já chega pelo layout raiz (o aviso de nova versão em `components/service-worker.tsx` o usa). Para baixar perto de 100 KB seria preciso tirar peso do layout raiz, fora deste trabalho. Não medido: tempo de execução, LCP e celular real.

## Página inicial pública (landing, 2026-12-04)

Mesma medição: todo o JavaScript de `/_next/static` até a rede ficar parada, build de produção, Chromium 1280×720, contexto novo e sem sessão, gzip calculado no script.

| Página                        | Bruto  | Gzip   |
| ----------------------------- | ------ | ------ |
| `/offline` (só o layout raiz) | 612 KB | 192 KB |
| `/entrar`                     | 672 KB | 214 KB |
| `/` sem sessão (landing)      | 749 KB | 240 KB |

A landing custa cerca de 26 KB gzip a mais que `/entrar`. A página é gerada no build (`○ /inicio`) e quase toda é Server Component; o JavaScript a mais vem do menu de tema (Radix Dropdown), do `LandingReveal` e do link de preferências de cookies. O GSAP já chega pelo layout raiz. Se precisar baixar, o primeiro candidato é carregar o menu de tema sob demanda. Não medido: LCP, Vercel e celular real.
