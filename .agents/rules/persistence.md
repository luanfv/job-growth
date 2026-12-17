# Persistência e composição

[Catálogo de regras](../AGENTS.md) · [Exemplos](#exemplos)

- Ports são classes abstratas da camada que os consome, sem dependência de `infra`.
  Injete a classe no construtor e registre o provider no módulo com `useClass`,
  `useExisting` ou `useValue`, conforme a implementação. Interfaces não são tokens.
- Para TypeORM, importe `TypeOrmModule.forFeature([Entity])` no módulo e receba
  `Repository<Entity>` no adaptador com `@InjectRepository(Entity)`.
- O adaptador traduz apenas condições conhecidas do banco para falhas do port.
  Na Daily, `23505` na constraint `uq_dailies_date` representa data duplicada;
  outros erros são relançados. Não lance exceções HTTP no repositório.
- Evolua o schema por migrations, mantendo `synchronize: false`.

## Exemplos

Cada bloco representa um arquivo ilustrativo do fluxo da Daily. Os imports
seguem a organização de camadas exemplificada em [Arquitetura](architecture.md).

- [daily.repository.ts](#dailyrepositoryts)
- [typeorm-daily.repository.ts](#typeorm-dailyrepositoryts)
- [daily.module.ts](#dailymodulets)

### `daily.repository.ts`

O port admite sucesso sem dado e falha esperada de persistência.

```ts
import { Result } from '../../../shared/result.ts';
import { DailyError } from '../domain/daily.error.ts';
import { DailyAggregate } from '../domain/aggregates/daily.aggregate.ts';

export abstract class DailyRepository {
  abstract insert(daily: DailyAggregate): Promise<Result<void, DailyError>>;
}
```

### `typeorm-daily.repository.ts`

A inserção preserva os dados do agregado. Apenas o conflito na constraint de data vira falha esperada; as demais exceções são relançadas.

```ts
import { ErrorCodeEnum } from '../../../../shared/error-code.enum.ts';
import { Result } from '../../../../shared/result.ts';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { DailyRepository } from '../../application/daily.repository.ts';
import { DailyAggregate } from '../../domain/aggregates/daily.aggregate.ts';
import { DailyError } from '../../domain/daily.error.ts';
import { DailyEntity } from './daily.entity.ts';

@Injectable()
export class TypeormDailyRepository implements DailyRepository {
  constructor(
    @InjectRepository(DailyEntity)
    private readonly repository: Repository<DailyEntity>,
  ) {}

  async insert(daily: DailyAggregate): Promise<Result<void, DailyError>> {
    try {
      await this.repository.insert({
        id: daily.id,
        date: daily.date,
        rating: daily.rating,
        description: daily.description,
        createdAt: daily.createdAt,
        updatedAt: daily.updatedAt,
      });
      return Result.success(undefined);
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const driver = error.driverError as Error & {
          code?: string;
          constraint?: string;
        };
        if (
          driver.code === '23505' &&
          driver.constraint === 'uq_dailies_date'
        ) {
          return Result.failure(
            new DailyError(
              'Já existe uma Daily para esta data.',
              ErrorCodeEnum.CONFLICT,
            ),
          );
        }
      }
      throw error;
    }
  }
}
```

### `daily.module.ts`

O módulo registra o presenter genérico, o validator, o serviço e o repositório.

```ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DailyRepository } from './application/daily.repository.ts';
import { CreateDailyService } from './application/create-daily.service.ts';
import { DailyController } from './infra/controllers/daily.controller.ts';
import { HttpPresenter } from '../../infra/http/http.presenter.ts';
import { DailyCreateValidator } from './infra/controllers/daily-create.validator.ts';
import { DailyEntity } from './infra/repositories/daily.entity.ts';
import { TypeormDailyRepository } from './infra/repositories/typeorm-daily.repository.ts';

@Module({
  imports: [TypeOrmModule.forFeature([DailyEntity])],
  controllers: [DailyController],
  providers: [
    HttpPresenter,
    DailyCreateValidator,
    TypeormDailyRepository,
    { provide: DailyRepository, useExisting: TypeormDailyRepository },
    CreateDailyService,
  ],
})
export class DailyModule {}
```
