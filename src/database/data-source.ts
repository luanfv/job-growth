import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { databaseOptions } from './database-options.ts';

export default new DataSource(databaseOptions(new ConfigService()));
