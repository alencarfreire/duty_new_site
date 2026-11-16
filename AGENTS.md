# AGENTS.md

Site institucional da Duty Connections Corp. (contractor mecânica, Boston/MA/NH).
HTML/CSS/JS estático escrito à mão, sem framework e sem bundler de JS. Deploy
Dokploy + nginx (`Dockerfile`, `nginx.conf`); branch `main`. O estado do que está
no ar não é verificável daqui — trate a config como intenção, não como espelho.

Contexto mais profundo já escrito no repo: `.agents/skills/duty-site-squad/SKILL.md`
e `.agents/skills/duty-new-site-squad/`. Este arquivo é o resumo operacional.

## Antes de qualquer `git clean`/`checkout -- .`/`stash`

**O backend não está versionado.** Enquanto `git ls-files api` sair vazio, `api/`
(seu `server.mjs`, o `Dockerfile`), `docker-compose.yml` e `.env.example` existem
só no working tree. Um `git clean -fd`, `git checkout -- .` ou clone novo apaga o
endpoint de estimate sem deixar rastro. Confira com `git ls-files api | wc -l`
antes de limpar qualquer coisa, e não assuma que `main` contém o que está rodando.

## Mapa

| Caminho | Papel |
| :--- | :--- |
| `*.html` na raiz | As páginas (hoje 7; confira com `ls *.html`). HTML escrito à mão é o artefato de produção |
| `styles.css` | CSS autoral: tokens da marca (`:root,[data-theme="duty"]`), `.btn`, `.od-*` |
| `ui.css` | Entrada do Tailwind 4: `source(none)` + um `@source` por página + daisyUI |
| `assets/vendor/ui.css` | **Gerado** por `npm run build:css`, commitado |
| `script.js` | Menu mobile, animações de entrada e formulário de estimate; roda nas 7 páginas |
| `api/server.mjs` | Único backend: `POST /api/estimate` → Brevo. Node puro, imports só `node:http`/`node:https` |
| `nginx.conf`, `Dockerfile`, `docker-compose.yml` | Deploy. Só mexer com motivo e build Docker real |
| `assets/{brand,fonts,original,generated,stock}` | Logo/favicons, Manrope self-hosted, imagens + `credits.json` de proveniência |
| `sitemap.xml` | As 7 URLs (index como `/`) |

## Comandos

```bash
npm ci                                        # instala tailwind + daisyui
npm run build:css                             # regenera assets/vendor/ui.css (commit o resultado)
node api/server.mjs                           # API local; PORT opcional (default 3000)
docker compose up --build                     # site em :8080 (WEB_PORT), API em api:3000, /api/ proxyado
python3 -m http.server 4321                   # só as páginas; POST em /api/* → 501
DOCKER_BUILDKIT=0 docker build -t duty-site:verify .   # BuildKit quebra aqui (docker-credential-osxkeychain)
```

Sem `BREVO_API_KEY`, `LEAD_TO` e `LEAD_FROM` (ver `.env.example`; o compose lê do
`.env`, que não está no checkout) a API **sobe normal** e responde 503
`unconfigured` — não é crash, e o site continua servindo.

Não existe CI, teste, lint, typecheck, formatter nem etapa de template. Não
invente essas etapas nem adicione tooling sem pedido explícito.

## Armadilhas que derrubam a entrega

1. **`assets/vendor/ui.css` é saída de build.** Nunca editar à mão; mudança de
   classe/token vai em `ui.css` ou `styles.css` + `npm run build:css`. `git diff`
   nele só detecta drift não commitado — para saber se está em dia, rebuild e
   compare.
2. **Tailwind só enxerga o que está listado.** `source(none)` desliga o
   autodetect: sem a linha `@source` da página, os componentes daisyUI dela não
   são gerados (o CSS cai de ~29 KB para ~4 KB e somem `.btn`, `.input`,
   `.select`, `.textarea`) — classes de `styles.css` não dependem disso, por isso
   o defeito passa despercebido. E o daisyUI está restrito a
   `include: button, input, select, textarea` com `themes: false`: qualquer outra
   classe daisyUI (`card`, `navbar`) simplesmente não existe, e classes usadas só
   em `script.js` também não são escaneadas.
3. **`<head>`, nav, footer e o `<style>` inline "OD-LAYOUT-PRIMITIVES" são
   duplicados nas páginas** (~4 KB por página, marcador `/* /OD-LAYOUT-PRIMITIVES v1 */`).
   Mudança de chrome = edição idêntica em todas. Paridade do `<head>`: normalizar
   removendo `title`, `description`, `canonical`, `og:*`, `twitter:*` — o resto
   deve bater. Exceção legítima: `aria-current="page"` no header, presente só em
   `index`, `services`, `process` e `client-success` (Plumbing/Heating não estão
   no nav desktop). O bloco inline é load-bearing: é ele que garante
   `[hidden] { display: none !important }`, sem o qual `.btn { display:inline-flex }`
   do daisyUI mostra os blocos que o JS esconde.
4. **`script.js` exige `#menu-toggle` e `#mobile-menu` em toda página.** É um IIFE
   único, sem null-check: faltando o id, o TypeError mata também o código do
   formulário que vem depois.
5. **Campo novo no formulário toca 4 arquivos.** `estimate.html` (input com `id`+`name`
   e o `<p id="X-error">`), `script.js` (`labels` — sem entrada, `labels[field.id].toLowerCase()`
   lança TypeError), `api/server.mjs` (`LIMITS`; chave fora do whitelist → 422) e,
   conforme o caso, `REQUIRED` e `buildEmail`.
6. **O formulário tem dois caminhos e o com JS tem duas etapas.** Com JS: `submit`
   é interceptado, monta preview e o envio real só sai no clique de `#send-request`
   (`fetch` JSON). Sem JS: o mesmo form faz POST `form-urlencoded` com
   `action="/api/estimate"` (botão só dentro de `<noscript>`, form `novalidate`,
   zero validação no cliente) e a API responde **HTML**, não JSON. Mexer num
   caminho exige manter o outro.
7. **Honeypot `_gotcha`.** Fica fora de `fields`/preview/download (não é campo
   real, não tem `labels`), mas **é re-injetado no payload** em `script.js:149`;
   a API confere antes de tudo e responde 200 falso sem enviar e-mail. Está no
   whitelist `LIMITS` de propósito — removê-lo do payload desliga o anti-spam em
   silêncio. Chave fora de `LIMITS` → 422.
8. **`canonical`/`og:url`:** as 6 páginas internas usam
   `https://www.dutyconnections.com/<pagina>.html`; **`index.html` usa `https://www.dutyconnections.com/`
   (sem `.html`)**, igual ao `sitemap.xml`. Não "padronize".
9. **`set $api_upstream http://api:3000` + `resolver 127.0.0.11` são propositais.**
   Em deploy single-container do Dokploy não existe host `api`; com upstream
   literal o nginx não sobe e derruba o site inteiro. O preço: em ambiente sem
   esse DNS o `/api/*` não falha rápido — trava ~30 s no resolver e só então 502.
10. **CSS/JS ficam 7 dias em cache sem fingerprint** (`expires 7d`, `nginx.conf`).
    "Mudei o estilo e não apareceu" é isso: hard refresh, não bug.
11. **Rate limit de 5 req/10 min por IP, em memória.** Testar o formulário 6× local
    gera 429 (`rate_limited`) que some ao reiniciar a API. A checagem vem antes da
    validação, então payload inválido também consome cota. O IP vem de
    `X-Forwarded-For`, que o nginx sobrescreve com `$remote_addr`.
12. **Dois limites de tamanho:** `client_max_body_size 20k` (nginx) > `MAX_BODY`
    16 KB (API). Entre 16.385 B e 20.480 B o 413 vem da API em JSON; acima disso o
    nginx corta antes com 413 em HTML. `script.js` só trata 422 e 429.
13. **Tudo que está na raiz é publicado.** O `Dockerfile` faz `COPY . /usr/share/nginx/html`
    sem `deny`: `AGENTS.md`, `nginx.conf`, `.env.example` e os diretórios de
    ferramentas já são servidos com 200. Nunca deixe rascunho, dump ou arquivo com
    token na raiz.
14. **Conteúdo só do que já está publicado.** Proibido inventar telefone, e-mail,
    endereço, licença, certificação, prazo, preço, depoimento ou case.
    `client-success.html` é "Coming Soon" — não preencher. Copy em inglês dos EUA,
    sem resíduo brasileiro (`+55`, `wa.me/55`, "agendar consulta") — e isso inclui
    os textos de `script.js` e o fallback HTML da API, não só o HTML.
15. **Imagens de `assets/generated` são ilustrações de IA:** `alt` começando com
    "AI-generated illustration", derivadas 480/800/1600 webp + jpg e `credits.json`
    com prompt. Exceções com proveniência própria — logo (`assets/brand/credits.json`,
    "Official logo supplied") e `assets/original/about.webp`, cujo `alt` é
    deliberadamente "Company image from the Duty Connections About section".
    `assets/stock/credits.json` registra fotos Pexels já removidas: é licença, não
    caminho quebrado.
16. **Acessibilidade é requisito, não polimento:** skip link, um `h1` por página,
    `aria-expanded`/`aria-controls` no menu, `role="alert"` no `#error-summary`,
    `aria-live="polite"` em `#request-result`, `role="status"` em `#send-status` e
    `#download-status`, foco visível.
17. **Página nova exige três coisas:** linha `@source` em `ui.css`, entrada em
    `sitemap.xml` e o chrome copiado igual às outras.
18. **Sem dependência nova** sem pedido explícito (devDeps: só Tailwind CLI,
    Tailwind e daisyUI).

## Antes de dizer que terminou

```bash
npm run build:css && git diff --stat assets/vendor/ui.css   # vazio = CSS gerado em dia
for f in *.html; do printf '%s %s\n' "$f" "$(grep -o '<h1' "$f" | wc -l | tr -d ' ')"; done   # 1 em cada, sem página sumindo do output
rg -n '\+55|wa\.me/55|jivochat|agendar|lista selecionada' *.html script.js api/server.mjs
DOCKER_BUILDKIT=0 docker build -t duty-site:verify . && docker run -d --rm --name duty-verify -p 8089:80 duty-site:verify
```

Sem browser disponível, diga o que não foi verificado em vez de afirmar que está ok.
