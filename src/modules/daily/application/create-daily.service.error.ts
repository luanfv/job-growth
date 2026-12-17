export enum CreateDailyServiceErrorCodeEnum {
  DATE_INVALID = 'CREATE_DAILY_DATE_INVALID',
  DATE_OUT_OF_RANGE = 'CREATE_DAILY_DATE_OUT_OF_RANGE',
  RATING_INVALID = 'CREATE_DAILY_RATING_INVALID',
  DESCRIPTION_TOO_LONG = 'CREATE_DAILY_DESCRIPTION_TOO_LONG',
  DATE_ALREADY_EXISTS = 'CREATE_DAILY_DATE_ALREADY_EXISTS',
  UNEXPECTED_ERROR = 'CREATE_DAILY_UNEXPECTED_ERROR',
}

export type CreateDailyServiceError = {
  readonly code: CreateDailyServiceErrorCodeEnum;
  readonly message: string;
  readonly field?: string;
};
