import { randomUUID } from 'node:crypto';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, type Repository } from 'typeorm';
import { CreateDailies1797422400000 } from '../../../../../database/migrations/1797422400000-create-dailies.ts';
import { configureHttp } from '../../../../../infra/http/configure-http.ts';
import { DailyModule } from '../../../daily.module.ts';
import { DailyEntity } from '../../repositories/daily.entity.ts';

const databaseUrl = process.env.DAILY_TEST_DATABASE_URL;
const describePostgres = databaseUrl ? describe : describe.skip;

describePostgres('DailyDeleteController PostgreSQL integration tests', () => {
  const schema = `daily_delete_${randomUUID().replaceAll('-', '')}`;
  const createdAt = new Date('2026-01-08T01:00:00.000Z');
  const firstId = 'a8c7b61c-24c0-4c1d-91d9-9ea07dad623e';
  const secondId = '85c442a9-6aea-4b91-ae02-9f249c6bdd48';
  let database: DataSource;
  let schemaCreated = false;
  let repository: Repository<DailyEntity>;
  let module: TestingModule;
  let app: NestExpressApplication;
  let baseUrl: string;

  beforeAll(async () => {
    database = await new DataSource({
      type: 'postgres',
      url: databaseUrl,
      schema,
      extra: { options: `-c search_path=${schema}` },
      entities: [DailyEntity],
      migrations: [CreateDailies1797422400000],
    }).initialize();
    await database.query(`CREATE SCHEMA "${schema}"`);
    schemaCreated = true;
    await database.runMigrations();
    repository = database.getRepository(DailyEntity);
    module = await Test.createTestingModule({ imports: [DailyModule] })
      .overrideProvider(getRepositoryToken(DailyEntity))
      .useValue(repository)
      .compile();
    app = module.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    configureHttp(app);
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  beforeEach(async () => {
    await repository.clear();
    const common = {
      rating: 'GOOD',
      description: 'Original',
      createdAt,
      updatedAt: createdAt,
    };
    await repository.insert([
      { ...common, id: firstId, date: '2026-01-05' },
      { ...common, id: secondId, date: '2026-01-06' },
    ]);
  });

  afterAll(async () => {
    try {
      if (app) await app.close();
      else await module?.close();
    } finally {
      if (database?.isInitialized) {
        try {
          if (schemaCreated)
            await database.query(`DROP SCHEMA "${schema}" CASCADE`);
        } finally {
          await database.destroy();
        }
      }
    }
  });

  function remove(id: string) {
    return fetch(`${baseUrl}/api/dailies/${id}`, { method: 'DELETE' });
  }

  describe('WHEN an old Daily is deleted', () => {
    it('SHOULD remove only that row AND keep the weekly period', async () => {
      const response = await fetch(
        `${baseUrl}/api/dailies/${firstId}?id=${secondId}`,
        {
          method: 'DELETE',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id: secondId }),
        },
      );
      const week = await fetch(`${baseUrl}/api/dailies?date=05%2F01%2F2026`);
      const records = await repository.find();

      expect({
        status: response.status,
        body: await response.text(),
        records,
        weekStatus: week.status,
        week: await week.json(),
      }).toEqual({
        status: 204,
        body: '',
        records: [
          {
            id: secondId,
            date: '2026-01-06',
            rating: 'GOOD',
            description: 'Original',
            createdAt,
            updatedAt: createdAt,
          },
        ],
        weekStatus: 200,
        week: {
          start_date: '04/01/2026',
          end_date: '10/01/2026',
          dailies: [
            {
              id: secondId,
              date: '06/01/2026',
              rating: 'GOOD',
              description: 'Original',
              created_at: createdAt.toISOString(),
              updated_at: createdAt.toISOString(),
            },
          ],
        },
      });
    });
  });

  describe('WHEN the deletion request contains malformed JSON', () => {
    it('SHOULD return 400 AND preserve the Daily', async () => {
      const response = await fetch(`${baseUrl}/api/dailies/${firstId}`, {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: '{',
      });

      expect({
        status: response.status,
        exists: await repository.existsBy({ id: firstId }),
      }).toEqual({ status: 400, exists: true });
    });
  });

  describe('WHEN two requests delete the same Daily concurrently', () => {
    it('SHOULD return one 204 and one 404', async () => {
      const responses = await Promise.all([remove(firstId), remove(firstId)]);

      expect(
        responses
          .map(({ status }) => status)
          .sort((first, second) => first - second),
      ).toEqual([204, 404]);
    });
  });

  describe('WHEN the deleted date is still eligible for creation', () => {
    it('SHOULD allow creating a new Daily for that date', async () => {
      const date = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        dateStyle: 'short',
      }).format(new Date());
      const create = () =>
        fetch(`${baseUrl}/api/dailies`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ date, rating: 'GOOD' }),
        });

      const original = await create();
      const { id } = (await original.json()) as { id: string };
      const deletion = await remove(id);
      const replacement = await create();

      expect([original.status, deletion.status, replacement.status]).toEqual([
        201, 204, 201,
      ]);
    });
  });
});
