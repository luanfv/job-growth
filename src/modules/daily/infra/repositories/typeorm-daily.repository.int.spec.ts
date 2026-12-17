import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { Test, type TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { DailyRepositoryErrorCodeEnum } from '../../application/daily.repository.ts';
import { DailyEntity } from './daily.entity.ts';
import { TypeormDailyRepository } from './typeorm-daily.repository.ts';
import { DailyAggregateBuilder } from '../../domain/aggregates/daily.aggregate.test-builder.ts';

describe('TypeormDailyRepository integration tests', () => {
  const insert = jest.fn(async (_data: unknown) => undefined);
  let module: TestingModule;
  let repository: TypeormDailyRepository;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      providers: [
        TypeormDailyRepository,
        { provide: getRepositoryToken(DailyEntity), useValue: { insert } },
      ],
    }).compile();
    repository = module.get(TypeormDailyRepository);
  });

  beforeEach(() => {
    insert.mockReset().mockResolvedValue(undefined);
  });
  afterAll(() => module?.close());

  describe('WHEN the Daily has no description', () => {
    it('SHOULD send the complete record to TypeORM', async () => {
      const daily = new DailyAggregateBuilder().withDescription(null).build();

      await repository.insert(daily);

      expect(insert).toHaveBeenCalledWith({
        id: daily.id,
        date: daily.date,
        rating: daily.rating,
        description: null,
        createdAt: daily.createdAt,
        updatedAt: daily.updatedAt,
      });
    });
  });

  describe('WHEN TypeORM reports a duplicate Daily date', () => {
    it('SHOULD return the Daily date conflict', async () => {
      const driverError = Object.assign(new Error('Duplicate date'), {
        code: '23505',
        constraint: 'uq_dailies_date',
      });
      insert.mockRejectedValueOnce(
        new QueryFailedError('INSERT', [], driverError),
      );

      const result = await repository.insert(
        new DailyAggregateBuilder().build(),
      );

      expect(result.error).toMatchObject({
        code: DailyRepositoryErrorCodeEnum.DATE_ALREADY_EXISTS,
        field: 'date',
      });
    });
  });

  describe('WHEN TypeORM reports a different constraint violation', () => {
    it('SHOULD propagate the original error', async () => {
      const driverError = Object.assign(new Error('Duplicate identity'), {
        code: '23505',
        constraint: 'dailies_pkey',
      });
      const error = new QueryFailedError('INSERT', [], driverError);
      insert.mockRejectedValueOnce(error);

      await expect(
        repository.insert(new DailyAggregateBuilder().build()),
      ).rejects.toBe(error);
    });
  });
});
