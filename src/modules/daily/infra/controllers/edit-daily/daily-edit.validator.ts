import { ErrorCodeEnum } from '../../../../../shared/error-code.enum.ts';
import { Result, type ResultError } from '../../../../../shared/result.ts';
import { DailyDateVO } from '../../../domain/vos/daily-date.vo.ts';
import { BRAZILIAN_DATE_PATTERN } from '../brazilian-date.ts';
import { DailyEditControllerInput } from './daily-edit.controller.input.ts';

type DailyEditValidationError = ResultError & { readonly field?: string };

const datePattern = new RegExp(BRAZILIAN_DATE_PATTERN);

export function validateDailyEdit(
  body: unknown,
): Result<DailyEditControllerInput, DailyEditValidationError> {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return invalid('A requisição deve conter um objeto JSON válido.');
  }
  const fields = Object.entries(body) as [string, unknown][];
  if (fields.length === 0) {
    return invalid('Informe ao menos um campo para editar a Daily.');
  }

  const input = new DailyEditControllerInput();
  for (const [field, value] of fields) {
    if (field !== 'date' && field !== 'rating' && field !== 'description') {
      return invalid(`O campo ${field} não é permitido.`, field);
    }
    if (field === 'description' && value === null) {
      input.description = null;
      continue;
    }
    if (typeof value !== 'string') {
      return invalid(`O campo ${field} possui um tipo inválido.`, field);
    }
    if (field === 'date') {
      const invalidDate = 'Informe uma data válida no formato DD/MM/YYYY.';
      if (value.length !== 10 || !datePattern.test(value)) {
        return invalid(invalidDate, field);
      }
      const parsed = DailyDateVO.create({
        value: value.split('/').reverse().join('-'),
      });
      if (parsed.kind === 'failure') return invalid(invalidDate, field);
      input.date = parsed.value.value;
    } else {
      input[field] = value;
    }
  }
  return Result.success(input);
}

function invalid(
  message: string,
  field?: string,
): Result<DailyEditControllerInput, DailyEditValidationError> {
  return Result.failure({
    code: ErrorCodeEnum.INVALID_REQUEST,
    message,
    field,
  });
}
