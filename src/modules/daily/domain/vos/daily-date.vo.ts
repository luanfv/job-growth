import { ErrorCodeEnum } from '../../../../shared/error-code.enum.ts';
import { Result } from '../../../../shared/result.ts';
import { DailyError } from '../daily.error.ts';

export class DailyDateVO {
  private constructor(private readonly _value: string) {}

  static create(input: { value: string }): Result<DailyDateVO, DailyError> {
    const value = input.value;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      value.startsWith('0000-') ||
      !Number.isFinite(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== value
    ) {
      return Result.failure(
        new DailyError(
          'Informe uma data válida no formato YYYY-MM-DD.',
          ErrorCodeEnum.INVALID_REQUEST,
          'date',
        ),
      );
    }
    return Result.success(new DailyDateVO(value));
  }

  get value(): string {
    return this._value;
  }
}
