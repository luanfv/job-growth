import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { Result } from '../../../../shared/result.ts';
import {
  DailyRepository,
  DailyRepositoryErrorCodeEnum,
  type DailyRepositoryError,
} from '../../application/daily.repository.ts';
import { DailyAggregate } from '../../domain/aggregates/daily.aggregate.ts';
import { DailyEntity } from './daily.entity.ts';

@Injectable()
export class TypeormDailyRepository implements DailyRepository {
  constructor(
    @InjectRepository(DailyEntity)
    private readonly repository: Repository<DailyEntity>,
  ) {}

  async insert(
    daily: DailyAggregate,
  ): Promise<Result<void, DailyRepositoryError>> {
    try {
      await this.repository.insert({
        id: daily.id,
        date: daily.date,
        rating: daily.rating,
        description: daily.description,
        createdAt: daily.createdAt,
        updatedAt: daily.updatedAt,
      });
      return Result.success(undefined);
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const driver = error.driverError as Error & {
          code?: string;
          constraint?: string;
        };
        if (
          driver.code === '23505' &&
          driver.constraint === 'uq_dailies_date'
        ) {
          return Result.failure({
            code: DailyRepositoryErrorCodeEnum.DATE_ALREADY_EXISTS,
            message: 'Já existe uma Daily para esta data.',
            field: 'date',
          });
        }
      }
      throw error;
    }
  }
}
