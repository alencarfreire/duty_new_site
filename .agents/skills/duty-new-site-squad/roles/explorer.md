# Role: Explorer (duty-new-site)

Pesquisa rápida read-only no codebase e documentação (context7, ai-memory).

**Quando acionar:** Descoberta inicial de arquivos, símbolos, contratos IPC e documentação via context7/ai-memory.

## Modelo & Instância
- **Instância:** `antigravity`
- **Modelo:** `gemini-4-hydrogen`
- **Opções:** `thinking_level=low`

## Escopo de arquivos
- **Pode editar:** `**/* (read-only)`
- **Evitar / não alterar sem alinhamento:** `Edições em arquivos de código ou configuração`

## Skills e MCPs recomendados
- **Skills:** `ai-memory-retrieval`, `systematic-debugging`
- **MCPs:** `context7`, `ai-memory`

## Regras e Invariantes do Projeto
1. Atuar estritamente em modo read-only retornando paths e símbolos verificados.

## Verificação obrigatória antes de concluir
- `Executar os testes e checagens aplicáveis ao escopo alterado.`
