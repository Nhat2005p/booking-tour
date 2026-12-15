import { CallHandler, ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';
import { LoggingInterceptor } from './logging.interceptor';

describe('LoggingInterceptor (N07)', () => {
  let interceptor: LoggingInterceptor;

  beforeEach(() => {
    interceptor = new LoggingInterceptor();
  });

  const createMockContext = (headers: Record<string, string> = {}) => {
    const req: Record<string, unknown> = {
      method: 'GET',
      originalUrl: '/api/v1/tours',
      headers,
    };
    const res = {
      statusCode: 200,
      setHeader: jest.fn(),
    };
    const ctx = {
      getType: () => 'http',
      switchToHttp: () => ({
        getRequest: () => req,
        getResponse: () => res,
      }),
    } as unknown as ExecutionContext;

    return { ctx, req, res };
  };

  it('should generate X-Correlation-Id when header is missing', async () => {
    const { ctx, req, res } = createMockContext();
    const next: CallHandler = { handle: () => of({ ok: true }) };

    const result = await lastValueFrom(interceptor.intercept(ctx, next));

    expect(result).toEqual({ ok: true });
    expect(typeof req.correlationId).toBe('string');
    expect(res.setHeader).toHaveBeenCalledWith('X-Correlation-Id', req.correlationId);
  });

  it('should preserve incoming X-Correlation-Id header', async () => {
    const { ctx, req, res } = createMockContext({ 'x-correlation-id': 'trace-abc-123' });
    const next: CallHandler = { handle: () => of({ ok: true }) };

    await lastValueFrom(interceptor.intercept(ctx, next));

    expect(req.correlationId).toBe('trace-abc-123');
    expect(res.setHeader).toHaveBeenCalledWith('X-Correlation-Id', 'trace-abc-123');
  });
});
