export enum EditDailyServiceErrorCodeEnum {
  NOT_FOUND = 'EDIT_DAILY_NOT_FOUND',
  DATE_INVALID = 'EDIT_DAILY_DATE_INVALID',
  DATE_OUT_OF_RANGE = 'EDIT_DAILY_DATE_OUT_OF_RANGE',
  RATING_INVALID = 'EDIT_DAILY_RATING_INVALID',
  DESCRIPTION_TOO_LONG = 'EDIT_DAILY_DESCRIPTION_TOO_LONG',
  DATE_ALREADY_EXISTS = 'EDIT_DAILY_DATE_ALREADY_EXISTS',
}

export type EditDailyServiceError = {
  readonly code?: EditDailyServiceErrorCodeEnum;
  readonly message: string;
  readonly field?: string;
};
