import { ApiProperty } from '@nestjs/swagger';

export class ApiResponseDto<T> {
  @ApiProperty({ example: 200 })
  statusCode: number;

  @ApiProperty({ example: 'Success' })
  message: string;

  @ApiProperty()
  data: T;

  @ApiProperty({ example: '2026-12-05T10:00:00.000Z' })
  timestamp: string;

  /**
   * Build a standardized success response envelope.
   */
  static ok<T>(data: T, message = 'Success', statusCode = 200): ApiResponseDto<T> {
    return {
      statusCode,
      message,
      data,
      timestamp: new Date().toISOString(),
    };
  }
}

