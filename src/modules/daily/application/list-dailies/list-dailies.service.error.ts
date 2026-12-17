import type { ResultError } from '../../../../shared/result.ts';

export enum ListDailiesServiceErrorCodeEnum {
  FUTURE_WEEK = 'LIST_DAILIES_FUTURE_WEEK',
}

export type ListDailiesServiceError =
  ResultError<ListDailiesServiceErrorCodeEnum> & { readonly field?: string };
