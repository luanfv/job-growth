# Result e propagação de falhas

[Catálogo de regras](../AGENTS.md) · [Exemplos](#exemplos)

- Use somente o [Result](../../src/shared/result.ts) compartilhada nos casos de uso, factories de
  domínio e operações de persistência. Casos de uso retornam
  `Result<Output, E>` ou `Promise<Result<Output, E>>`, com instância da classe de
  output no sucesso. Operações sem dado de sucesso usam `Result.success(undefined)`.
- Use o enum [ErrorCodeEnum](../../src/shared/error-code.enum.ts) em `ResultError.code`;
  não declare códigos como strings locais. Para adicionar um código, inclua-o no
  enum e mapeie seu status no [presenter](contracts.md#httppresenterts). Mensagens
  descrevem a falha específica; códigos representam categorias reutilizáveis.
- Falhas esperadas de domínio e persistência retornam `Result.failure(error)`.
  Preserve as classes e os códigos de erro existentes, sem dependências HTTP.
  Exceções inesperadas continuam propagando.
- Verifique a falha antes de consumir o sucesso ou executar efeitos. Ao mudar o
  tipo de sucesso, propague o erro com um novo `Result.failure(error)`.
- `Result<T, E>` é uma união discriminada por `kind`: sucesso contém `value: T`
  e `error: null`; falha contém `value: null` e `error: E`. Verifique `kind` antes
  de consumir o resultado. Não acrescente verificações de null ou throws para
  estados impossíveis pelo contrato. `null` e `undefined` só representam sucesso
  quando previstos em `T`; preserve a proteção de outputs obrigatórios na fronteira HTTP.

## Exemplos

Cada bloco representa um arquivo ilustrativo do fluxo da Daily. Os imports
seguem a organização de camadas exemplificada em [Arquitetura](architecture.md).

- [result.ts](#resultts)
- [create-daily.service.ts](#create-dailyservicets)

### `result.ts`

Consulte a [implementação compartilhada de Result e ResultError](../../src/shared/result.ts).
Use esse contrato diretamente nos exemplos e no código; não crie outra implementação.

### `create-daily.service.ts`

O serviço obtém o instante com `new Date()`, cria o agregado e interrompe o fluxo antes de persistir quando a validação falha.

```ts
import { Result } from '../../../shared/result.ts';
import { DailyDateInvalidError, DailyError } from '../domain/daily.error.ts';
import { Injectable } from '@nestjs/common';
import { DailyAggregate } from '../domain/aggregates/daily.aggregate.ts';
import { DailyRepository } from './daily.repository.ts';
import { CreateDailyServiceInput } from './create-daily.service.input.ts';
import { CreateDailyServiceOutput } from './create-daily.service.output.ts';

@Injectable()
export class CreateDailyService {
  constructor(private readonly repository: DailyRepository) {}

  async execute(
    input: CreateDailyServiceInput,
  ): Promise<
    Result<CreateDailyServiceOutput, DailyError | DailyDateInvalidError>
  > {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const part = (type: string) =>
      parts.find((item) => item.type === type)!.value;
    const dailyResult = DailyAggregate.create({
      date: input.date,
      rating: input.rating,
      description: input.description,
      today: `${part('year')}-${part('month')}-${part('day')}`,
      now,
    });
    if (dailyResult.kind === 'failure')
      return Result.failure(dailyResult.error);
    const daily = dailyResult.value;

    const inserted = await this.repository.insert(daily);
    if (inserted.kind === 'failure') return Result.failure(inserted.error);
    return Result.success(
      new CreateDailyServiceOutput({
        id: daily.id,
        date: daily.date,
        rating: daily.rating,
        description: daily.description,
        createdAt: daily.createdAt,
        updatedAt: daily.updatedAt,
      }),
    );
  }
}
```
