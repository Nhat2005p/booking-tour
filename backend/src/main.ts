import { ClassSerializerInterceptor, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory, Reflector } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { assertProductionSecrets, buildCorsOriginMatcher } from './common/utils/security.util';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  assertProductionSecrets(configService);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  const corsOrigin = configService.get<string>('CORS_ORIGIN');
  app.enableCors({
    origin: buildCorsOriginMatcher(corsOrigin),
    credentials: true,
  });
  app.enableShutdownHooks();

  const apiPrefix = configService.get<string>('API_PREFIX', 'api/v1');
  app.setGlobalPrefix(apiPrefix);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new GlobalExceptionFilter());
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));

  const nodeEnv = configService.get<string>('NODE_ENV', 'development');
  if (nodeEnv !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('TourNow API')
      .setDescription('Tài liệu API hệ thống đặt tour du lịch TourNow')
      .setVersion('1.0')
      .addBearerAuth({
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Enter JWT access token',
      })
      .addTag('Root', 'Service metadata')
      .addTag('Health', 'System health checks (MySQL & Redis)')
      .addTag('Auth', 'Authentication, registration & account activation')
      .addTag('Users', 'User profile, password & avatar management')
      .addTag('Categories', 'Public tour categories with tour counts')
      .addTag('Tours', 'Public tour search, filtering & detail')
      .addTag('Favorites', 'User tour wishlist')
      .addTag('Vouchers', 'Discount voucher validation')
      .addTag('Bookings', 'Customer tour bookings & cancellation')
      .addTag('Payments', 'Customer payment requests & gateway processing')
      .addTag('Reviews', 'Customer tour reviews')
      .addTag('Notifications', 'Persistent user & admin notifications')
      .addTag('Uploads', 'Admin tour album multi-image upload')
      .addTag('Admin - Users', 'Admin user management')
      .addTag('Admin - Categories', 'Admin tour categories CRUD')
      .addTag('Admin - Tours', 'Admin tours CRUD')
      .addTag('Admin - Schedules', 'Admin tour departure schedules CRUD & completion')
      .addTag('Admin - Vouchers', 'Admin discount vouchers CRUD')
      .addTag('Admin - Bookings', 'Admin bookings listing & inspection')
      .addTag('Admin - Payments', 'Admin payment verification, rejection & refund confirmation')
      .addTag('Admin - Reviews', 'Admin review moderation')
      .addTag('Admin - Analytics', 'Admin revenue, receivables & schedule occupancy statistics')
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
        docExpansion: 'none',
        filter: true,
        displayRequestDuration: true,
      },
    });
  }

  const port = configService.get<number>('PORT', 3000);
  await app.listen(port);
}
bootstrap();
