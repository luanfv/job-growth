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
import { ErrorCodeEnum } from '../../../shared/error-code.enum.ts';
import { Result } from '../../../shared/result.ts';
import { CreateDailyServiceInput } from './create-daily.service.input.ts';
import { CreateDailyService } from './create-daily.service.ts';
import { DailyRepository } from './daily.repository.ts';
import { DailyError } from '../domain/daily.error.ts';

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

  describe('WHEN the date is tomorrow in São Paulo', () => {
    it('SHOULD reject the Daily without calling the repository', async () => {
      const result = await service.execute(
        new CreateDailyServiceInput({
          date: '2026-12-17',
          rating: 'GOOD',
          description: null,
        }),
      );

      expect({
        code: result.error?.code,
        insertCalls: insert.mock.calls.length,
      }).toEqual({
        code: ErrorCodeEnum.DAILY_DATE_OUT_OF_RANGE,
        insertCalls: 0,
      });
    });
  });

  describe('WHEN the repository returns a conflict', () => {
    it('SHOULD propagate the repository error', async () => {
      const conflict = new DailyError(
        'Date already exists',
        ErrorCodeEnum.DAILY_DATE_ALREADY_EXISTS,
        'date',
      );
      insert.mockResolvedValueOnce(Result.failure(conflict));

      const result = await service.execute(
        new CreateDailyServiceInput({
          date: '2026-12-16',
          rating: 'GOOD',
          description: null,
        }),
      );

      expect(result.error).toBe(conflict);
    });
  });
});
