import { randomUUID } from 'node:crypto';
import { Result } from '../../../../shared/result.ts';
import { DailyError, DailyErrorCodeEnum } from '../daily.error.ts';
import { DailyDateVO } from '../vos/daily-date.vo.ts';
import { DailyDescriptionVO } from '../vos/daily-description.vo.ts';
import { DailyRatingVO } from '../vos/daily-rating.vo.ts';

type DailyProps = {
  readonly id: string;
  readonly date: DailyDateVO;
  readonly rating: DailyRatingVO;
  readonly description: DailyDescriptionVO;
  readonly createdAt: number;
  readonly updatedAt: number;
};

export class DailyAggregate {
  private readonly _props: DailyProps;

  constructor(input: DailyProps) {
    this._props = { ...input };
  }

  static create(input: {
    date: string;
    rating: string;
    description?: string | null;
    today: string;
    now: Date;
  }): Result<DailyAggregate, DailyError> {
    const dateResult = DailyDateVO.create({ value: input.date });
    if (dateResult.kind === 'failure') return Result.failure(dateResult.error);
    const date = dateResult.value;
    const todayResult = DailyDateVO.create({ value: input.today });
    if (todayResult.kind === 'failure')
      return Result.failure(todayResult.error);
    const today = todayResult.value;
    const earliest = new Date(`${today.value}T00:00:00.000Z`);
    earliest.setUTCDate(earliest.getUTCDate() - 6);
    if (
      date.value < earliest.toISOString().slice(0, 10) ||
      date.value > today.value
    ) {
      return Result.failure(
        new DailyError(
          'A data deve estar entre hoje e os seis dias anteriores, inclusive.',
          DailyErrorCodeEnum.DATE_OUT_OF_RANGE,
          'date',
        ),
      );
    }
    const ratingResult = DailyRatingVO.create({ value: input.rating });
    if (ratingResult.kind === 'failure')
      return Result.failure(ratingResult.error);
    const rating = ratingResult.value;
    const descriptionResult = DailyDescriptionVO.create({
      value: input.description,
    });
    if (descriptionResult.kind === 'failure')
      return Result.failure(descriptionResult.error);
    return Result.success(
      new DailyAggregate({
        id: randomUUID(),
        date,
        rating,
        description: descriptionResult.value,
        createdAt: input.now.getTime(),
        updatedAt: input.now.getTime(),
      }),
    );
  }

  static restore(input: {
    id: string;
    date: string;
    rating: string;
    description: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): Result<DailyAggregate, DailyError> {
    const date = DailyDateVO.create({ value: input.date });
    if (date.kind === 'failure') return Result.failure(date.error);
    const rating = DailyRatingVO.create({ value: input.rating });
    if (rating.kind === 'failure') return Result.failure(rating.error);
    const description = DailyDescriptionVO.create({ value: input.description });
    if (description.kind === 'failure')
      return Result.failure(description.error);
    return Result.success(
      new DailyAggregate({
        id: input.id,
        date: date.value,
        rating: rating.value,
        description: description.value,
        createdAt: input.createdAt.getTime(),
        updatedAt: input.updatedAt.getTime(),
      }),
    );
  }

  edit(input: {
    date?: string;
    rating?: string;
    description?: string | null;
    createdOn: string;
    today: string;
    now: Date;
  }): Result<DailyAggregate, DailyError> {
    let { date, rating, description } = this._props;
    if (input.date !== undefined) {
      const parsed = DailyDateVO.create({ value: input.date });
      if (parsed.kind === 'failure') return Result.failure(parsed.error);
      const distance =
        Date.parse(`${parsed.value.value}T00:00:00Z`) -
        Date.parse(`${input.createdOn}T00:00:00Z`);
      if (
        Math.abs(distance) > 7 * 86_400_000 ||
        parsed.value.value > input.today
      ) {
        return Result.failure(
          new DailyError(
            'A data deve estar entre sete dias antes e sete dias depois do dia de criação, inclusive, e não pode ser posterior a hoje em America/Sao_Paulo.',
            DailyErrorCodeEnum.DATE_OUT_OF_RANGE,
            'date',
          ),
        );
      }
      date = parsed.value;
    }
    if (input.rating !== undefined) {
      const parsed = DailyRatingVO.create({ value: input.rating });
      if (parsed.kind === 'failure') return Result.failure(parsed.error);
      rating = parsed.value;
    }
    if (input.description !== undefined) {
      const parsed = DailyDescriptionVO.create({ value: input.description });
      if (parsed.kind === 'failure') return Result.failure(parsed.error);
      description = parsed.value;
    }
    if (
      date.value === this.date &&
      rating.value === this.rating &&
      description.value === this.description
    ) {
      return Result.success(this);
    }
    return Result.success(
      new DailyAggregate({
        ...this._props,
        date,
        rating,
        description,
        updatedAt: input.now.getTime(),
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
    return this._props.description.value;
  }
  get createdAt(): Date {
    return new Date(this._props.createdAt);
  }
  get updatedAt(): Date {
    return new Date(this._props.updatedAt);
  }
}
