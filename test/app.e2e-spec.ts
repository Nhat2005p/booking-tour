import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { LoggingInterceptor } from '../src/common/interceptors/logging.interceptor';
import { RedisService } from '../src/common/redis/redis.service';
import { HealthController } from '../src/modules/health/health.controller';

describe('Health & Correlation ID (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: DataSource, useValue: { query: jest.fn().mockResolvedValue([{ 1: 1 }]) } },
        { provide: RedisService, useValue: { ping: jest.fn().mockResolvedValue('PONG') } },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalInterceptors(new LoggingInterceptor());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('/health (GET) should return 200 ok with X-Correlation-Id header', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect((res) => {
        expect(res.body.status).toBe('ok');
        expect(res.body.checks.database.status).toBe('up');
        expect(res.body.checks.redis.status).toBe('up');
        expect(res.headers['x-correlation-id']).toBeDefined();
      });
  });
});
