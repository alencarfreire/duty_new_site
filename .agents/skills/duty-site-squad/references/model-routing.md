# Roteamento de modelos — squad `duty-site-squad`

Catálogo verificado no T3 em 14/11/2026 via `orchestrator_capabilities` e pelo
catálogo do provedor `opencode` (namespace `opencode-go`). Preços em **USD por
milhão de tokens** (entrada / saída / leitura de cache).

## Tabela papel → modelo

| Papel | `role` nativo T3 | Modelo (`opencode-go/*`) | Variante | Preço in/out |
| :--- | :--- | :--- | :--- | :--- |
| Content Fidelity | `implementation` | `opencode-go/deepseek-v4.1-flash` | `high` | 0.15 / 0.60 |
| Page Markup | `implementation` | `opencode-go/kimi-k2.7-code` | — (sem variante) | 0.95 / 4.00 |
| Styling | `implementation` | `opencode-go/deepseek-v4.1-flash` | `high` | 0.15 / 0.60 |
| Estimate Endpoint | `implementation` | `opencode-go/kimi-k2.7-code` | — (sem variante) | 0.95 / 4.00 |
| Assets Pipeline | `general` | `opencode-go/glm-5.3-flash` | `low` | 0.15 / 0.50 |
| Verification | `test` | `opencode-go/minimax-m3.1-flash` | `high` | 0.15 / 0.60 |
| QA Reviewer | `review` | `opencode-go/kimi-k3` | `max` (única aceita) | 3.00 / 15.00 |
| Pesquisa read-only (ad hoc, sem arquivo de papel) | `research` | `opencode-go/mimo-v2.6-flash` | — (sem variante) | 0.14 / 0.28 |

Disponíveis e **não** roteados: `kimi-k3.1-pro` (2.00/10.00), `glm-5.3`
(1.40/4.40), `deepseek-v4-pro` (0.66/1.98), `mimo-v2.6-pro` (0.435/0.87),
`minimax-m3` (0.30/1.20).

## Por que cada papel recebeu esse modelo

**Content Fidelity → `deepseek-v4.1-flash` (`high`).**
Copy é o maior volume de saída em qualquer rodada de página (parágrafos longos de
serviço), e saída é o token caro. 0.15/0.60 é o piso do catálogo, com teto de
raciocínio suficiente para respeitar a regra de claim. `high` porque frase
inventada sobre licença ou escopo é risco jurídico, não estético — e o custo
residual é coberto pelo QA.

**Page Markup → `kimi-k2.7-code` (sem variante).**
É o papel de maior risco estrutural do repositório: 7 arquivos com `<head>`, nav e
footer duplicados, onde uma edição parcial cria divergência silenciosa em
produção. Também concentra acessibilidade de marcação (`aria-*`, formulário). Custa
~6× o `deepseek`, mas roda em poucas tarefas por rodada — e é justamente onde
código especializado compensa. **Não expõe variantes:** envie `"options": []`.

**Styling → `deepseek-v4.1-flash` (`high`).**
Diferente de "código especializado de componente": aqui o CSS é um arquivo autoral
(`styles.css`) mais uma entrada Tailwind pequena, com paleta já fechada. O critério
de acerto é verificável (`npm run build:css` + diff + pesos). O segundo modelo mais
caro seria gasto sem retorno proporcional. Risco residual de cascata/layers é
coberto na revisão.

**Assets Pipeline → `glm-5.3-flash` (`low`).**
Trabalho determinístico: `cwebp`, três larguras fixas, `sips` para conferir,
atualizar `srcset` e `credits.json`. A saída mais barata do catálogo (0.50) basta
porque o critério é binário. Decidir **qual** imagem usar não é deste papel.

**Verification → `minimax-m3.1-flash` (`high`).**
Volume alto de entrada (comandos + trechos de 7 HTML), saída curta. 0.15/0.60 é o
piso. `high` porque precisa distinguir divergência real de ruído e montar evidência
sem inventar resultado — verificador otimista é pior que nenhum.

**QA Reviewer → `kimi-k3` (`max`).**
Único modelo de topo (3.00/15.00, ~20× a entrada do `deepseek`) e o teto de custo
do plano Go. Racionado: **uma chamada por rodada**, no fim, sobre o diff consolidado.
Aqui ele se justifica mais que no projeto anterior porque **não existe CI nem
staging**: o merge é o deploy. Um `canonical` errado ou um nav divergente vai
direto ao ar. `kimi-k3` só aceita `max`.

**Pesquisa read-only → `mimo-v2.6-flash` (sem variante).**
Inventário de classes, "quais páginas usam este bloco", mapeamento de referências.
Token mais barato do catálogo, não escreve nada. Nunca use para aprovar claim.

## Custo relativo de uma rodada típica

Rodada "corrigir canonical/OG nas 7 páginas + revisar":

| Etapa | Papel | Peso relativo |
| :--- | :--- | :--- |
| Inventário de ocorrências | research (`mimo`) | ~1× |
| Edição do chrome em 7 arquivos | page-markup (`kimi-k2.7-code`) | ~6× |
| Revisão final | qa (`kimi-k3` max) | ~20× entrada / ~25× saída |

O custo é dominado pelo **QA** e pelo **page-markup** — que são exatamente os dois
papéis que não devem ser barateados neste repositório. Não abra QA preventivo no
meio da rodada; não rode QA duas vezes no mesmo diff sem correção entre as rodadas.

## Regras de variante (verificadas)

| Modelo | Variantes | Observação |
| :--- | :--- | :--- |
| `deepseek-v4.1-flash` | `low`, `high`, `max` | default do catálogo: `high` |
| `kimi-k2.7-code` | **nenhuma** | passar `"options": []` |
| `glm-5.3-flash` | `low`, `high`, `max` | |
| `minimax-m3.1-flash` | `low`…`max` | |
| `kimi-k3` | **apenas `max`** | `high` é rejeitado |
| `mimo-v2.6-flash` | **nenhuma** | passar `"options": []` |

Omitir `options` herda a variante do chat (hoje `low`), o que pode ser inválido.
Sempre explicite: `[{id:"variant",value:"…"}]` ou `[]`.

## Não trocar modelo silenciosamente

- O alvo é escolhido **antes** do delegate e registrado no briefing.
- Durante a execução o worker não troca modelo, provedor ou variante — nem por cota, lentidão ou erro.
- Indisponível/sem cota/erro de auth: **parar**, devolver evidência, o orquestrador pede decisão ao usuário.
- Mudança de risco no meio da tarefa (ex.: a edição de copy tocou `canonical`) não muda o modelo: muda o **escopo da revisão**, que passa a ser obrigatória.
- `codex`, `claudeAgent`, `grok`, `antigravity*` existem no catálogo e estão **fora do escopo**. Só com pedido explícito.
