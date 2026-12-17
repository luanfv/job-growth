import { ErrorCodeEnum } from './error-code.enum.ts';

export type ResultError = {
  readonly code?: ErrorCodeEnum;
  readonly message: string;
};

type ResultKind = 'success' | 'failure';

class ResultState<T, E extends ResultError, K extends ResultKind> {
  private constructor(
    public readonly kind: K,
    public readonly value: K extends 'success' ? T : null,
    public readonly error: K extends 'failure' ? E : null,
  ) {}

  static success<T, E extends ResultError = ResultError>(
    value: T,
  ): ResultState<T, E, 'success'> {
    return new ResultState<T, E, 'success'>('success', value, null);
  }

  static failure<T = never, E extends ResultError = ResultError>(
    error: E,
  ): ResultState<T, E, 'failure'> {
    return new ResultState<T, E, 'failure'>('failure', null, error);
  }
}

export type Result<T, E extends ResultError = ResultError> =
  ResultState<T, E, 'success'> | ResultState<T, E, 'failure'>;

export const Result = ResultState;
