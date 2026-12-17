# Testes automatizados

[Catálogo de regras](../AGENTS.md) · [Organização e nomenclatura](#organização-e-nomenclatura) · [Testes unitários](#testes-unitários) · [Testes de integração](#testes-de-integração) · [Exemplos](#exemplos)

## Organização e nomenclatura

- Coloque cada arquivo de teste no mesmo diretório do arquivo que ele testa e mantenha o nome base. Use `.spec.ts` para testes unitários, como `daily-date.vo.spec.ts`, e `.int.spec.ts` para testes de integração, como `create-daily.service.int.spec.ts`.
- Escreva os testes em inglês e cubra as regras de negócio e os critérios de aceite. Use a cobertura para identificar lacunas.
- Use um `describe` principal por arquivo, com o nome da classe seguido do tipo de teste, como em `DailyAggregate unit tests`.
- Se a classe tiver mais de um método público, agrupe os cenários em um `describe` por método, identificado pelo nome do método.
- Use o padrão BDD. Comece os `describe` de cenário com `WHEN` e os `it` com `SHOULD`. Reserve cada palavra-chave para esse contexto.
- Prefira até três níveis de `describe`. Use `AND` no título do cenário para acrescentar uma condição sem abrir outro nível.
- Prefira colocar os `it` dentro de um `describe` e usar um `expect` por `it`.

## Testes unitários

- Escreva testes unitários para toda classe criada na camada `domain`.

## Testes de integração

- Escreva testes de integração para todos os serviços de `application` e `infra`. Monte-os com `Test.createTestingModule` do NestJS.
- No `describe` principal, crie o módulo em `beforeAll` para reutilizar a instância em todos os testes do arquivo. Use `beforeEach` quando cada teste precisar de uma instância nova. Feche o módulo no hook correspondente (`afterAll` ou `afterEach`).
- Crie uma classe builder de teste para cada agregado, com valores padrão válidos e métodos encadeáveis para configurar cada campo. Finalize a criação com `build()`.
- Substitua dependências externas, como clientes HTTP e bancos de dados, por stubs. Nessas chamadas, verifique os dados enviados pelo código sob teste.
- Consulte [Verificação](verification.md#cenários-da-alteração) para selecionar os cenários que precisam de verificações adicionais, como migrations em um banco de teste.

## Exemplos

Os trechos usam Jest e omitem os imports das classes do projeto.

- [Unitário de domínio](#unitário-de-domínio)
- [Integração de aplicação com stub do repositório](#integração-de-aplicação-com-stub-do-repositório)
- [Integração de infraestrutura com builder do agregado](#integração-de-infraestrutura-com-builder-do-agregado)

### Unitário de domínio

```ts
import { describe, expect, it } from '@jest/globals';

describe('DailyDateVO unit tests', () => {
  describe('WHEN the date does not exist', () => {
    it('SHOULD reject the date', () => {
      const result = DailyDateVO.create({ value: '2026-02-30' });

      expect(result.kind).toBe('failure');
    });
  });
});
```

### Integração de aplicação com stub do repositório

O serviço e o domínio são reais. O stub do repositório permite verificar os dados que o serviço envia para inserção.

```ts
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { Test, type TestingModule } from '@nestjs/testing';

describe('CreateDailyService integration tests', () => {
  const insert = jest.fn(async () => Result.success(undefined));
  let module: TestingModule;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      providers: [
        CreateDailyService,
        { provide: DailyRepository, useValue: { insert } },
      ],
    }).compile();
  });

  afterEach(() => {
    insert.mockClear();
    jest.useRealTimers();
  });

  afterAll(() => module?.close());

  describe('WHEN the input is valid AND the description has extra spaces', () => {
    it('SHOULD send the normalized description to the repository', async () => {
      jest.useFakeTimers({ now: new Date('2026-12-17T15:00:00.000Z') });

      await module.get(CreateDailyService).execute(
        new CreateDailyServiceInput({
          date: '2026-12-17',
          rating: 'GOOD',
          description: '  Reviewed the plan  ',
        }),
      );

      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({ description: 'Reviewed the plan' }),
      );
    });
  });
});
```

### Integração de infraestrutura com builder do agregado

O builder cria uma Daily válida com dados ajustáveis. O repositório real recebe um stub do TypeORM para verificar os dados enviados ao banco.

```ts
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { Test, type TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

export class DailyAggregateBuilder {
  private readonly input: Parameters<typeof DailyAggregate.create>[0] = {
    date: '2026-12-16',
    today: '2026-12-16',
    now: new Date('2026-12-17T01:00:00.000Z'),
    rating: 'GOOD',
    description: 'Reviewed the plan',
  };

  withDate(date: string): this {
    this.input.date = date;
    return this;
  }

  withToday(today: string): this {
    this.input.today = today;
    return this;
  }

  withNow(now: Date): this {
    this.input.now = new Date(now.getTime());
    return this;
  }

  withRating(rating: string): this {
    this.input.rating = rating;
    return this;
  }

  withDescription(description: string | null): this {
    this.input.description = description;
    return this;
  }

  build(): DailyAggregate {
    const result = DailyAggregate.create(this.input);
    if (result.kind === 'failure') throw result.error;
    return result.value;
  }
}

describe('TypeormDailyRepository integration tests', () => {
  const insert = jest.fn(async () => undefined);
  let module: TestingModule;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      providers: [
        TypeormDailyRepository,
        { provide: getRepositoryToken(DailyEntity), useValue: { insert } },
      ],
    }).compile();
  });

  afterEach(() => {
    insert.mockClear();
  });

  afterAll(() => module?.close());

  describe('WHEN a Daily has no description', () => {
    it('SHOULD send the Daily data with a null description to TypeORM', async () => {
      const daily = new DailyAggregateBuilder().withDescription(null).build();

      await module.get(TypeormDailyRepository).insert(daily);

      expect(insert).toHaveBeenCalledWith({
        id: daily.id,
        date: daily.date,
        rating: daily.rating,
        description: null,
        createdAt: daily.createdAt,
        updatedAt: daily.updatedAt,
      });
    });
  });
});
```
