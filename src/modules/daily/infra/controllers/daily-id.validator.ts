import { Result } from '../../../../shared/result.ts';
import { dailyNotFound } from '../../application/daily-not-found.error.ts';

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validateDailyId(id: unknown): Result<string> {
  if (typeof id !== 'string' || id.length !== 36 || !uuidPattern.test(id)) {
    return Result.failure(dailyNotFound);
  }
  return Result.success(id);
}
