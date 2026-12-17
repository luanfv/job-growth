import { randomUUID } from 'node:crypto';
import { ErrorCodeEnum } from '../../../../shared/error-code.enum.ts';
import { Result } from '../../../../shared/result.ts';
import { DailyError } from '../daily.error.ts';
import { DailyDateVO } from '../vos/daily-date.vo.ts';
import { DailyRatingVO } from '../vos/daily-rating.vo.ts';

type DailyProps = {
  readonly id: string;
  readonly date: DailyDateVO;
  readonly rating: DailyRatingVO;
  readonly description: string | null;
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
          ErrorCodeEnum.DAILY_DATE_OUT_OF_RANGE,
          'date',
        ),
      );
    }
    const ratingResult = DailyRatingVO.create({ value: input.rating });
    if (ratingResult.kind === 'failure')
      return Result.failure(ratingResult.error);
    const rating = ratingResult.value;
    const description = input.description?.trim() || null;
    if (description !== null && Array.from(description).length > 5000) {
      return Result.failure(
        new DailyError(
          'O relato deve ter no máximo 5.000 caracteres.',
          ErrorCodeEnum.DAILY_DESCRIPTION_TOO_LONG,
          'description',
        ),
      );
    }
    return Result.success(
      new DailyAggregate({
        id: randomUUID(),
        date,
        rating,
        description,
        createdAt: input.now.getTime(),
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
    return this._props.description;
  }
  get createdAt(): Date {
    return new Date(this._props.createdAt);
  }
  get updatedAt(): Date {
    return new Date(this._props.updatedAt);
  }
}
