import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, QueryFailedError, Repository } from 'typeorm';
import { Result } from '../../../../shared/result.ts';
import {
  DailyRepository,
  DailyRepositoryErrorCodeEnum,
  type DailyDateRange,
  type DailyRecord,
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

  async findByDateRange({
    startDate,
    endDate,
  }: DailyDateRange): Promise<Result<DailyRecord[]>> {
    const from = startDate === '0000-12-31' ? '0001-12-31 BC' : startDate;
    const dailies = await this.repository
      .createQueryBuilder('daily')
      .select('daily.id', 'id')
      .addSelect(
        `CASE WHEN daily.date = DATE '0001-12-31 BC'
          THEN '0000-12-31'
          ELSE to_char(CAST(daily.date AS timestamp), 'YYYY-MM-DD')
        END`,
        'date',
      )
      .addSelect('daily.rating', 'rating')
      .addSelect('daily.description', 'description')
      .addSelect('daily.createdAt', 'createdAt')
      .addSelect('daily.updatedAt', 'updatedAt')
      .where({ date: Between(from, endDate) })
      .orderBy('daily.date', 'DESC')
      .getRawMany<DailyRecord>();
    return Result.success(dailies);
  }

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
