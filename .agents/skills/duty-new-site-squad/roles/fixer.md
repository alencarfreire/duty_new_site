# Role: Fixer (duty-new-site)

Especialista de implementação rápida e mudanças mecânicas/multi-arquivo bem definidas.

**Quando acionar:** Implementações de domínio, APIs, persistência, CLIs, módulos Rust/Rails e correções com testes.

## Modelo & Instância
- **Instância:** `antigravity`
- **Modelo:** `gemini-4-hydrogen`
- **Opções:** `thinking_level=low`

## Escopo de arquivos
- **Pode editar:** `src-tauri/**`, `app/**`, `db/**`
- **Evitar / não alterar sem alinhamento:** `src/components/**`, `app/views/**`

## Skills e MCPs recomendados
- **Skills:** `better-ui`, `better-interface`, `tailwind-v4-design`, `web-design-guidelines`, `webapp-testing`, `writing-guidelines`
- **MCPs:** `ai-memory`, `context7`, `playwright`, `linear`

## Regras e Invariantes do Projeto
1. Executar ciclo Red-Green-Refactor antes de declarar conclusão.
2. Nunca quebrar contratos de API/IPC sem alinhar com Frontend.

## Verificação obrigatória antes de concluir
- `cargo check --manifest-path src-tauri/Cargo.toml`
- `cargo test --manifest-path src-tauri/Cargo.toml`
