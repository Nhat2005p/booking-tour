import { ClassSerializerInterceptor, INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { GlobalExceptionFilter } from '../../src/common/filters/global-exception.filter';
import { RedisService } from '../../src/common/redis/redis.service';

export function assertTestDatabase(dataSource: DataSource): void {
  const dbName = String(dataSource.options.database || '');
  if (!dbName.endsWith('_test') && dbName !== 'tour_booking_test') {
    throw new Error(
      `Refusing to truncate non-test database "${dbName}". Expected *_test or tour_booking_test.`,
    );
  }
}

export async function createE2eApp(): Promise<{
  app: INestApplication;
  dataSource: DataSource;
  redisService: RedisService;
}> {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideGuard(ThrottlerGuard)
    .useValue({ canActivate: () => true })
    .compile();

  const app = moduleFixture.createNestApplication();
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new GlobalExceptionFilter());
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));
  await app.init();

  const dataSource = app.get(DataSource);
  assertTestDatabase(dataSource);
  await dataSource.runMigrations();

  const redisService = app.get(RedisService);
  return { app, dataSource, redisService };
}

export async function truncateTestDatabase(dataSource: DataSource): Promise<void> {
  assertTestDatabase(dataSource);
  await dataSource.query('SET FOREIGN_KEY_CHECKS = 0');
  try {
    for (const entity of dataSource.entityMetadatas) {
      await dataSource.query(`TRUNCATE TABLE \`${entity.tableName}\``);
    }
  } finally {
    await dataSource.query('SET FOREIGN_KEY_CHECKS = 1');
  }
}

