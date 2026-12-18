import { Result } from '../../../shared/result.ts';
import { DailyAggregate } from '../domain/aggregates/daily.aggregate.ts';
import type { DailyError } from '../domain/daily.error.ts';

export enum DailyRepositoryErrorCodeEnum {
  DATE_ALREADY_EXISTS = 'DATE_ALREADY_EXISTS',
}

export type DailyRepositoryError = {
  readonly code: DailyRepositoryErrorCodeEnum;
  readonly message: string;
  readonly field: string;
};

export type DailyDateRange = {
  readonly startDate: string;
  readonly endDate: string;
};

export type DailyRecord = {
  readonly id: string;
  readonly date: string;
  readonly rating: string;
  readonly description: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
};

export abstract class DailyRepository {
  abstract insert(
    daily: DailyAggregate,
  ): Promise<Result<void, DailyRepositoryError>>;

  abstract findByDateRange(
    range: DailyDateRange,
  ): Promise<Result<DailyRecord[]>>;

  abstract deleteById(id: string): Promise<Result<boolean>>;

  abstract updateById(
    id: string,
    edit: (daily: DailyAggregate) => Result<DailyAggregate, DailyError>,
  ): Promise<Result<DailyAggregate | null, DailyError | DailyRepositoryError>>;
}
