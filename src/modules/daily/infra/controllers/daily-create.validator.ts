import { Injectable } from '@nestjs/common';
import { HttpErrorCodeEnum } from '../../../../infra/http/http-error-code.enum.ts';
import { Result, type ResultError } from '../../../../shared/result.ts';
import { DailyDateVO } from '../../domain/vos/daily-date.vo.ts';
import { DailyCreateControllerInput } from './daily-create.controller.input.ts';

type DailyCreateValidationError = ResultError<HttpErrorCodeEnum> & {
  readonly field?: string;
};

@Injectable()
export class DailyCreateValidator {
  validate(
    body: unknown,
  ): Result<DailyCreateControllerInput, DailyCreateValidationError> {
    if (body === null || typeof body !== 'object' || Array.isArray(body))
      return this.invalid('A requisição deve conter um objeto JSON válido.');
    const data = body as Record<string, unknown>;
    for (const field of Object.keys(data)) {
      if (!['date', 'rating', 'description'].includes(field))
        return this.invalid(`O campo ${field} não é permitido.`, field);
    }
    for (const field of ['date', 'rating']) {
      if (data[field] === undefined || data[field] === null)
        return this.invalid(`O campo ${field} é obrigatório.`, field);
      if (typeof data[field] !== 'string')
        return this.invalid(`O campo ${field} possui um tipo inválido.`, field);
    }
    if (
      data.description !== undefined &&
      data.description !== null &&
      typeof data.description !== 'string'
    )
      return this.invalid(
        'O campo description possui um tipo inválido.',
        'description',
      );
    const date = data.date as string;
    const invalidDate = 'Informe uma data válida no formato DD/MM/YYYY.';
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(date))
      return this.invalid(invalidDate, 'date');
    const parsed = DailyDateVO.create({
      value: date.split('/').reverse().join('-'),
    });
    if (parsed.kind === 'failure') return this.invalid(invalidDate, 'date');
    if (parsed.value === null)
      return Result.failure({ message: 'Expected date on success' });
    const input = new DailyCreateControllerInput();
    input.date = parsed.value.value;
    input.rating = data.rating as string;
    input.description = data.description as string | null | undefined;
    return Result.success(input);
  }

  private invalid(
    message: string,
    field?: string,
  ): Result<DailyCreateControllerInput, DailyCreateValidationError> {
    return Result.failure({
      code: HttpErrorCodeEnum.REQUEST_INVALID,
      message,
      field,
    });
  }
}
