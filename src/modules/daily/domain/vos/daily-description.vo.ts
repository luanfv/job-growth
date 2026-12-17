import { ErrorCodeEnum } from '../../../../shared/error-code.enum.ts';
import { Result } from '../../../../shared/result.ts';
import { DailyError } from '../daily.error.ts';

export class DailyDescriptionVO {
  private constructor(private readonly _value: string | null) {}

  static create(input: {
    value?: string | null;
  }): Result<DailyDescriptionVO, DailyError> {
    const value = input.value?.trim() || null;
    if (value !== null && Array.from(value).length > 5000) {
      return Result.failure(
        new DailyError(
          'O relato deve ter no máximo 5.000 caracteres.',
          ErrorCodeEnum.DAILY_DESCRIPTION_TOO_LONG,
          'description',
        ),
      );
    }
    return Result.success(new DailyDescriptionVO(value));
  }

  get value(): string | null {
    return this._value;
  }
}
