# Contratos e HTTP

[Catálogo de regras](../AGENTS.md) · [Exemplos](#exemplos)

- Métodos públicos e construtores têm no máximo três parâmetros. Agrupe dados
  relacionados em um objeto e mantenha dependências explícitas.
- Inputs e outputs de aplicação e DTOs HTTP são classes distintas, com mapeamento
  explícito. Dados internos de domínio podem usar tipos locais; ports podem usar
  objetos de domínio.
- Validadores recebem `unknown` e retornam `Result`. Controllers só chamam a
  aplicação após validar a entrada.
- Use um único `HttpPresenter` genérico para verificar o resultado e produzir
  `{ status, body }`. Ele converte o sucesso em DTO e associa códigos de erro a
  status HTTP usando um mapa central, sem lançar exceções. Use os membros de
  [ErrorCodeEnum](../../src/shared/error-code.enum.ts), sem repetir strings de códigos.
- Erros com código conhecido retornam o status mapeado e a mensagem fornecida.
  Erros sem código ou com código desconhecido retornam 500 e a mensagem exata
  `Ocorreu um erro inesperado`, sem expor a mensagem interna. Preserve `field`
  quando fornecido em erros conhecidos. Ausência de um output obrigatório também
  resulta em 500.
- Domínio e aplicação não conhecem status HTTP. Não crie presenters por contexto
  nem filtros de exceção para falhas esperadas. Exceções inesperadas são tratadas
  na fronteira HTTP como erro sem código.
- Preserve contratos públicos, documente entrada, sucesso e erros no Swagger e
  não serialize o envelope `Result`.

## Exemplos

Cada bloco representa um arquivo ilustrativo. A implementação de Result está em
[src/shared/result.ts](../../src/shared/result.ts); o registro dos providers está em
[Persistência](persistence.md#dailymodulets).

- [http.presenter.ts](#httppresenterts)
- [create-daily.service.input.ts](#create-dailyserviceinputts)
- [create-daily.service.output.ts](#create-dailyserviceoutputts)
- [daily-create.controller.input.ts](#daily-createcontrollerinputts)
- [daily-create.controller.output.ts](#daily-createcontrolleroutputts)
- [daily-create.validator.ts](#daily-createvalidatorts)
- [daily.controller.ts](#dailycontrollerts)

### `http.presenter.ts`

Um único presenter compartilhado em `infra/http` atende todos os controllers.
O mapa central associa códigos de erro a status HTTP; apenas mensagens públicas
devem ser fornecidas para códigos conhecidos.

```ts
import { Injectable } from '@nestjs/common';
import { ErrorCodeEnum } from '../../shared/error-code.enum.ts';
import { Result, ResultError } from '../../shared/result.ts';

type HttpError = ResultError & { readonly field?: string };

export class HttpResponse<T> {
  constructor(
    readonly status: number,
    readonly body: T | HttpError,
  ) {}
}

@Injectable()
export class HttpPresenter {
  private readonly statuses = new Map<ErrorCodeEnum, number>([
    [ErrorCodeEnum.INVALID_REQUEST, 400],
    [ErrorCodeEnum.VALIDATION_ERROR, 422],
    [ErrorCodeEnum.CONFLICT, 409],
  ]);

  present<T extends object, TOutput>(
    result: Result<T, HttpError>,
    input: { status: number; map: (value: T) => TOutput },
  ): HttpResponse<TOutput> {
    if (result.kind === 'failure') return this.failure(result.error);
    if (result.value === null) return this.failure(null);
    return new HttpResponse(input.status, input.map(result.value));
  }

  failure(error: HttpError | null): HttpResponse<never> {
    const status = error?.code ? this.statuses.get(error.code) : undefined;
    if (!error || status === undefined) {
      return new HttpResponse<never>(500, {
        message: 'Ocorreu um erro inesperado',
      });
    }
    return new HttpResponse<never>(status, {
      code: error.code,
      message: error.message,
      ...(error.field ? { field: error.field } : {}),
    });
  }
}
```

### `create-daily.service.input.ts`

Contrato de entrada da aplicação.

```ts
export class CreateDailyServiceInput {
  readonly date: string;
  readonly rating: string;
  readonly description: string | null;

  constructor(data: {
    date: string;
    rating: string;
    description: string | null;
  }) {
    this.date = data.date;
    this.rating = data.rating;
    this.description = data.description;
  }
}
```

### `create-daily.service.output.ts`

Contrato de saída da aplicação, sem formatação HTTP.

```ts
export class CreateDailyServiceOutput {
  readonly id: string;
  readonly date: string;
  readonly rating: string;
  readonly description: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(data: {
    id: string;
    date: string;
    rating: string;
    description: string | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    this.id = data.id;
    this.date = data.date;
    this.rating = data.rating;
    this.description = data.description;
    this.createdAt = data.createdAt;
    this.updatedAt = data.updatedAt;
  }
}
```

### `daily-create.controller.input.ts`

DTO HTTP; a validação em runtime fica no validator.

```ts
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DailyCreateControllerInput {
  @ApiProperty({
    example: '15/01/2026',
    pattern: '^\\d{2}/\\d{2}/\\d{4}$',
    description:
      'Data de calendário no formato DD/MM/YYYY. Aceita hoje e os seis dias anteriores em America/Sao_Paulo.',
  })
  date: string;

  @ApiProperty({
    enum: ['AWFUL', 'BAD', 'OK', 'GOOD', 'AWESOME'],
    example: 'GOOD',
    description:
      'Percepção pessoal do dia, escolhida pelo usuário, sem cálculo automático. AWFUL: Péssimo, muito negativo; BAD: Ruim, predominantemente negativo; OK: Regular, neutro ou equilibrado; GOOD: Bom, predominantemente positivo; AWESOME: Excelente, muito positivo. Remove espaços externos e converte para maiúsculas antes de validar, sem avaliação padrão.',
  })
  rating: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 5000,
    example: 'Concluí a integração.',
    description:
      'Texto simples. Remove espaços externos e preserva quebras de linha internas. Ausente, null ou vazio resulta em null. Limite de 5.000 caracteres após normalização.',
  })
  description?: string | null;
}
```

### `daily-create.controller.output.ts`

DTO HTTP com datas serializadas e nomes públicos.

```ts
import { ApiProperty } from '@nestjs/swagger';

export class DailyCreateControllerOutput {
  @ApiProperty({ format: 'uuid' }) readonly id: string;
  @ApiProperty({ format: 'date' }) readonly date: string;
  @ApiProperty({ enum: ['AWFUL', 'BAD', 'OK', 'GOOD', 'AWESOME'] })
  readonly rating: string;
  @ApiProperty({ type: String, nullable: true }) readonly description:
    string | null;
  @ApiProperty({
    format: 'date-time',
    description: 'Instante UTC da criação; referência imutável do registro.',
  })
  readonly created_at: string;
  @ApiProperty({ format: 'date-time' }) readonly updated_at: string;

  constructor(data: {
    id: string;
    date: string;
    rating: string;
    description: string | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    this.id = data.id;
    this.date = data.date;
    this.rating = data.rating;
    this.description = data.description;
    this.created_at = data.createdAt.toISOString();
    this.updated_at = data.updatedAt.toISOString();
  }
}
```

### `daily-create.validator.ts`

A validação retorna Result e não lança exceções para entradas inválidas.

```ts
import { Injectable } from '@nestjs/common';
import { ErrorCodeEnum } from '../../../../shared/error-code.enum.ts';
import { Result } from '../../../../shared/result.ts';
import { DailyDateVO } from '../../domain/vos/daily-date.vo.ts';
import { DailyCreateControllerInput } from './daily-create.controller.input.ts';

@Injectable()
export class DailyCreateValidator {
  validate(body: unknown): Result<DailyCreateControllerInput> {
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      return this.invalid('A requisição deve conter um objeto JSON válido.');
    }
    const data = body as Record<string, unknown>;
    for (const field of Object.keys(data)) {
      if (!['date', 'rating', 'description'].includes(field)) {
        return this.invalid(`O campo ${field} não é permitido.`, field);
      }
    }
    for (const field of ['date', 'rating']) {
      if (data[field] === undefined || data[field] === null) {
        return this.invalid(`O campo ${field} é obrigatório.`, field);
      }
      if (typeof data[field] !== 'string') {
        return this.invalid(`O campo ${field} possui um tipo inválido.`, field);
      }
    }
    if (
      data.description !== undefined &&
      data.description !== null &&
      typeof data.description !== 'string'
    ) {
      return this.invalid(
        'O campo description possui um tipo inválido.',
        'description',
      );
    }
    const date = data.date as string;
    const invalidDate = 'Informe uma data válida no formato DD/MM/YYYY.';
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(date)) {
      return this.invalid(invalidDate, 'date');
    }
    const parsed = DailyDateVO.create({
      value: date.split('/').reverse().join('-'),
    });
    if (parsed.kind === 'failure') return this.invalid(invalidDate, 'date');
    if (parsed.value === null) {
      return Result.failure({ message: 'Expected calendar date on success' });
    }
    const input = new DailyCreateControllerInput();
    input.date = parsed.value.value;
    input.rating = data.rating as string;
    input.description = data.description as string | null | undefined;
    return Result.success(input);
  }

  private invalid(
    message: string,
    field?: string,
  ): Result<DailyCreateControllerInput> {
    return Result.failure({
      code: ErrorCodeEnum.INVALID_REQUEST,
      message,
      field,
    });
  }
}
```

### `daily.controller.ts`

O controller valida, chama o serviço e envia o status e o body produzidos pelo
presenter. O catch é apenas a fronteira para exceções inesperadas. O exemplo
mostra os decorators de entrada e sucesso; documente também os erros 400, 422,
409 e 500 no Swagger.

```ts
import { Body, Controller, Post, Res } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiTags } from '@nestjs/swagger';
import * as express from 'express';
import { HttpPresenter } from '../../../../infra/http/http.presenter.ts';
import { CreateDailyService } from '../../application/create-daily.service.ts';
import { CreateDailyServiceInput } from '../../application/create-daily.service.input.ts';
import { DailyCreateControllerInput } from './daily-create.controller.input.ts';
import { DailyCreateControllerOutput } from './daily-create.controller.output.ts';
import { DailyCreateValidator } from './daily-create.validator.ts';

@ApiTags('Dailies')
@Controller('api/dailies')
export class DailyController {
  constructor(
    private readonly service: CreateDailyService,
    private readonly validator: DailyCreateValidator,
    private readonly presenter: HttpPresenter,
  ) {}

  @Post()
  @ApiBody({ type: DailyCreateControllerInput })
  @ApiCreatedResponse({ type: DailyCreateControllerOutput })
  async create(
    @Body() body: unknown,
    @Res() response: express.Response,
  ): Promise<void> {
    try {
      const request = this.validator.validate(body);
      if (request.kind === 'failure' || request.value === null) {
        const failure = this.presenter.failure(request.error);
        response.status(failure.status).json(failure.body);
        return;
      }
      const result = await this.service.execute(
        new CreateDailyServiceInput({
          date: request.value.date,
          rating: request.value.rating,
          description: request.value.description ?? null,
        }),
      );
      const presented = this.presenter.present(result, {
        status: 201,
        map: (output) => new DailyCreateControllerOutput(output),
      });
      response.status(presented.status).json(presented.body);
    } catch {
      const failure = this.presenter.failure(null);
      response.status(failure.status).json(failure.body);
    }
  }
}
```
