import { ErrorCodeEnum } from '../../../shared/error-code.enum.ts';

export class DailyError extends Error {
  constructor(
    message: string,
    readonly code: ErrorCodeEnum,
    readonly field: string,
  ) {
    super(message);
  }
}
