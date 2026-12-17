import type { DataSourceOptions } from 'typeorm';
import { DailyEntity } from '../modules/daily/infra/repositories/daily.entity.ts';
import { CreateDailies1797422400000 } from './migrations/1797422400000-create-dailies.ts';

export function databaseOptions(config: {
  get<T>(key: string): T | undefined;
}): Extract<DataSourceOptions, { type: 'postgres' }> {
  return {
    type: 'postgres',
    host: config.get<string>('DB_HOST') ?? '127.0.0.1',
    port: Number(config.get<string>('DB_PORT') ?? 5432),
    username: config.get<string>('DB_USERNAME'),
    password: config.get<string>('DB_PASSWORD'),
    database: config.get<string>('DB_DATABASE'),
    synchronize: false,
    entities: [DailyEntity],
    migrations: [CreateDailies1797422400000],
  };
}
