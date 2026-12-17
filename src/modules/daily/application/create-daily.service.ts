import { Injectable } from '@nestjs/common';
import { Result } from '../../../shared/result.ts';
import { DailyAggregate } from '../domain/aggregates/daily.aggregate.ts';
import { DailyError } from '../domain/daily.error.ts';
import { DailyRepository } from './daily.repository.ts';
import { CreateDailyServiceInput } from './create-daily.service.input.ts';
import { CreateDailyServiceOutput } from './create-daily.service.output.ts';

@Injectable()
export class CreateDailyService {
  constructor(private readonly repository: DailyRepository) {}

  async execute(
    input: CreateDailyServiceInput,
  ): Promise<Result<CreateDailyServiceOutput, DailyError>> {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const part = (type: string) =>
      parts.find((item) => item.type === type)!.value;
    const created = DailyAggregate.create({
      date: input.date,
      rating: input.rating,
      description: input.description,
      today: `${part('year')}-${part('month')}-${part('day')}`,
      now,
    });
    if (created.kind === 'failure') return Result.failure(created.error);
    const daily = created.value;
    const inserted = await this.repository.insert(daily);
    if (inserted.kind === 'failure') {
      return Result.failure(inserted.error);
    }
    return Result.success(
      new CreateDailyServiceOutput({
        id: daily.id,
        date: daily.date,
        rating: daily.rating,
        description: daily.description,
        createdAt: daily.createdAt,
        updatedAt: daily.updatedAt,
      }),
    );
  }
}
