# Verificação

[Catálogo de regras](../AGENTS.md)

## Contratos de shared

Ao alterar arquivos compartilhados, confira os tipos e o comportamento abaixo
com build e testes pertinentes.

- [error-code.enum.ts](../../src/shared/error-code.enum.ts) exporta `ErrorCodeEnum`,
  incluindo `INVALID_REQUEST`, `VALIDATION_ERROR` e `CONFLICT`, com valores string
  iguais aos nomes. Novos membros têm valores explícitos e únicos.
- [result.ts](../../src/shared/result.ts) exporta `ResultError` com
  `readonly message: string` e `readonly code?: ErrorCodeEnum`.
- `Result<T, E extends ResultError = ResultError>` é uma união discriminada por
  `kind`. Em sucesso, `kind: 'success'`, `value: T` e `error: null`. Em falha,
  `kind: 'failure'`, `value: null` e `error: E`. Os campos são readonly.
- `Result.success(value)` e `Result.failure(error)` criam instâncias da mesma
  classe, com construtor privado e sem subclasses, preservando o dado ou erro
  recebido. O valor `Result` exportado expõe essas factories e permite
  `instanceof Result`.
- Sucessos com `null` e `undefined`, inclusive `Result<void>`, são permitidos
  quando previstos no contrato. Verificar `kind` estreita os tipos sem assertions.
- `Result` depende apenas do enum compartilhado; esses arquivos não dependem de
  NestJS, HTTP ou contextos.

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
