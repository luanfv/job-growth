export enum DailyErrorCodeEnum {
  DATE_INVALID = 'DATE_INVALID',
  DATE_OUT_OF_RANGE = 'DATE_OUT_OF_RANGE',
  RATING_INVALID = 'RATING_INVALID',
  DESCRIPTION_TOO_LONG = 'DESCRIPTION_TOO_LONG',
}

export class DailyError extends Error {
  constructor(
    message: string,
    readonly code: DailyErrorCodeEnum,
    readonly field: string,
  ) {
    super(message);
  }
}
