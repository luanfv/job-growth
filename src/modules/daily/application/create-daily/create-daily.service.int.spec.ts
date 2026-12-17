import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { Test, type TestingModule } from '@nestjs/testing';
import { Result } from '../../../../shared/result.ts';
import { CreateDailyServiceErrorCodeEnum } from './create-daily.service.error.ts';
import { CreateDailyServiceInput } from './create-daily.service.input.ts';
import { CreateDailyService } from './create-daily.service.ts';
import {
  DailyRepository,
  DailyRepositoryErrorCodeEnum,
  type DailyRepositoryError,
} from '../daily.repository.ts';

describe('CreateDailyService integration tests', () => {
  const now = new Date('2026-12-17T01:00:00.000Z');
  const insert = jest.fn<DailyRepository['insert']>();
  let module: TestingModule;
  let service: CreateDailyService;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      providers: [
        CreateDailyService,
        { provide: DailyRepository, useValue: { insert } },
      ],
    }).compile();
    service = module.get(CreateDailyService);
  });

  beforeEach(() => {
    insert.mockReset().mockResolvedValue(Result.success(undefined));
    jest.useFakeTimers({ now: now });
  });

  afterEach(() => {
    jest.useRealTimers();
  });
  afterAll(() => module?.close());

  describe('WHEN the date is today in São Paulo AND UTC is already on the next day', () => {
    it('SHOULD send the normalized Daily to the repository', async () => {
      await service.execute(
        new CreateDailyServiceInput({
          date: '2026-12-16',
          rating: ' good ',
          description: '  Reviewed the plan  ',
        }),
      );

      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({
          date: '2026-12-16',
          rating: 'GOOD',
          description: 'Reviewed the plan',
          createdAt: now,
        }),
      );
    });
  });

  describe('WHEN the input violates a Daily invariant', () => {
    it.each([
      ['date', '2026-12-17', CreateDailyServiceErrorCodeEnum.DATE_OUT_OF_RANGE],
      ['date', '2026-02-30', CreateDailyServiceErrorCodeEnum.DATE_INVALID],
      ['rating', 'GREAT', CreateDailyServiceErrorCodeEnum.RATING_INVALID],
      [
        'description',
        'a'.repeat(5001),
        CreateDailyServiceErrorCodeEnum.DESCRIPTION_TOO_LONG,
      ],
    ] as const)(
      'SHOULD return the service code for %s without inserting',
      async (field, value, code) => {
        const result = await service.execute(
          new CreateDailyServiceInput({
            date: '2026-12-16',
            rating: 'GOOD',
            description: null,
            [field]: value,
          }),
        );

        expect({
          error: result.error,
          insertCalls: insert.mock.calls.length,
        }).toEqual({
          error: { code, field, message: expect.any(String) },
          insertCalls: 0,
        });
      },
    );
  });

  describe('WHEN the repository returns a conflict', () => {
    it('SHOULD translate the conflict to a service code', async () => {
      const conflict: DailyRepositoryError = {
        code: DailyRepositoryErrorCodeEnum.DATE_ALREADY_EXISTS,
        message: 'Date already exists',
        field: 'date',
      };
      insert.mockResolvedValueOnce(Result.failure(conflict));

      const result = await service.execute(
        new CreateDailyServiceInput({
          date: '2026-12-16',
          rating: 'GOOD',
          description: null,
        }),
      );

      expect(result.error).toEqual({
        ...conflict,
        code: CreateDailyServiceErrorCodeEnum.DATE_ALREADY_EXISTS,
      });
    });
  });

  describe('WHEN the repository returns an unmapped code', () => {
    it('SHOULD return the default service error', async () => {
      insert.mockResolvedValueOnce(
        Result.failure({
          code: 'UNMAPPED_CODE' as DailyRepositoryErrorCodeEnum,
          message: 'Internal error details',
          field: 'date',
        }),
      );

      const result = await service.execute(
        new CreateDailyServiceInput({
          date: '2026-12-16',
          rating: 'GOOD',
          description: null,
        }),
      );

      expect(result.error).toEqual({
        code: CreateDailyServiceErrorCodeEnum.UNEXPECTED_ERROR,
        message: 'Ocorreu um erro inesperado',
      });
    });
  });
});
