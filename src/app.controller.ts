import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from './common/decorators/auth.decorators';

@ApiTags('Root')
@Controller()
export class AppController {
  @Public()
  @Get()
  @ApiOperation({ summary: 'Service metadata endpoint' })
  getInfo() {
    return {
      status: 'ok',
      service: 'tour-booking-system',
      docs: '/api/docs',
      timestamp: new Date().toISOString(),
    };
  }
}
