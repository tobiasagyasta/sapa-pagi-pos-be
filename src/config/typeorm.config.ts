import 'dotenv/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { DataSourceOptions } from 'typeorm';

const parseBoolean = (
  value: string | undefined,
  fallback: boolean,
): boolean => {
  if (value === undefined) {
    return fallback;
  }

  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
};

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  host: process.env.DATABASE_HOST ?? process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DATABASE_PORT ?? process.env.DB_PORT ?? 5432),
  username: process.env.DATABASE_USER ?? process.env.DB_USERNAME ?? 'postgres',
  password:
    process.env.DATABASE_PASSWORD ?? process.env.DB_PASSWORD ?? 'password',
  database: process.env.DATABASE_NAME ?? process.env.DB_DATABASE ?? 'sapa-pagi',
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/../database/migrations/*{.ts,.js}'],
  synchronize: parseBoolean(process.env.DB_SYNCHRONIZE, false),
};

export const typeOrmModuleOptions: TypeOrmModuleOptions = {
  ...dataSourceOptions,
  autoLoadEntities: true,
};
