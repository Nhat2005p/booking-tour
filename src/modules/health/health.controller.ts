import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { DataSource } from 'typeorm';
import { Public } from '../../common/decorators/auth.decorators';
import { RedisService } from '../../common/redis/redis.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly dataSource: DataSource,
    private readonly redisService: RedisService,
  ) {}

  @Public()
  @SkipThrottle()
  @Get()
  @ApiOperation({ summary: 'N09 — Kiểm tra trạng thái kết nối MySQL & Redis' })
  @ApiResponse({ status: 200, description: 'Hệ thống khỏe mạnh (DB & Redis UP)' })
  @ApiResponse({ status: 503, description: 'Mất kết nối DB hoặc Redis' })
  async check() {
    const checks: Record<string, { status: 'up' | 'down'; message?: string }> = {
      database: { status: 'up' },
      redis: { status: 'up' },
    };

    try {
      await this.dataSource.query('SELECT 1');
    } catch (err: unknown) {
      checks.database = {
        status: 'down',
        message: err instanceof Error ? err.message : 'Database unreachable',
      };
    }

    try {
      const pong = await this.redisService.ping();
      if (pong !== 'PONG') {
        checks.redis = { status: 'down', message: `Unexpected reply: ${pong}` };
      }
    } catch (err: unknown) {
      checks.redis = {
        status: 'down',
        message: err instanceof Error ? err.message : 'Redis unreachable',
      };
    }

    const isHealthy = checks.database.status === 'up' && checks.redis.status === 'up';
    const payload = {
      status: isHealthy ? 'ok' : 'error',
      service: 'tour-booking-system',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      checks,
    };

    if (!isHealthy) {
      throw new ServiceUnavailableException({
        errorCode: 'SERVICE_UNAVAILABLE',
        message: payload,
      });
    }

    return payload;
  }
}
