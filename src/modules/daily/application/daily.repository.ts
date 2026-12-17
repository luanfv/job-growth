import { Result } from '../../../shared/result.ts';
import { DailyAggregate } from '../domain/aggregates/daily.aggregate.ts';
import { DailyError } from '../domain/daily.error.ts';

export abstract class DailyRepository {
  abstract insert(daily: DailyAggregate): Promise<Result<void, DailyError>>;
}
