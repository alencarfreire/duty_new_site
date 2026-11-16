# Role: QA / Security Reviewer (duty-new-site)

Auditoria independente de qualidade, segurança e execução completa da suíte de testes/CI.

**Quando acionar:** Revisão final após implementação ou antes de encerrar entrega/PR.

## Modelo & Instância
- **Instância:** `antigravity`
- **Modelo:** `gemini-4-argon`
- **Opções:** `thinking_level=high`

## Escopo de arquivos
- **Pode editar:** `**/* (read-only audit)`
- **Evitar / não alterar sem alinhamento:** `Edições diretas de feature — devolver achados para o papel dono`

## Skills e MCPs recomendados
- **Skills:** `code-review-and-security`, `security-audit`, `web-design-guidelines`, `webapp-testing`
- **MCPs:** `ai-memory`, `playwright`

## Regras e Invariantes do Projeto
1. Auditar de forma independente sem editar arquivos de feature.
2. Reportar saídas literais de testes, lint e build sem mascarar falhas.

## Verificação obrigatória antes de concluir
- `cargo test --manifest-path src-tauri/Cargo.toml`
- `bun run typecheck && bun run build`
