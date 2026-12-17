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
import { DailyRepository } from '../daily.repository.ts';
import { ListDailiesServiceErrorCodeEnum } from './list-dailies.service.error.ts';
import { ListDailiesServiceInput } from './list-dailies.service.input.ts';
import {
  ListDailiesServiceItemOutput,
  ListDailiesServiceOutput,
} from './list-dailies.service.output.ts';
import { ListDailiesService } from './list-dailies.service.ts';

describe('ListDailiesService integration tests', () => {
  const findByDateRange = jest.fn<DailyRepository['findByDateRange']>();
  let module: TestingModule;
  let service: ListDailiesService;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      providers: [
        ListDailiesService,
        { provide: DailyRepository, useValue: { findByDateRange } },
      ],
    }).compile();
    service = module.get(ListDailiesService);
  });

  beforeEach(() => {
    findByDateRange.mockReset().mockResolvedValue(Result.success([]));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  afterAll(() => module?.close());

  describe('WHEN the repository returns a daily for the requested week', () => {
    it('SHOULD map the record to a list item output', async () => {
      jest.useFakeTimers({ now: new Date('2026-12-17T15:00:00Z') });
      const daily = {
        id: 'a8c7b61c-24c0-4c1d-91d9-9ea07dad623e',
        date: '2026-12-12',
        rating: 'GOOD',
        description: null,
        createdAt: new Date('2026-12-12T12:00:00Z'),
        updatedAt: new Date('2026-12-12T12:00:00Z'),
      };
      findByDateRange.mockResolvedValue(Result.success([daily]));

      const result = await service.execute(
        new ListDailiesServiceInput('2026-12-12'),
      );

      expect(result).toStrictEqual(
        Result.success(
          new ListDailiesServiceOutput('2026-12-06', '2026-12-12', [
            new ListDailiesServiceItemOutput(daily),
          ]),
        ),
      );
    });
  });

  describe('WHEN the reference is omitted or belongs to the current week', () => {
    it.each([
      [
        'Wednesday in São Paulo',
        '2026-12-17T01:00:00Z',
        undefined,
        '2026-12-13',
        '2026-12-16',
      ],
      [
        'the next Saturday',
        '2026-12-17T01:00:00Z',
        '2026-12-19',
        '2026-12-13',
        '2026-12-16',
      ],
      [
        'Saturday in São Paulo and Sunday in UTC',
        '2026-12-20T01:00:00Z',
        undefined,
        '2026-12-13',
        '2026-12-19',
      ],
      [
        'Sunday in São Paulo',
        '2026-12-20T03:00:00Z',
        undefined,
        '2026-12-20',
        '2026-12-20',
      ],
    ] as const)(
      'SHOULD cap the period at today for %s',
      async (_scenario, now, date, startDate, endDate) => {
        jest.useFakeTimers({ now: new Date(now) });

        const result = await service.execute(new ListDailiesServiceInput(date));

        expect({
          result,
          queries: findByDateRange.mock.calls,
        }).toEqual({
          result: Result.success(
            new ListDailiesServiceOutput(startDate, endDate, []),
          ),
          queries: [[{ startDate, endDate }]],
        });
      },
    );
  });

  describe('WHEN the reference belongs to a past week', () => {
    it.each([
      ['2026-12-06', '2026-12-06', '2026-12-12'],
      ['2026-12-12', '2026-12-06', '2026-12-12'],
      ['2026-12-01', '2026-11-29', '2026-12-05'],
      ['2026-12-30', '2026-12-27', '2027-01-02'],
      ['0001-01-01', '0000-12-31', '0001-01-06'],
    ])(
      'SHOULD return the full calendar week for %s',
      async (date, startDate, endDate) => {
        jest.useFakeTimers({ now: new Date('2027-01-10T12:00:00Z') });

        const result = await service.execute(new ListDailiesServiceInput(date));

        expect(result).toEqual(
          Result.success(new ListDailiesServiceOutput(startDate, endDate, [])),
        );
      },
    );
  });

  describe('WHEN the reference belongs to a future week', () => {
    it('SHOULD return the typed failure without reading the repository', async () => {
      jest.useFakeTimers({ now: new Date('2026-12-20T01:00:00Z') });

      const result = await service.execute(
        new ListDailiesServiceInput('2026-12-20'),
      );

      expect({
        error: result.error,
        queries: findByDateRange.mock.calls,
      }).toEqual({
        error: {
          code: ListDailiesServiceErrorCodeEnum.FUTURE_WEEK,
          message:
            'A semana consultada deve ser a atual ou uma semana anterior.',
          field: 'date',
        },
        queries: [],
      });
    });
  });
});
