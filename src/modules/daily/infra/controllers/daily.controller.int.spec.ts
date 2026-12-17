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
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test, type TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Between, QueryFailedError } from 'typeorm';
import { configureHttp } from '../../../../infra/http/configure-http.ts';
import { ErrorCodeEnum } from '../../../../shared/error-code.enum.ts';
import { Result } from '../../../../shared/result.ts';
import { CreateDailyService } from '../../application/create-daily/create-daily.service.ts';
import { CreateDailyServiceErrorCodeEnum } from '../../application/create-daily/create-daily.service.error.ts';
import type { DailyRecord } from '../../application/daily.repository.ts';
import { ListDailiesServiceErrorCodeEnum } from '../../application/list-dailies/list-dailies.service.error.ts';
import { ListDailiesService } from '../../application/list-dailies/list-dailies.service.ts';
import { DailyModule } from '../../daily.module.ts';
import { DailyEntity } from '../repositories/daily.entity.ts';

describe('DailyController integration tests', () => {
  const insert = jest.fn(async (_data: unknown) => undefined);
  const queryBuilder = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getRawMany: jest.fn<() => Promise<DailyRecord[]>>(),
  };
  const createQueryBuilder = jest.fn(() => queryBuilder);
  const route = '/api/dailies';
  let module: TestingModule;
  let app: NestExpressApplication;
  let baseUrl: string;

  beforeAll(async () => {
    module = await Test.createTestingModule({ imports: [DailyModule] })
      .overrideProvider(getRepositoryToken(DailyEntity))
      .useValue({ insert, createQueryBuilder })
      .compile();
    app = module.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    configureHttp(app);
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    if (app) await app.close();
    else await module?.close();
  });

  describe('create', () => {
    let validBody: { date: string; rating: string; description: string };

    beforeEach(() => {
      insert.mockReset().mockResolvedValue(undefined);
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const date = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'America/Sao_Paulo',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(yesterday);
      validBody = {
        date,
        rating: ' good ',
        description: ' Reviewed the plan ',
      };
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    async function post(body: string) {
      const response = await fetch(baseUrl + route, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
      });
      return { status: response.status, body: await response.json() };
    }

    describe('WHEN the request is valid', () => {
      it('SHOULD return the created Daily in the public format', async () => {
        const response = await post(JSON.stringify(validBody));

        expect(response).toEqual({
          status: 201,
          body: {
            id: expect.stringMatching(/^[a-f0-9-]{36}$/),
            date: validBody.date,
            rating: 'GOOD',
            description: 'Reviewed the plan',
            created_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
            updated_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
          },
        });
      });
    });

    describe('WHEN the request does not match the input contract', () => {
      it.each([
        ['malformed JSON', (): string => '{', undefined],
        ['a non-object body', (): string => '[]', undefined],
        [
          'an extra field',
          () => JSON.stringify({ ...validBody, extra: true }),
          'extra',
        ],
        [
          'a missing rating',
          () => JSON.stringify({ date: validBody.date }),
          'rating',
        ],
        [
          'an invalid description type',
          () => JSON.stringify({ ...validBody, description: 7 }),
          'description',
        ],
        [
          'an impossible date',
          () => JSON.stringify({ ...validBody, date: '31/02/2026' }),
          'date',
        ],
      ] as const)(
        'SHOULD reject %s with a 400 response',
        async (_scenario, body, field) => {
          const response = await post(body());

          expect({
            ...response,
            insertCalls: insert.mock.calls.length,
          }).toEqual({
            status: 400,
            body: {
              code: ErrorCodeEnum.INVALID_REQUEST,
              message: expect.any(String),
              ...(field && { field }),
            },
            insertCalls: 0,
          });
        },
      );
    });

    describe('WHEN the request violates a Daily invariant', () => {
      it.each([
        ['date', '01/01/2000', ErrorCodeEnum.DAILY_DATE_OUT_OF_RANGE],
        ['rating', 'GREAT', ErrorCodeEnum.DAILY_RATING_INVALID],
        [
          'description',
          'a'.repeat(5001),
          ErrorCodeEnum.DAILY_DESCRIPTION_TOO_LONG,
        ],
      ] as const)(
        'SHOULD return a 422 response with the public code for %s',
        async (field, value, code) => {
          const response = await post(
            JSON.stringify({ ...validBody, [field]: value }),
          );

          expect(response).toEqual({
            status: 422,
            body: { code, message: expect.any(String), field },
          });
        },
      );
    });

    describe('WHEN the database reports a duplicate Daily date', () => {
      it('SHOULD return a 409 conflict', async () => {
        const driverError = Object.assign(new Error('Duplicate date'), {
          code: '23505',
          constraint: 'uq_dailies_date',
        });
        insert.mockRejectedValueOnce(
          new QueryFailedError('INSERT', [], driverError),
        );

        expect(await post(JSON.stringify(validBody))).toEqual({
          status: 409,
          body: {
            code: ErrorCodeEnum.DAILY_DATE_ALREADY_EXISTS,
            message: expect.any(String),
            field: 'date',
          },
        });
      });
    });

    describe('WHEN the database reports an unexpected error', () => {
      it('SHOULD return a generic 500 response', async () => {
        insert.mockRejectedValueOnce(
          new Error('Unexpected database exception'),
        );

        expect(await post(JSON.stringify(validBody))).toEqual({
          status: 500,
          body: {
            code: ErrorCodeEnum.UNEXPECTED_ERROR,
            message: 'Ocorreu um erro inesperado',
          },
        });
      });
    });

    describe('WHEN the service returns an unmapped error code', () => {
      it('SHOULD return the default code and message', async () => {
        jest
          .spyOn(module.get(CreateDailyService), 'execute')
          .mockResolvedValueOnce(
            Result.failure({
              code: 'UNMAPPED_CODE' as CreateDailyServiceErrorCodeEnum,
              message: 'Internal error details',
              field: 'date',
            }),
          );

        expect(await post(JSON.stringify(validBody))).toEqual({
          status: 500,
          body: {
            code: ErrorCodeEnum.UNEXPECTED_ERROR,
            message: 'Ocorreu um erro inesperado',
          },
        });
      });
    });

    describe('WHEN generating the Swagger contract', () => {
      it('SHOULD document the response dates and status codes', () => {
        const document = SwaggerModule.createDocument(
          app,
          new DocumentBuilder().build(),
        );

        expect({
          statuses: Object.keys(
            document.paths[route]?.post?.responses ?? {},
          ).sort(),
          schema: document.components?.schemas?.DailyCreateControllerOutput,
        }).toMatchObject({
          statuses: ['201', '400', '409', '422', '500'],
          schema: {
            properties: {
              date: {
                type: 'string',
                pattern: '^\\d{2}/\\d{2}/\\d{4}$',
                example: '16/12/2026',
              },
              created_at: { format: 'date-time' },
              updated_at: { format: 'date-time' },
            },
          },
        });
      });
    });
  });

  describe('list', () => {
    const invalidDate = 'Informe uma data válida no formato DD/MM/YYYY.';
    const unexpectedError = {
      status: 500,
      body: {
        code: ErrorCodeEnum.UNEXPECTED_ERROR,
        message: 'Ocorreu um erro inesperado',
      },
    };

    beforeEach(() => {
      jest.clearAllMocks();
      queryBuilder.getRawMany.mockReset().mockResolvedValue([]);
      jest.useFakeTimers({
        now: new Date('2026-12-17T01:00:00Z'),
        doNotFake: [
          'hrtime',
          'nextTick',
          'performance',
          'queueMicrotask',
          'setImmediate',
          'clearImmediate',
          'setInterval',
          'clearInterval',
          'setTimeout',
          'clearTimeout',
        ],
      });
    });

    afterEach(() => {
      jest.useRealTimers();
      jest.restoreAllMocks();
    });

    async function get(query = '') {
      const response = await fetch(baseUrl + route + query);
      return { status: response.status, body: await response.json() };
    }

    describe('WHEN the request selects a valid week', () => {
      it('SHOULD request an inclusive ordered range and return the persisted fields', async () => {
        queryBuilder.getRawMany.mockResolvedValueOnce([
          {
            id: 'a8c7b61c-24c0-4c1d-91d9-9ea07dad623e',
            date: '2026-12-12',
            rating: 'GOOD',
            description: 'Reviewed the plan.',
            createdAt: new Date('2026-12-13T04:00:00Z'),
            updatedAt: new Date('2026-12-15T12:00:00Z'),
          },
          {
            id: '85c442a9-6aea-4b91-ae02-9f249c6bdd48',
            date: '2026-12-06',
            rating: 'OK',
            description: null,
            createdAt: new Date('2026-12-12T21:00:00Z'),
            updatedAt: new Date('2026-12-12T21:00:00Z'),
          },
        ]);

        const response = await get('?date=09%2F12%2F2026');

        expect({
          response,
          ranges: queryBuilder.where.mock.calls,
          orders: queryBuilder.orderBy.mock.calls,
        }).toEqual({
          response: {
            status: 200,
            body: {
              start_date: '06/12/2026',
              end_date: '12/12/2026',
              dailies: [
                {
                  id: 'a8c7b61c-24c0-4c1d-91d9-9ea07dad623e',
                  date: '12/12/2026',
                  rating: 'GOOD',
                  description: 'Reviewed the plan.',
                  created_at: '2026-12-13T04:00:00.000Z',
                  updated_at: '2026-12-15T12:00:00.000Z',
                },
                {
                  id: '85c442a9-6aea-4b91-ae02-9f249c6bdd48',
                  date: '06/12/2026',
                  rating: 'OK',
                  description: null,
                  created_at: '2026-12-12T21:00:00.000Z',
                  updated_at: '2026-12-12T21:00:00.000Z',
                },
              ],
            },
          },
          ranges: [[{ date: Between('2026-12-06', '2026-12-12') }]],
          orders: [['daily.date', 'DESC']],
        });
      });

      it.each(['', '?date=19%2F12%2F2026'])(
        'SHOULD return the current range and an empty list for %j',
        async (query) => {
          expect(await get(query)).toEqual({
            status: 200,
            body: {
              start_date: '13/12/2026',
              end_date: '16/12/2026',
              dailies: [],
            },
          });
        },
      );
    });

    describe('WHEN the query is invalid', () => {
      it.each([
        ['?date=', 'date', invalidDate],
        ['?date=2026-12-09', 'date', invalidDate],
        ['?date=9%2F12%2F2026', 'date', invalidDate],
        ['?date=09%2F12%2F2026%0A', 'date', invalidDate],
        ['?date=30%2F02%2F2026', 'date', invalidDate],
        [
          '?date=09%2F12%2F2026&date=09%2F12%2F2026',
          'date',
          'O parâmetro date deve ser informado uma única vez.',
        ],
        [
          '?date=09%2F12%2F2026&page=1',
          'page',
          'O parâmetro page não é permitido.',
        ],
        ['?=1', '', 'O parâmetro  não é permitido.'],
      ])(
        'SHOULD return 400 for %s without querying the repository',
        async (query, field, message) => {
          const response = await get(query);

          expect({ response, queries: createQueryBuilder.mock.calls }).toEqual({
            response: {
              status: 400,
              body: { code: ErrorCodeEnum.INVALID_REQUEST, message, field },
            },
            queries: [],
          });
        },
      );
    });

    describe('WHEN the request selects next Sunday', () => {
      it('SHOULD return 422 without querying the repository', async () => {
        const response = await get('?date=20%2F12%2F2026');

        expect({ response, queries: createQueryBuilder.mock.calls }).toEqual({
          response: {
            status: 422,
            body: {
              code: ErrorCodeEnum.VALIDATION_ERROR,
              message:
                'A semana consultada deve ser a atual ou uma semana anterior.',
              field: 'date',
            },
          },
          queries: [],
        });
      });
    });

    describe('WHEN the query fails unexpectedly', () => {
      it('SHOULD return a generic 500 when the repository throws', async () => {
        queryBuilder.getRawMany.mockRejectedValueOnce(
          new Error('Internal database error'),
        );

        expect(await get()).toEqual(unexpectedError);
      });

      it('SHOULD return a generic 500 for an unmapped service code', async () => {
        jest
          .spyOn(module.get(ListDailiesService), 'execute')
          .mockResolvedValueOnce(
            Result.failure({
              code: 'UNMAPPED_CODE' as ListDailiesServiceErrorCodeEnum,
              message: 'Internal error details',
              field: 'date',
            }),
          );

        expect(await get()).toEqual(unexpectedError);
      });
    });

    describe('WHEN generating the Swagger contract', () => {
      it('SHOULD document the query, item format, and public responses', () => {
        const document = SwaggerModule.createDocument(
          app,
          new DocumentBuilder().build(),
        );

        expect({
          operation: document.paths[route]?.get,
          schemas: document.components?.schemas,
        }).toMatchObject({
          operation: {
            operationId: 'DailyListController_list',
            parameters: [
              {
                name: 'date',
                in: 'query',
                required: false,
                schema: {
                  type: 'string',
                  pattern: '^\\d{2}/\\d{2}/\\d{4}$',
                },
              },
            ],
            responses: {
              200: {
                content: {
                  'application/json': {
                    schema: {
                      $ref: '#/components/schemas/DailyListControllerOutput',
                    },
                  },
                },
              },
              400: {
                content: {
                  'application/json': {
                    schema: {
                      properties: {
                        code: { enum: [ErrorCodeEnum.INVALID_REQUEST] },
                      },
                    },
                  },
                },
              },
              422: {
                content: {
                  'application/json': {
                    schema: {
                      properties: {
                        code: { enum: [ErrorCodeEnum.VALIDATION_ERROR] },
                      },
                    },
                  },
                },
              },
              500: {
                content: {
                  'application/json': {
                    schema: {
                      properties: {
                        code: { enum: [ErrorCodeEnum.UNEXPECTED_ERROR] },
                      },
                    },
                  },
                },
              },
            },
          },
          schemas: {
            DailyListControllerOutput: {
              properties: {
                start_date: {
                  type: 'string',
                  pattern: '^\\d{2}/\\d{2}/\\d{4}$',
                  example: '13/12/2026',
                },
                end_date: {
                  type: 'string',
                  pattern: '^\\d{2}/\\d{2}/\\d{4}$',
                  example: '16/12/2026',
                },
                dailies: {
                  type: 'array',
                  items: {
                    $ref: '#/components/schemas/DailyListItemControllerOutput',
                  },
                },
              },
            },
            DailyListItemControllerOutput: {
              properties: {
                id: { format: 'uuid' },
                date: {
                  type: 'string',
                  pattern: '^\\d{2}/\\d{2}/\\d{4}$',
                  example: '16/12/2026',
                },
                rating: { enum: ['AWFUL', 'BAD', 'OK', 'GOOD', 'AWESOME'] },
                description: { nullable: true },
                created_at: { format: 'date-time' },
                updated_at: { format: 'date-time' },
              },
            },
          },
        });
      });
    });
  });
});
