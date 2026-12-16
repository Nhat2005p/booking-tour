import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from './common/decorators/auth.decorators';

@ApiTags('Root')
@Controller()
export class AppController {
  @Public()
  @Get()
  @ApiOperation({ summary: 'TourNow API service metadata endpoint' })
  @ApiOkResponse({
    description: 'Service status and Swagger documentation link',
    schema: {
      example: {
        status: 'ok',
        service: 'tournow-api',
        brand: 'TourNow',
        docs: '/api/docs',
        timestamp: '2026-12-16T10:00:00.000Z',
      },
    },
  })
  getInfo() {
    return {
      status: 'ok',
      service: 'tournow-api',
      brand: 'TourNow',
      docs: '/api/docs',
      timestamp: new Date().toISOString(),
    };
  }
}
