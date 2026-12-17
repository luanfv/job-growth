import { ErrorCodeEnum } from './error-code.enum.ts';

export type ResultError = {
  readonly code?: ErrorCodeEnum;
  readonly message: string;
};

export class Result<T, E extends ResultError = ResultError> {
  private constructor(
    public readonly kind: 'success' | 'failure',
    public readonly value: T | null,
    public readonly error: E | null,
  ) {}

  static success<T, E extends ResultError = ResultError>(
    value: T,
  ): Result<T, E> {
    return new Result<T, E>('success', value, null);
  }

  static failure<T = never, E extends ResultError = ResultError>(
    error: E,
  ): Result<T, E> {
    return new Result<T, E>('failure', null, error);
  }
}
