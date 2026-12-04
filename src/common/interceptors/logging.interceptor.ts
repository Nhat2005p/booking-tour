import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const httpCtx = context.switchToHttp();
    const request = httpCtx.getRequest();
    const response = httpCtx.getResponse();

    const incomingId = request.headers?.['x-correlation-id'];
    const correlationId =
      typeof incomingId === 'string' && incomingId.trim().length > 0 ? incomingId.trim() : uuidv4();

    request.correlationId = correlationId;
    if (typeof response.setHeader === 'function') {
      response.setHeader('X-Correlation-Id', correlationId);
    }

    const { method, originalUrl, url } = request;
    const path = originalUrl || url;
    const startTime = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          const durationMs = Date.now() - startTime;
          const userId = request.user?.id ?? 'guest';
          this.logger.log(
            `[${correlationId}] ${method} ${path} ${response.statusCode} - ${durationMs}ms (user=${userId})`,
          );
        },
        error: (err: { status?: number; message?: string }) => {
          const durationMs = Date.now() - startTime;
          const status = err?.status ?? 500;
          const userId = request.user?.id ?? 'guest';
          this.logger.warn(
            `[${correlationId}] ${method} ${path} ${status} - ${durationMs}ms (user=${userId}) - ${err?.message ?? 'Error'}`,
          );
        },
      }),
    );
  }
}
