import { ServiceUnavailableException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { RedisService } from '../../common/redis/redis.service';
import { HealthController } from './health.controller';

describe('HealthController (N09)', () => {
  let controller: HealthController;
  let dataSource: { query: jest.Mock };
  let redisService: { ping: jest.Mock };

  beforeEach(async () => {
    dataSource = { query: jest.fn() };
    redisService = { ping: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: DataSource, useValue: dataSource },
        { provide: RedisService, useValue: redisService },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  it('should return 200 ok when both MySQL and Redis are UP', async () => {
    dataSource.query.mockResolvedValue([{ 1: 1 }]);
    redisService.ping.mockResolvedValue('PONG');

    const res = await controller.check();

    expect(res.status).toBe('ok');
    expect(res.service).toBe('tournow-api');
    expect(res.checks.database.status).toBe('up');
    expect(res.checks.redis.status).toBe('up');
  });

  it('should throw 503 ServiceUnavailableException when MySQL is DOWN', async () => {
    dataSource.query.mockRejectedValue(new Error('Connection refused'));
    redisService.ping.mockResolvedValue('PONG');

    await expect(controller.check()).rejects.toThrow(ServiceUnavailableException);
  });

  it('should throw 503 ServiceUnavailableException when Redis is DOWN', async () => {
    dataSource.query.mockResolvedValue([{ 1: 1 }]);
    redisService.ping.mockRejectedValue(new Error('Redis timeout'));

    await expect(controller.check()).rejects.toThrow(ServiceUnavailableException);
  });
});
