import { Injectable } from '@nestjs/common';
import { ErrorCodeEnum } from '../../shared/error-code.enum.ts';
import { Result, type ResultError } from '../../shared/result.ts';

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
    [ErrorCodeEnum.DAILY_DATE_OUT_OF_RANGE, 422],
    [ErrorCodeEnum.DAILY_RATING_INVALID, 422],
    [ErrorCodeEnum.DAILY_DESCRIPTION_TOO_LONG, 422],
    [ErrorCodeEnum.DAILY_DATE_ALREADY_EXISTS, 409],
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
    if (!error || status === undefined)
      return new HttpResponse<never>(500, {
        message: 'Ocorreu um erro inesperado',
      });
    return new HttpResponse<never>(status, {
      code: error.code,
      message: error.message,
      ...(error.field ? { field: error.field } : {}),
    });
  }
}
