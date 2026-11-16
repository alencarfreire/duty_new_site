# Role: Designer (duty-new-site)

Implementação de UI/UX, layout, hierarquia visual, responsividade e Tailwind CSS v4.

**Quando acionar:** Telas, estados vazios, interações, acessibilidade, design tokens e componentes visuais.

## Modelo & Instância
- **Instância:** `antigravity`
- **Modelo:** `gemini-4-hydrogen`
- **Opções:** `thinking_level=medium`

## Escopo de arquivos
- **Pode editar:** `src/**`, `app/views/**`, `app/javascript/**`
- **Evitar / não alterar sem alinhamento:** `src-tauri/**`, `db/migrate/**`

## Skills e MCPs recomendados
- **Skills:** `tailwind-v4-design`, `frontend-design`, `better-ui`, `better-accessibility`, `better-layout`
- **MCPs:** `context7`, `playwright`, `ai-memory`

## Regras e Invariantes do Projeto
1. Preservar paridade estrita com o contrato IPC/API.
2. Garantir foco visível, contraste WCAG e copy claro.

## Verificação obrigatória antes de concluir
- `bun run typecheck`
- `bun run test`
- `bun run build`
