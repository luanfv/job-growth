import { Injectable } from '@nestjs/common';
import { Result } from '../../../shared/result.ts';
import { DailyAggregate } from '../domain/aggregates/daily.aggregate.ts';
import { DailyErrorCodeEnum, type DailyError } from '../domain/daily.error.ts';
import {
  DailyRepository,
  DailyRepositoryErrorCodeEnum,
  type DailyRepositoryError,
} from './daily.repository.ts';
import {
  CreateDailyServiceErrorCodeEnum,
  type CreateDailyServiceError,
} from './create-daily.service.error.ts';
import { CreateDailyServiceInput } from './create-daily.service.input.ts';
import { CreateDailyServiceOutput } from './create-daily.service.output.ts';

const createDailyErrorCodes: Record<
  DailyErrorCodeEnum | DailyRepositoryErrorCodeEnum,
  CreateDailyServiceErrorCodeEnum
> = {
  [DailyErrorCodeEnum.DATE_INVALID]:
    CreateDailyServiceErrorCodeEnum.DATE_INVALID,
  [DailyErrorCodeEnum.DATE_OUT_OF_RANGE]:
    CreateDailyServiceErrorCodeEnum.DATE_OUT_OF_RANGE,
  [DailyErrorCodeEnum.RATING_INVALID]:
    CreateDailyServiceErrorCodeEnum.RATING_INVALID,
  [DailyErrorCodeEnum.DESCRIPTION_TOO_LONG]:
    CreateDailyServiceErrorCodeEnum.DESCRIPTION_TOO_LONG,
  [DailyRepositoryErrorCodeEnum.DATE_ALREADY_EXISTS]:
    CreateDailyServiceErrorCodeEnum.DATE_ALREADY_EXISTS,
};

@Injectable()
export class CreateDailyService {
  constructor(private readonly repository: DailyRepository) {}

  async execute(
    input: CreateDailyServiceInput,
  ): Promise<Result<CreateDailyServiceOutput, CreateDailyServiceError>> {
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
    if (created.kind === 'failure') {
      return Result.failure(this.toCreateDailyServiceError(created.error));
    }
    const daily = created.value;
    const inserted = await this.repository.insert(daily);
    if (inserted.kind === 'failure') {
      return Result.failure(this.toCreateDailyServiceError(inserted.error));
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

  private toCreateDailyServiceError({
    code,
    message,
    field,
  }: DailyError | DailyRepositoryError): CreateDailyServiceError {
    if (!Object.hasOwn(createDailyErrorCodes, code))
      return {
        code: CreateDailyServiceErrorCodeEnum.UNEXPECTED_ERROR,
        message: 'Ocorreu um erro inesperado',
      };
    return { code: createDailyErrorCodes[code], message, field };
  }
}
