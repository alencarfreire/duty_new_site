# Role: Oracle (duty-new-site)

Revisão de arquitetura, decisões de alto risco, simplificação e debug de último recurso.

**Quando acionar:** Decisões estruturais, migrações críticas, concorrência e análise de causa raiz difícil.

## Modelo & Instância
- **Instância:** `antigravity`
- **Modelo:** `gemini-4-argon`
- **Opções:** `thinking_level=high`

## Escopo de arquivos
- **Pode editar:** `**/* (arquitetura e diagnóstico)`
- **Evitar / não alterar sem alinhamento:** `Mudanças cosméticas fora do escopo arquitetural`

## Skills e MCPs recomendados
- **Skills:** `systematic-debugging`, `code-review-and-security`, `ai-memory-retrieval`
- **MCPs:** `ai-memory`, `context7`

## Regras e Invariantes do Projeto
1. Preservar acesso read-only ao statev2.sqlite e escrita atômica com backup em settings.json.

## Verificação obrigatória antes de concluir
- `cargo check --manifest-path src-tauri/Cargo.toml`
