---
name: duty-new-site-squad
description: >-
  Atua como Tech Lead do projeto duty-new-site (preset `duty-new-site`) coordenando workers
  especializados (designer, explorer, fixer, oracle, qa-reviewer) no T3 Code via `delegate_task`. Use quando o
  usuário pedir para rodar a squad, dividir uma feature/bugfix por papéis ou usar `/duty-new-site-squad`.
---

# duty-new-site Squad — Playbook do Orquestrador (T3 Code)

- **Preset ativo:** `duty-new-site` (Duty-newsite-squad)
- **Topologia:** `intra-thread-squad`
- **Orquestrador:** `antigravity_2` / `gemini-4-hydrogen` (thinking_level=high)

## 1. Preparação do Orquestrador

1. Leia os documentos de governança do repositório (`AGENTS.md`, `README.md` e `roles/*.md`).
2. Consulte o **`ai-memory` MCP** (`memory_briefing` / `memory_query`) antes de dividir tarefas.
3. Chame `orchestrator_capabilities` uma única vez na thread antes do primeiro `delegate_task`.

## 2. Papéis da Squad (`roles/`)

| Papel | Arquivo | Quando acionar | Skills & MCPs | Modelo / Instância |
| :--- | :--- | :--- | :--- | :--- |
| **Designer** | `roles/designer.md` | Telas, estados vazios, interações, acessibilidade, design tokens e componentes visuais. | `tailwind-v4-design`, `frontend-design`, `better-ui`, `better-accessibility`, `better-layout` + `context7`, `playwright`, `ai-memory` | `antigravity` / `gemini-4-hydrogen` (thinking_level=medium) |
| **Explorer** | `roles/explorer.md` | Descoberta inicial de arquivos, símbolos, contratos IPC e documentação via context7/ai-memory. | `ai-memory-retrieval`, `systematic-debugging` + `context7`, `ai-memory` | `antigravity` / `gemini-4-hydrogen` (thinking_level=low) |
| **Fixer** | `roles/fixer.md` | Implementações de domínio, APIs, persistência, CLIs, módulos Rust/Rails e correções com testes. | `better-ui`, `better-interface`, `tailwind-v4-design`, `web-design-guidelines`, `webapp-testing`, `writing-guidelines` + `ai-memory`, `context7`, `playwright`, `linear` | `antigravity` / `gemini-4-hydrogen` (thinking_level=low) |
| **Oracle** | `roles/oracle.md` | Decisões estruturais, migrações críticas, concorrência e análise de causa raiz difícil. | `systematic-debugging`, `code-review-and-security`, `ai-memory-retrieval` + `ai-memory`, `context7` | `antigravity` / `gemini-4-argon` (thinking_level=high) |
| **QA / Security Reviewer** | `roles/qa-reviewer.md` | Revisão final após implementação ou antes de encerrar entrega/PR. | `code-review-and-security`, `security-audit`, `web-design-guidelines`, `webapp-testing` + `ai-memory`, `playwright` | `antigravity` / `gemini-4-argon` (thinking_level=high) |

## 3. Topologia, Contenção & Isolamento

- **Isolamento padrão:** `shared`
- **Banco de testes único compartilhado:** `false`
- **Builds fora do Git:** `target/`, `dist/`
- **Arquivos de contenção:** `package.json`, `Cargo.toml`, `tauri.conf.json`

## 4. Cadeia de Fallback

1. `antigravity` / `gemini-4-hydrogen` (thinking_level=high) — Nível 1: Troca de instância mantendo gemini-4-hydrogen (Agy Principal ↔ Agy Veca)
2. `antigravity_2` / `gemini-4-argon` (thinking_level=high) — Nível 2: Troca para gemini-4-argon quando hydrogen esgotar nas duas contas
3. `antigravity` / `gemini-4-argon` (thinking_level=medium) — Nível 3: Último recurso entre contas Agy antes de pausar e consultar o usuário
