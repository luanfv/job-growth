import { ErrorCodeEnum } from '../../../../shared/error-code.enum.ts';
import { Result } from '../../../../shared/result.ts';
import { DailyError } from '../daily.error.ts';

export class DailyRatingVO {
  private constructor(private readonly _value: string) {}

  static create(input: { value: string }): Result<DailyRatingVO, DailyError> {
    const value = input.value.trim().toUpperCase();
    if (!['AWFUL', 'BAD', 'OK', 'GOOD', 'AWESOME'].includes(value)) {
      return Result.failure(
        new DailyError(
          'A avaliação deve ser AWFUL, BAD, OK, GOOD ou AWESOME.',
          ErrorCodeEnum.DAILY_RATING_INVALID,
          'rating',
        ),
      );
    }
    return Result.success(new DailyRatingVO(value));
  }

  get value(): string {
    return this._value;
  }
}
