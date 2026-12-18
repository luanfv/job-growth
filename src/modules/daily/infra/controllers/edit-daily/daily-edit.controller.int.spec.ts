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
import { QueryFailedError } from 'typeorm';
import { configureHttp } from '../../../../../infra/http/configure-http.ts';
import { ErrorCodeEnum } from '../../../../../shared/error-code.enum.ts';
import { Result } from '../../../../../shared/result.ts';
import type { DailyRecord } from '../../../application/daily.repository.ts';
import { EditDailyServiceErrorCodeEnum } from '../../../application/edit-daily/edit-daily.service.error.ts';
import { EditDailyService } from '../../../application/edit-daily/edit-daily.service.ts';
import { DailyModule } from '../../../daily.module.ts';
import { DailyEntity } from '../../repositories/daily.entity.ts';

describe('DailyEditController integration tests', () => {
  const id = 'a8c7b61c-24c0-4c1d-91d9-9ea07dad623e';
  const createdAt = new Date('2026-01-08T01:00:00.000Z');
  const now = new Date('2026-02-15T15:00:00.000Z');
  const record: DailyRecord = {
    id,
    date: '2026-01-05',
    rating: 'GOOD',
    description: 'Revisei duas entregas.',
    createdAt,
    updatedAt: createdAt,
  };
  const publicRecord = {
    id,
    date: '05/01/2026',
    rating: record.rating,
    description: record.description,
    created_at: createdAt.toISOString(),
    updated_at: createdAt.toISOString(),
  };
  const queryBuilder = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    setLock: jest.fn().mockReturnThis(),
    getRawOne: jest.fn<() => Promise<DailyRecord | undefined>>(),
  };
  const update =
    jest.fn<(id: string, data: Partial<DailyRecord>) => Promise<void>>();
  const manager = {
    getRepository: () => ({ createQueryBuilder: () => queryBuilder, update }),
  };
  const transaction = jest.fn(
    (callback: (transactionManager: typeof manager) => unknown) =>
      callback(manager),
  );
  let module: TestingModule;
  let app: NestExpressApplication;
  let baseUrl: string;

  beforeAll(async () => {
    module = await Test.createTestingModule({ imports: [DailyModule] })
      .overrideProvider(getRepositoryToken(DailyEntity))
      .useValue({ manager: { transaction } })
      .compile();
    app = module.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    configureHttp(app);
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    queryBuilder.getRawOne.mockReset().mockResolvedValue(record);
    update.mockReset().mockResolvedValue(undefined);
    jest.useFakeTimers({
      now,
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

  afterAll(async () => {
    if (app) await app.close();
    else await module?.close();
  });

  async function patch(body?: string, dailyId = id) {
    const response = await fetch(`${baseUrl}/api/dailies/${dailyId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body,
    });
    return {
      status: response.status,
      body: (await response.json()) as unknown,
    };
  }

  describe('WHEN the request edits a valid Daily', () => {
    it.each([
      [{ date: '31/12/2025' }, { date: '31/12/2025' }],
      [{ date: '14/01/2026' }, { date: '14/01/2026' }],
      [{ rating: ' awesome ' }, { rating: 'AWESOME' }],
      [{ description: null }, { description: null }],
      [{ description: '' }, { description: null }],
      [{ description: '  \t\n' }, { description: null }],
      [
        { description: '  First line\nSecond line  ' },
        { description: 'First line\nSecond line' },
      ],
      [
        { description: ` ${'🚀'.repeat(5000)} ` },
        { description: '🚀'.repeat(5000) },
      ],
      [
        { date: '10/01/2026', rating: ' ok ' },
        { date: '10/01/2026', rating: 'OK' },
      ],
    ])('SHOULD apply %j and preserve omitted fields', async (body, changes) => {
      expect(await patch(JSON.stringify(body))).toEqual({
        status: 200,
        body: { ...publicRecord, ...changes, updated_at: now.toISOString() },
      });
    });

    it('SHOULD preserve the stored timestamp when all submitted values match', async () => {
      const response = await patch(
        JSON.stringify({
          date: publicRecord.date,
          rating: ' good ',
          description: ` ${publicRecord.description} `,
        }),
      );

      expect({ response, updates: update.mock.calls }).toEqual({
        response: { status: 200, body: publicRecord },
        updates: [],
      });
    });

    it('SHOULD keep the original creation day as the anchor after an edit', async () => {
      const first = await patch(JSON.stringify({ date: '10/01/2026' }));
      queryBuilder.getRawOne.mockResolvedValueOnce({
        ...record,
        date: '2026-01-10',
        updatedAt: now,
      });
      const second = await patch(JSON.stringify({ date: '15/01/2026' }));

      expect({
        first: first.status,
        second: second.status,
        writes: update.mock.calls.length,
      }).toEqual({ first: 200, second: 422, writes: 1 });
    });
  });

  describe('WHEN the request body is invalid', () => {
    const invalidObject = 'A requisição deve conter um objeto JSON válido.';
    const invalidDate = 'Informe uma data válida no formato DD/MM/YYYY.';

    it.each([
      [undefined, invalidObject, undefined],
      ['', invalidObject, undefined],
      ['{', invalidObject, undefined],
      ['null', invalidObject, undefined],
      ['[]', invalidObject, undefined],
      ['7', invalidObject, undefined],
      ['{}', 'Informe ao menos um campo para editar a Daily.', undefined],
      ['{"id":"123"}', 'O campo id não é permitido.', 'id'],
      [
        '{"created_at":null}',
        'O campo created_at não é permitido.',
        'created_at',
      ],
      [
        '{"updated_at":null}',
        'O campo updated_at não é permitido.',
        'updated_at',
      ],
      [
        '{"activities":[]}',
        'O campo activities não é permitido.',
        'activities',
      ],
      ['{"rating":null}', 'O campo rating possui um tipo inválido.', 'rating'],
      ['{"date":null}', 'O campo date possui um tipo inválido.', 'date'],
      [
        '{"description":true}',
        'O campo description possui um tipo inválido.',
        'description',
      ],
      ['{"date":"31/02/2026"}', invalidDate, 'date'],
      ['{"date":"2026-01-05"}', invalidDate, 'date'],
      ['{"date":"5/01/2026"}', invalidDate, 'date'],
      ['{"date":"01/01/0000"}', invalidDate, 'date'],
      ['{"date":""}', invalidDate, 'date'],
    ])(
      'SHOULD return 400 for %j before reading the Daily',
      async (body, message, field) => {
        const response = await patch(body);

        expect({ response, reads: transaction.mock.calls }).toEqual({
          response: {
            status: 400,
            body: {
              code: ErrorCodeEnum.INVALID_REQUEST,
              message,
              ...(field && { field }),
            },
          },
          reads: [],
        });
      },
    );
  });

  describe('WHEN the Daily does not exist', () => {
    it('SHOULD return the same 404 for malformed and absent identifiers', async () => {
      queryBuilder.getRawOne.mockResolvedValue(undefined);
      const malformed = await patch('{"rating":"OK"}', 'invalid-id');
      const absent = await patch(
        '{"rating":"OK"}',
        '00000000-0000-0000-0000-000000000000',
      );
      const notFound = {
        status: 404,
        body: {
          code: ErrorCodeEnum.DAILY_NOT_FOUND,
          message: 'Daily não encontrada.',
        },
      };

      expect({
        malformed,
        absent,
        reads: transaction.mock.calls.length,
      }).toEqual({
        malformed: notFound,
        absent: notFound,
        reads: 1,
      });
    });
  });

  describe('WHEN the request violates a Daily invariant', () => {
    it.each([
      ['date', '30/12/2025', ErrorCodeEnum.DAILY_DATE_OUT_OF_RANGE],
      ['date', '15/01/2026', ErrorCodeEnum.DAILY_DATE_OUT_OF_RANGE],
      ['rating', 'GO OD', ErrorCodeEnum.DAILY_RATING_INVALID],
      ['rating', '', ErrorCodeEnum.DAILY_RATING_INVALID],
      [
        'description',
        '🚀'.repeat(5001),
        ErrorCodeEnum.DAILY_DESCRIPTION_TOO_LONG,
      ],
    ])(
      'SHOULD return %s validation errors without writing',
      async (field, value, code) => {
        const response = await patch(JSON.stringify({ [field]: value }));

        expect({ response, writes: update.mock.calls }).toEqual({
          response: {
            status: 422,
            body: { code, message: expect.any(String), field },
          },
          writes: [],
        });
      },
    );

    it('SHOULD use today in São Paulo when the date is still in the creation window', async () => {
      jest.setSystemTime(new Date('2026-01-10T01:00:00.000Z'));
      const future = await patch('{"date":"10/01/2026"}');
      const today = await patch('{"date":"09/01/2026"}');

      expect([future, today]).toMatchObject([
        {
          status: 422,
          body: { code: ErrorCodeEnum.DAILY_DATE_OUT_OF_RANGE, field: 'date' },
        },
        { status: 200, body: { date: '09/01/2026' } },
      ]);
    });
  });

  describe('WHEN an edit fails during persistence', () => {
    it('SHOULD map the known date constraint to 409', async () => {
      const driverError = Object.assign(new Error('Duplicate date'), {
        code: '23505',
        constraint: 'uq_dailies_date',
      });
      update.mockRejectedValueOnce(
        new QueryFailedError('UPDATE', [], driverError),
      );

      expect(await patch('{"date":"10/01/2026","rating":"OK"}')).toEqual({
        status: 409,
        body: {
          code: ErrorCodeEnum.DAILY_DATE_ALREADY_EXISTS,
          message: 'Já existe uma Daily para esta data.',
          field: 'date',
        },
      });
    });

    it('SHOULD hide database details and unmapped application errors', async () => {
      const driverError = Object.assign(
        new Error('Private constraint details'),
        {
          code: '23505',
          constraint: 'dailies_pkey',
        },
      );
      update.mockRejectedValueOnce(
        new QueryFailedError('UPDATE', [], driverError),
      );
      const unexpected = await patch('{"rating":"OK"}');
      jest.spyOn(module.get(EditDailyService), 'execute').mockResolvedValueOnce(
        Result.failure({
          code: 'UNMAPPED_CODE' as EditDailyServiceErrorCodeEnum,
          message: 'Private application details',
          field: 'rating',
        }),
      );
      const unmapped = await patch('{"rating":"OK"}');
      const generic = {
        status: 500,
        body: {
          code: ErrorCodeEnum.UNEXPECTED_ERROR,
          message: 'Ocorreu um erro inesperado',
        },
      };

      expect([unexpected, unmapped]).toEqual([generic, generic]);
    });
  });

  describe('WHEN generating the Swagger contract', () => {
    it('SHOULD document the path, partial body, response, and errors', () => {
      const document = SwaggerModule.createDocument(
        app,
        new DocumentBuilder().build(),
      );
      const operation = document.paths['/api/dailies/{id}']?.patch;

      expect({
        statuses: Object.keys(operation?.responses ?? {}).sort(),
        operation,
        output: document.components?.schemas?.DailyEditControllerOutput,
      }).toMatchObject({
        statuses: ['200', '400', '404', '409', '422', '500'],
        operation: {
          parameters: [{ name: 'id', in: 'path', schema: { format: 'uuid' } }],
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  minProperties: 1,
                  additionalProperties: false,
                  example: { date: '10/01/2026', rating: ' good ' },
                  properties: {
                    date: {
                      description: expect.stringContaining('sete dias antes'),
                    },
                  },
                },
              },
            },
          },
          responses: {
            200: {
              content: {
                'application/json': {
                  schema: {
                    $ref: '#/components/schemas/DailyEditControllerOutput',
                  },
                },
              },
            },
          },
        },
        output: {
          properties: {
            date: { example: '10/01/2026' },
            created_at: { format: 'date-time' },
            updated_at: { format: 'date-time' },
          },
        },
      });
    });
  });
});
