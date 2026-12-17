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
import { configureHttp } from '../../../../infra/http/configure-http.ts';
import { ErrorCodeEnum } from '../../../../shared/error-code.enum.ts';
import { Result } from '../../../../shared/result.ts';
import { CreateDailyService } from '../../application/create-daily.service.ts';
import { CreateDailyServiceErrorCodeEnum } from '../../application/create-daily.service.error.ts';
import { DailyModule } from '../../daily.module.ts';
import { DailyEntity } from '../repositories/daily.entity.ts';

describe('DailyController integration tests', () => {
  const insert = jest.fn(async (_data: unknown) => undefined);
  const route = '/api/dailies';
  let module: TestingModule;
  let app: NestExpressApplication;
  let baseUrl: string;
  let validBody: { date: string; rating: string; description: string };

  beforeAll(async () => {
    module = await Test.createTestingModule({ imports: [DailyModule] })
      .overrideProvider(getRepositoryToken(DailyEntity))
      .useValue({ insert })
      .compile();
    app = module.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    configureHttp(app);
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  beforeEach(() => {
    insert.mockReset().mockResolvedValue(undefined);
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const date = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(yesterday);
    validBody = { date, rating: ' good ', description: ' Reviewed the plan ' };
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    if (app) await app.close();
    else await module?.close();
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
          date: validBody.date.split('/').reverse().join('-'),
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

        expect({ ...response, insertCalls: insert.mock.calls.length }).toEqual({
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
      insert.mockRejectedValueOnce(new Error('Unexpected database exception'));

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
    it('SHOULD document the status codes returned by the endpoint', () => {
      const document = SwaggerModule.createDocument(
        app,
        new DocumentBuilder().build(),
      );

      expect(
        Object.keys(document.paths[route]?.post?.responses ?? {}).sort(),
      ).toEqual(['201', '400', '409', '422', '500']);
    });
  });
});
