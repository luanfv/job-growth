import { Result } from '../../../shared/result.ts';
import { DailyAggregate } from '../domain/aggregates/daily.aggregate.ts';

export enum DailyRepositoryErrorCodeEnum {
  DATE_ALREADY_EXISTS = 'DATE_ALREADY_EXISTS',
}

export type DailyRepositoryError = {
  readonly code: DailyRepositoryErrorCodeEnum;
  readonly message: string;
  readonly field: string;
};

export abstract class DailyRepository {
  abstract insert(
    daily: DailyAggregate,
  ): Promise<Result<void, DailyRepositoryError>>;
}
