# Orientações para agentes

API NestJS com TypeScript estrito e ESM, PostgreSQL, TypeORM e Swagger.

- Código e arquivos em inglês; documentação e explicações em português.
- Preserve alterações do usuário e contratos públicos.
- Antes de alterar código, leia Arquitetura e os tópicos relacionados à tarefa.
  Abra os arquivos vinculados; não presuma carregamento automático.
- Use configuração externa, atualize `.env.example` ao mudar variáveis e não exponha
  segredos, dados sensíveis ou detalhes internos em logs e respostas.

| Tópico                                           | Quando ler                                                      |
| ------------------------------------------------ | --------------------------------------------------------------- |
| [Escopo do pedido](rules/scope.md)               | Obrigatório antes de qualquer tarefa                            |
| [Arquitetura](rules/architecture.md)             | Qualquer alteração de código                                    |
| [Contratos e HTTP](rules/contracts.md)           | Inputs, outputs, controllers, validadores, presenter ou Swagger |
| [Result e falhas](rules/result.md)               | Casos de uso, factories de domínio ou operações de persistência |
| [Domínio](rules/domain.md)                       | Agregados, value objects ou invariantes                         |
| [Persistência](rules/persistence.md)             | Ports, repositórios, módulos NestJS ou migrations               |
| [Testes automatizados](rules/automated-tests.md) | Ao criar, alterar ou executar testes automatizados              |
| [Verificação](rules/verification.md)             | Antes de usar `src/shared` ou selecionar cenários para testar   |

Os exemplos ficam na seção “Exemplos” de cada regra descritiva e são didáticos.
Adapte-os ao requisito, preservando os contratos e as invariantes aplicáveis.
Links das regras podem apontar para `.agents/` e `src/shared/`. O enum
[ErrorCodeEnum](../src/shared/error-code.enum.ts) é a fonte única dos códigos de erro;
[Result](../src/shared/result.ts) é a implementação única do resultado compartilhado.
Ao usar esses arquivos, confira os [contratos de shared](rules/verification.md#contratos-de-shared).

Para código, execute `npm run build`, `npm run lint`, `npm run format:check` e os
[testes pertinentes](rules/verification.md#cenários-da-alteração). Para
documentação, revise conteúdo, links e formatação. Informe as verificações e o
motivo das que não executar.

Mantenha as instruções de IA em `.agents/`. Os arquivos da tabela são as regras
vigentes; `.agents/backups/` contém somente histórico.
