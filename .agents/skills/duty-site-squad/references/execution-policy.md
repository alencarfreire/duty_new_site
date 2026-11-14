# Política de execução — squad `duty-site-squad`

## 1. Estados de capacidade

| Estado | Significado | Como comprovar |
| :--- | :--- | :--- |
| **Configurado** | Existe declaração no projeto/sessão | arquivo no repo, MCP listado |
| **Exposto** | A ferramenta responde na sessão do worker | a chamada existe e retorna |
| **Verificado** | Foi executado com saída observável | comando rodado, saída colada |
| **Indisponível** | Não existe ou falha reproduzível | erro literal + comando |

MCP "configurado" não é "exposto" no worker. Documentação não é prova de
funcionamento. Verificação essencial sem cobertura fica **pendente**.

### Situação atual verificada (14/11/2026)

| Item | Estado | Evidência |
| :--- | :--- | :--- |
| `main` = produção | **Verificado** | 7 páginas baixadas de `www.dutyconnections.com` são byte-idênticas ao `origin/main` |
| Servidor estático local | **Verificado** | `python3 -m http.server 4321` serve as 7 rotas com `200` |
| `npm run build:css` | **Verificado** | roda e regenera `assets/vendor/ui.css` sem diff |
| `docker build` + rotas no container | **Verificado** (rodada anterior) | 4→7 rotas `200`, `404` real, assets `200` |
| Provedor `opencode` + `opencode-go/*` | **Verificado** | `orchestrator_capabilities` |
| Testes / lint / CI | **Indisponível** | não existem no repositório |
| Browser nos workers | **Não presumido** | confirmar antes de prometer validação visual |
| Dokploy (painel/API) | **Indisponível** | sem CLI e sem token nesta máquina |
| `github` / `azure-devops` MCP | **Fora de escopo** | sem CI nem fluxo de PR na squad |

### 1.1 Artefato de cópia do checkout (pode reaparecer)

Este diretório já veio de uma cópia que quebrou três coisas, todas invisíveis até
alguém testar:

1. `node_modules/.bin/*` eram **arquivos de texto** com o caminho dentro, não symlinks.
2. Alvos desses shims estavam em modo `600` (sem bit de execução).
3. Binários nativos tinham `com.apple.quarantine`, e o macOS recusava carregá-los.

Isso quebrou `npm run build`. O reparo é `chmod +x`, `xattr -dr com.apple.quarantine`
e reconstrução dos symlinks — sempre **só em `node_modules/`**, com autorização.

Lição que continua valendo: **arquivos em modo `600` no checkout viram `403` dentro
da imagem Docker**, porque `COPY` preserva o modo e o nginx roda como `uid 101`.
Foi assim que imagens e favicons ficaram quebrados numa rodada anterior. Portanto:

> Toda verificação de imagem precisa pedir um **asset estático** (`.webp`, `.css`,
> favicon), não só o HTML. HTML passando não prova que a imagem está de pé.

## 2. MCPs por papel

| Papel | MCP permitido | Observação |
| :--- | :--- | :--- |
| Content Fidelity | `ai-memory` (opcional) | decisões anteriores de copy/claims; ausente → fonte é o HTML publicado |
| Page Markup | `ai-memory` (opcional) | não use para justificar divergência entre páginas |
| Styling | nenhum | `npm run build:css` + `rg` bastam |
| Assets Pipeline | nenhum | `cwebp`/`sips`/`rg` bastam |
| Verification | nenhum | comandos locais + `curl` |
| QA Reviewer | `ai-memory` (opcional) | conferir se um claim já foi decidido |
| Todos | `github`, `azure-devops` | **proibidos** |

## 3. Skills por papel

| Papel | Permitidas | Proibidas |
| :--- | :--- | :--- |
| Content Fidelity | `better-writing`, `internal-comms` (tom) | `hallmark`, `frontend-design`, `build-design`, `theme-factory` |
| Page Markup | `better-accessibility`, `better-layout`, `web-design-guidelines`, `webapp-testing` (se houver browser) | `hallmark`, `build-design`, `canvas-design`, `web-artifacts-builder`, `brand-guidelines` |
| Styling | `better-typography`, `better-colors`, `better-ui`, `better-layout`, `tailwind-v4-design` | as de redesign e as de deploy |
| Assets Pipeline | `better-ui` (só tratamento de imagem) | todas as de redesign |
| Verification | `webapp-testing`, `better-accessibility` (checklist) | skills que escrevem código |
| QA Reviewer | `code-review-and-security`, `web-accessibility`/`better-accessibility`, `web-design-guidelines` | qualquer skill que edite arquivos |

Regra: carregar **só** a skill que a tarefa exige. Skills que contradizem o domínio
(redesign, nova marca, deploy em Vercel) estão proibidas mesmo que o catálogo as
ofereça — o visual navy/gold já está no ar.

## 4. Evidência

- Comando exato + saída real, não parafraseada.
- `arquivo:linha` para qualquer afirmação sobre código.
- Divergência entre páginas precisa dizer **quais** páginas e **em quê**.
- Não executou? Escreve "não verificado" e o motivo.

## 5. Concorrência e isolamento

- `isolation: "shared"` é o padrão. Existe Git, então `worktree` é possível — só com pedido explícito.
- Escrita sequencial: content → markup → styling → assets → verification → qa.
- **Ímãs de conflito:** `styles.css`, `ui.css`, `assets/vendor/ui.css`, `script.js`, e o chrome das 7 páginas. Mudança de chrome é edição de 7 arquivos: um worker só.
- **Servidor local:** um por vez na `:4321`; encerrar ao fim da verificação.
- **Build Docker:** um por vez; a imagem não deve ficar rodando depois da evidência.
- `assets/vendor/ui.css` só muda por `npm run build:css`. Dois workers rodando o build em paralelo produzem diff inconsistente.

## 6. Ações que exigem autorização explícita

| Ação | Requer |
| :--- | :--- |
| Alterar `package.json` / instalar pacote | autorização (muda lockfile) |
| `runtimeMode: "approval-required"` | deploy, push, captura de rede |
| Commit, push, branch, tag | autorização explícita |
| Deploy e configuração do Dokploy | autorização + é feito no painel (sem CLI aqui) |
| Trocar `canonical`/domínio | confirmar o domínio canônico vigente |
| Remover arquivos mortos (`daisyui.css`, `tailwind.js`, `assets/stock`, `logoduty.webp`) | autorização (mudam o peso do deploy) |
| Publicar telefone, foto ou depoimento | material fornecido e confirmado pelo cliente |

## 7. Escalonamento

- Worker bloqueado por falta de informação → pergunta e devolve; não inventa.
- Escopo maior que o briefing → para e devolve a evidência.
- Achado bloqueante do QA → volta ao orquestrador, que decide entre novo worker (nova tarefa) ou correção pequena no chat.
- Falha de modelo/cota/auth → parar e informar; nunca cair para outro provedor.
