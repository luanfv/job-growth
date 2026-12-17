# Verificação

[Catálogo de regras](../AGENTS.md)

## Validação de shared

Antes de usar os arquivos compartilhados nas regras ou no código, execute na raiz
do projeto:

```sh
node .agents/scripts/verify-shared.cjs
```

O [verificador](../scripts/verify-shared.cjs) compara os arquivos com os contratos
abaixo. Ausência ou divergência deve emitir `AVISO [shared]` no terminal, com o
arquivo ou contrato afetado e o motivo. Ele apenas verifica; não modifica arquivos
e não encerra a execução com erro por causa de avisos. Informe os avisos ao usuário.

| Arquivo                                                   | Expectativa                                                                                                                                                                                                                                                                                     |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [error-code.enum.ts](../../src/shared/error-code.enum.ts) | Exporta o enum `ErrorCodeEnum`. Contém `INVALID_REQUEST`, `VALIDATION_ERROR` e `CONFLICT`, com valores string iguais aos nomes. Novos membros são permitidos, com valores explícitos e únicos.                                                                                                  |
| [result.ts](../../src/shared/result.ts)                   | Exporta `ResultError` com `readonly message: string` e `readonly code?: ErrorCodeEnum`. Exporta a classe genérica `Result<T, E extends ResultError = ResultError>`, com construtor privado e campos públicos readonly: `kind: 'success' \| 'failure'`, `value: T \| null` e `error: E \| null`. |

`Result.success(value)` e `Result.failure(error)` retornam a mesma classe, sem
subclasses. No sucesso, `kind` é `success`, `value` preserva o dado recebido e
`error` é `null`. Na falha, `kind` é `failure`, `value` é `null` e `error` preserva
o objeto recebido. Sucessos com `null` e `undefined`, inclusive `Result<void>`,
são permitidos. `Result` depende apenas do enum compartilhado; esses arquivos não
dependem de NestJS, HTTP ou contextos.

O verificador compara tipos e comportamento, sem exigir texto ou formatação
idênticos. Ao usar outro arquivo de `shared` como referência, descreva seu contrato
nesta seção e inclua sua validação no mesmo script.

## Cenários da alteração

Selecione os testes conforme a alteração e verifique os comportamentos abaixo.

| Alteração              | Cenários essenciais                                                                                                                                                                                       |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Agregado e invariantes | Limites do intervalo de datas, descrição vazia ou acima de 5.000 caracteres Unicode, identidade preservada na reconstrução e referência de criação imutável                                               |
| Value objects          | Datas inexistentes rejeitadas; avaliação normalizada antes de validar valores permitidos                                                                                                                  |
| Caso de uso            | Referência de calendário em America/Sao_Paulo, falha de domínio sem persistência e propagação de falhas do repositório                                                                                    |
| Entrada HTTP           | Body inválido, campos extras, obrigatórios ausentes, tipos incorretos e conversão de DD/MM/YYYY                                                                                                           |
| Persistência           | Conflito de unicidade conhecido convertido em falha; demais exceções propagadas                                                                                                                           |
| Integração             | Resposta completa no sucesso, erros 400/422/409, erro interno 500 genérico, Swagger coerente, concorrência e aplicação/reversão de migrations                                                             |
| Presenter              | Sucesso convertido em DTO; membros de ErrorCodeEnum usam status e mensagem fornecida; código ausente ou desconhecido retorna 500 com “Ocorreu um erro inesperado”; output obrigatório ausente retorna 500 |

Use `npm test -- --runInBand <arquivo>` para testes unitários selecionados.
Para integração, use `npm run test:integration -- --runInBand` com PostgreSQL
configurado. Sem `DAILY_TEST_DATABASE=1`, a suíte de integração é ignorada no
comando padrão de testes.
