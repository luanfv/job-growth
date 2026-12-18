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
import { ErrorCodeEnum } from '../../../../../shared/error-code.enum.ts';
import { DailyModule } from '../../../daily.module.ts';
import { DailyEntity } from '../../repositories/daily.entity.ts';

const databaseUrl = process.env.DAILY_TEST_DATABASE_URL;
const describePostgres = databaseUrl ? describe : describe.skip;

describePostgres('DailyEditController PostgreSQL integration tests', () => {
  const schema = `daily_edit_${randomUUID().replaceAll('-', '')}`;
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

  async function patch(id: string, body: object) {
    const response = await fetch(`${baseUrl}/api/dailies/${id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    return {
      status: response.status,
      body: (await response.json()) as unknown,
    };
  }

  describe('WHEN two Dailies are edited concurrently to the same available date', () => {
    it('SHOULD update only one row AND leave all fields of the other row intact', async () => {
      const edits = await Promise.all([
        patch(firstId, { date: '10/01/2026', rating: 'BAD' }),
        patch(secondId, { date: '10/01/2026', rating: 'AWESOME' }),
      ]);
      const records = await repository.find({ order: { date: 'DESC' } });
      const firstWon = edits[0].status === 200;
      const winnerRating = firstWon ? 'BAD' : 'AWESOME';
      const winnerId = firstWon ? firstId : secondId;

      expect({
        responses: edits.map(({ status }) => status).sort(),
        winner: edits.find(({ status }) => status === 200)?.body,
        conflict: edits.find(({ status }) => status === 409)?.body,
        records,
        winnerUpdated: records[0]?.updatedAt.getTime() > createdAt.getTime(),
      }).toMatchObject({
        responses: [200, 409],
        winner: {
          id: winnerId,
          date: '10/01/2026',
          rating: winnerRating,
          description: 'Original',
          created_at: createdAt.toISOString(),
          updated_at: records[0]?.updatedAt.toISOString(),
        },
        conflict: {
          code: ErrorCodeEnum.DAILY_DATE_ALREADY_EXISTS,
          field: 'date',
        },
        records: [
          { id: winnerId, date: '2026-01-10', rating: winnerRating, createdAt },
          {
            id: firstWon ? secondId : firstId,
            date: firstWon ? '2026-01-06' : '2026-01-05',
            rating: 'GOOD',
            description: 'Original',
            createdAt,
            updatedAt: createdAt,
          },
        ],
        winnerUpdated: true,
      });
    });
  });

  describe('WHEN concurrent edits change different fields of the same Daily', () => {
    it('SHOULD persist both changes and preserve the original identity and creation time', async () => {
      const edits = await Promise.all([
        patch(firstId, { rating: ' awful ' }),
        patch(firstId, { description: ' Updated\nnotes ' }),
      ]);
      const daily = await repository.findOneByOrFail({ id: firstId });

      expect({
        responses: edits.map(({ status }) => status),
        daily,
      }).toMatchObject({
        responses: [200, 200],
        daily: {
          id: firstId,
          date: '2026-01-05',
          rating: 'AWFUL',
          description: 'Updated\nnotes',
          createdAt,
        },
      });
    });
  });

  describe('WHEN a request has invalid data or no effective changes', () => {
    it('SHOULD preserve all values and timestamps in PostgreSQL', async () => {
      const original = await repository.findOneByOrFail({ id: firstId });

      const invalid = await patch(firstId, {
        date: '10/01/2026',
        rating: 'GO OD',
      });
      const noChange = await patch(firstId, {
        date: '05/01/2026',
        rating: ' good ',
      });
      const current = await repository.findOneByOrFail({ id: firstId });

      expect({
        responses: [invalid.status, noChange.status],
        updatedAt: (noChange.body as { updated_at: string }).updated_at,
        current,
      }).toEqual({
        responses: [422, 200],
        updatedAt: createdAt.toISOString(),
        current: original,
      });
    });
  });
});
