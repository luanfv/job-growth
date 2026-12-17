import { HttpErrorCodeEnum } from '../../../../../infra/http/http-error-code.enum.ts';
import { Result, type ResultError } from '../../../../../shared/result.ts';
import { DailyDateVO } from '../../../domain/vos/daily-date.vo.ts';
import { BRAZILIAN_DATE_PATTERN } from '../brazilian-date.ts';
import { DailyListControllerInput } from './daily-list.controller.input.ts';

type DailyListValidationError = ResultError<HttpErrorCodeEnum> & {
  readonly field?: string;
};

const datePattern = new RegExp(BRAZILIAN_DATE_PATTERN);
const invalidDate = 'Informe uma data válida no formato DD/MM/YYYY.';

export function validateDailyList(
  query: unknown,
): Result<DailyListControllerInput, DailyListValidationError> {
  if (query === null || typeof query !== 'object' || Array.isArray(query)) {
    return invalid('A consulta deve conter parâmetros válidos.');
  }

  const params = query as Record<string, unknown>;
  const unknownField = Object.keys(params).find((field) => field !== 'date');
  if (unknownField !== undefined) {
    return invalid(
      `O parâmetro ${unknownField} não é permitido.`,
      unknownField,
    );
  }
  const date = params.date;
  if (date === undefined) return Result.success(new DailyListControllerInput());
  if (Array.isArray(date)) {
    return invalid(
      'O parâmetro date deve ser informado uma única vez.',
      'date',
    );
  }
  if (typeof date !== 'string' || !datePattern.test(date)) {
    return invalid(invalidDate, 'date');
  }
  const parsed = DailyDateVO.create({
    value: date.split('/').reverse().join('-'),
  });
  if (parsed.kind === 'failure') return invalid(invalidDate, 'date');
  return Result.success(new DailyListControllerInput(parsed.value.value));
}

function invalid(
  message: string,
  field?: string,
): Result<DailyListControllerInput, DailyListValidationError> {
  return Result.failure({
    code: HttpErrorCodeEnum.REQUEST_INVALID,
    message,
    field,
  });
}
