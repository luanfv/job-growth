# Agregados e value objects

[Catálogo de regras](../AGENTS.md) · [Exemplos](#exemplos)

- Agregados são classes com identidade e estado encapsulado em `_props`.
  A factory valida os dados, cria os value objects e gera o ID; o construtor recebe
  estado tipado e preserva a identidade na reconstrução.
- Value objects são imutáveis, com construtor privado, valor `readonly` e getter.
  A factory aplica a normalização do requisito antes de validar e instanciar.
- Preserve as invariantes da Daily: data de hoje até seis dias anteriores em
  `America/Sao_Paulo`, avaliação normalizada com `trim().toUpperCase()`, descrição
  normalizada de até 5.000 caracteres Unicode e referência de criação imutável.
  O serviço obtém o instante com `new Date()` e fornece a referência ao agregado.

## Exemplos

Cada bloco representa um arquivo ilustrativo do fluxo da Daily. Os imports
seguem a organização de camadas exemplificada em [Arquitetura](architecture.md).

- [daily.error.ts](#dailyerrorts)
- [daily-date.vo.ts](#daily-datevots)
- [daily-rating.vo.ts](#daily-ratingvots)
- [daily.aggregate.ts](#dailyaggregatets)

### `daily.error.ts`

Os erros pertencem ao domínio e não conhecem HTTP.

```ts
import { ErrorCodeEnum } from '../../../shared/error-code.enum.ts';

export class DailyError extends Error {
  constructor(
    message: string,
    readonly code: ErrorCodeEnum = ErrorCodeEnum.VALIDATION_ERROR,
  ) {
    super(message);
  }
}

export class DailyDateInvalidError extends Error {
  readonly code = ErrorCodeEnum.INVALID_REQUEST;

  constructor() {
    super('Informe uma data válida no formato DD/MM/YYYY.');
  }
}
```

### `daily-date.vo.ts`

O VO rejeita datas de calendário inexistentes e preserva o formato interno YYYY-MM-DD.

```ts
import { Result } from '../../../../shared/result.ts';
import { DailyDateInvalidError } from '../daily.error.ts';

export class DailyDateVO {
  private constructor(private readonly _value: string) {}

  static create(input: {
    value: string;
  }): Result<DailyDateVO, DailyDateInvalidError> {
    const value = input.value;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      value.startsWith('0000-') ||
      !Number.isFinite(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== value
    ) {
      return Result.failure(new DailyDateInvalidError());
    }
    return Result.success(new DailyDateVO(value));
  }

  get value(): string {
    return this._value;
  }
}
```

### `daily-rating.vo.ts`

O VO aplica trim e conversão para maiúsculas antes de validar a lista de avaliações.

```ts
import { Result } from '../../../../shared/result.ts';
import { DailyError } from '../daily.error.ts';

export class DailyRatingVO {
  private static readonly VALUES: readonly string[] = [
    'AWFUL',
    'BAD',
    'OK',
    'GOOD',
    'AWESOME',
  ];

  private constructor(private readonly _value: string) {}

  static create(input: { value: string }): Result<DailyRatingVO, DailyError> {
    const value = input.value.trim().toUpperCase();
    if (!this.VALUES.includes(value)) {
      return Result.failure(
        new DailyError('A avaliação deve ser AWFUL, BAD, OK, GOOD ou AWESOME.'),
      );
    }
    return Result.success(new DailyRatingVO(value));
  }

  get value(): string {
    return this._value;
  }
}
```

### `daily.aggregate.ts`

A factory valida as invariantes e gera a identidade. O construtor preserva o estado tipado na reconstrução; getters não expõem referências mutáveis às datas internas.

```ts
import { randomUUID } from 'node:crypto';
import { Result } from '../../../../shared/result.ts';
import { DailyDateInvalidError, DailyError } from '../daily.error.ts';
import { DailyDateVO } from '../vos/daily-date.vo.ts';
import { DailyRatingVO } from '../vos/daily-rating.vo.ts';

type DailyProps = {
  readonly id: string;
  readonly date: DailyDateVO;
  readonly rating: DailyRatingVO;
  readonly description: string | null;
  readonly createdAt: number;
};

type DailyCreate = {
  date: string;
  rating: string;
  description?: string | null;
  today: string;
  now: Date;
};

export class DailyAggregate {
  private readonly _props: DailyProps;

  constructor(input: DailyProps) {
    this._props = { ...input };
  }

  static create(
    input: DailyCreate,
  ): Result<DailyAggregate, DailyError | DailyDateInvalidError> {
    const dateResult = DailyDateVO.create({ value: input.date });
    if (dateResult.error !== null) return Result.failure(dateResult.error);
    const date = dateResult.value;
    if (date === null) throw new Error('Expected daily date on success');

    const todayResult = DailyDateVO.create({ value: input.today });
    if (todayResult.error !== null) return Result.failure(todayResult.error);
    const today = todayResult.value;
    if (today === null) throw new Error('Expected current date on success');
    const earliest = new Date(`${today.value}T00:00:00.000Z`);
    earliest.setUTCDate(earliest.getUTCDate() - 6);
    if (
      date.value < earliest.toISOString().slice(0, 10) ||
      date.value > today.value
    ) {
      return Result.failure(
        new DailyError(
          'A data deve estar entre hoje e os seis dias anteriores, inclusive.',
        ),
      );
    }
    const ratingResult = DailyRatingVO.create({ value: input.rating });
    if (ratingResult.error !== null) return Result.failure(ratingResult.error);
    const rating = ratingResult.value;
    if (rating === null) throw new Error('Expected daily rating on success');
    const description = input.description?.trim() || null;
    if (description !== null && Array.from(description).length > 5000) {
      return Result.failure(
        new DailyError('O relato deve ter no máximo 5.000 caracteres.'),
      );
    }
    return Result.success(
      new DailyAggregate({
        id: randomUUID(),
        date,
        rating,
        description,
        createdAt: input.now.getTime(),
      }),
    );
  }

  get id(): string {
    return this._props.id;
  }
  get date(): string {
    return this._props.date.value;
  }
  get rating(): string {
    return this._props.rating.value;
  }
  get description(): string | null {
    return this._props.description;
  }
  get createdAt(): Date {
    return new Date(this._props.createdAt);
  }
  get updatedAt(): Date {
    return new Date(this._props.createdAt);
  }
}
```
