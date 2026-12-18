import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { configureHttp } from '../../../../../infra/http/configure-http.ts';
import { DailyModule } from '../../../daily.module.ts';
import { DailyEntity } from '../../repositories/daily.entity.ts';

describe('DailyDeleteController integration tests', () => {
  const id = 'a8c7b61c-24c0-4c1d-91d9-9ea07dad623e';
  const deleteRow = jest.fn<(id: string) => Promise<{ affected?: number }>>();
  let app: NestExpressApplication;
  let baseUrl: string;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [DailyModule] })
      .overrideProvider(getRepositoryToken(DailyEntity))
      .useValue({ delete: deleteRow })
      .compile();
    app = module.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    configureHttp(app);
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  beforeEach(() => {
    deleteRow.mockReset().mockResolvedValue({ affected: 1 });
  });

  afterAll(() => app?.close());

  function remove(path: string, body?: string) {
    return fetch(`${baseUrl}/api/dailies/${path}`, {
      method: 'DELETE',
      headers: { 'content-type': 'application/json' },
      body,
    });
  }

  describe('WHEN a valid UUID identifies an existing Daily', () => {
    it.each([undefined, 'null', '[]', '"text"', '42', 'true'])(
      'SHOULD ignore query parameters and the body %s',
      async (body) => {
        const response = await remove(`${id}?id=ignored`, body);

        expect({
          status: response.status,
          body: await response.text(),
          calls: deleteRow.mock.calls,
        }).toEqual({ status: 204, body: '', calls: [[id]] });
      },
    );
  });

  describe('WHEN the JSON is malformed', () => {
    it.each([id, 'invalid'])(
      'SHOULD return 400 without deleting any row for path %s',
      async (path) => {
        const response = await remove(path, '{');

        expect({
          status: response.status,
          body: await response.json(),
          calls: deleteRow.mock.calls,
        }).toEqual({
          status: 400,
          body: {
            code: 'INVALID_REQUEST',
            message: 'A requisição deve conter um objeto JSON válido.',
          },
          calls: [],
        });
      },
    );
  });

  describe('WHEN the UUID is malformed or matches no row', () => {
    it('SHOULD return the same 404 for both AND skip persistence for malformed UUIDs', async () => {
      deleteRow.mockResolvedValue({ affected: 0 });
      const invalid = await remove('invalid');
      const missing = await remove(id);

      expect({
        statuses: [invalid.status, missing.status],
        bodies: [await invalid.json(), await missing.json()],
        calls: deleteRow.mock.calls,
      }).toEqual({
        statuses: [404, 404],
        bodies: Array.from({ length: 2 }, () => ({
          code: 'DAILY_NOT_FOUND',
          message: 'Daily não encontrada.',
        })),
        calls: [[id]],
      });
    });
  });

  describe('WHEN the same Daily is deleted again', () => {
    it('SHOULD return 404 after a successful deletion', async () => {
      deleteRow
        .mockResolvedValueOnce({ affected: 1 })
        .mockResolvedValueOnce({ affected: 0 });
      const first = await remove(id);
      const second = await remove(id);

      expect([first.status, second.status, await second.json()]).toEqual([
        204,
        404,
        { code: 'DAILY_NOT_FOUND', message: 'Daily não encontrada.' },
      ]);
    });
  });

  describe('WHEN persistence cannot confirm the outcome', () => {
    it.each<[string, () => void]>([
      [
        'the delete throws',
        () =>
          deleteRow.mockRejectedValueOnce(
            new Error('Private persistence detail'),
          ),
      ],
      [
        'the affected row count is missing',
        () => deleteRow.mockResolvedValueOnce({}),
      ],
    ])('SHOULD return a generic 500 when %s', async (_scenario, mockDelete) => {
      mockDelete();
      const response = await remove(id);

      expect({ status: response.status, body: await response.json() }).toEqual({
        status: 500,
        body: {
          code: 'UNEXPECTED_ERROR',
          message: 'Ocorreu um erro inesperado',
        },
      });
    });
  });

  describe('WHEN Swagger describes the route', () => {
    it('SHOULD document the UUID and all responses with an empty 204', () => {
      const document = SwaggerModule.createDocument(
        app,
        new DocumentBuilder().build(),
      );
      const operation = document.paths['/api/dailies/{id}'].delete;

      expect({
        parameters: operation?.parameters,
        statuses: Object.keys(operation?.responses ?? {}),
        success: operation?.responses['204'],
      }).toEqual({
        parameters: [
          expect.objectContaining({
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid', example: id },
          }),
        ],
        statuses: ['204', '400', '404', '500'],
        success: { description: 'Daily excluída.' },
      });
    });
  });
});
