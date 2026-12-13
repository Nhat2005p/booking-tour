import { ApiProperty } from '@nestjs/swagger';

export class ErrorResponseDto {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({ example: 'BAD_REQUEST' })
  errorCode: string;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: 'Validation failed or invalid request parameters',
  })
  message: string | string[];

  @ApiProperty({ example: '2026-12-13T10:00:00.000Z' })
  timestamp: string;

  @ApiProperty({ example: '/api/v1/tours' })
  path: string;
}

