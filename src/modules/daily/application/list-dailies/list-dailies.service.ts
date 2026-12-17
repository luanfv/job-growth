import { Injectable } from '@nestjs/common';
import { Result } from '../../../../shared/result.ts';
import { DailyRepository } from '../daily.repository.ts';
import { saoPauloDate } from '../sao-paulo-date.ts';
import {
  ListDailiesServiceErrorCodeEnum,
  type ListDailiesServiceError,
} from './list-dailies.service.error.ts';
import type { ListDailiesServiceInput } from './list-dailies.service.input.ts';
import {
  ListDailiesServiceItemOutput,
  ListDailiesServiceOutput,
} from './list-dailies.service.output.ts';

@Injectable()
export class ListDailiesService {
  constructor(private readonly repository: DailyRepository) {}

  async execute(
    input: ListDailiesServiceInput,
  ): Promise<Result<ListDailiesServiceOutput, ListDailiesServiceError>> {
    const today = saoPauloDate(new Date());
    const sunday = new Date(`${input.date ?? today}T00:00:00.000Z`);
    sunday.setUTCDate(sunday.getUTCDate() - sunday.getUTCDay());
    const startDate = sunday.toISOString().slice(0, 10);
    if (startDate > today) {
      return Result.failure({
        code: ListDailiesServiceErrorCodeEnum.FUTURE_WEEK,
        message: 'A semana consultada deve ser a atual ou uma semana anterior.',
        field: 'date',
      });
    }

    const saturday = new Date(sunday);
    saturday.setUTCDate(saturday.getUTCDate() + 6);
    const lastDay = saturday.toISOString().slice(0, 10);
    const endDate = lastDay < today ? lastDay : today;
    const result = await this.repository.findByDateRange({
      startDate,
      endDate,
    });
    if (result.kind === 'failure') {
      return Result.failure({ message: 'Ocorreu um erro inesperado' });
    }
    const dailies = result.value.map(
      (daily) => new ListDailiesServiceItemOutput(daily),
    );
    return Result.success(
      new ListDailiesServiceOutput(startDate, endDate, dailies),
    );
  }
}
