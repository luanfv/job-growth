import { Injectable } from '@nestjs/common';
import { Result } from '../../../../shared/result.ts';
import { dailyNotFound } from '../daily-not-found.error.ts';
import { DailyRepository } from '../daily.repository.ts';
import type { DeleteDailyServiceInput } from './delete-daily.service.input.ts';

@Injectable()
export class DeleteDailyService {
  constructor(private readonly repository: DailyRepository) {}

  async execute(input: DeleteDailyServiceInput): Promise<Result<void>> {
    const deleted = await this.repository.deleteById(input.id);
    if (deleted.kind === 'failure') return Result.failure(deleted.error);
    if (!deleted.value) return Result.failure(dailyNotFound);
    return Result.success(undefined);
  }
}
