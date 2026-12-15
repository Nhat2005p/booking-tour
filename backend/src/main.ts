import { ClassSerializerInterceptor, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory, Reflector } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.enableCors();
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

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Tour Booking System API')
    .setDescription('Mock Project - Nhóm 2 - Tour Booking System')
    .setVersion('1.0')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      description: 'Enter JWT access token',
    })
    .addTag('Root', 'Service metadata')
    .addTag('Health', 'System health checks (MySQL & Redis)')
    .addTag('Auth', 'Authentication, registration & 24h account activation')
    .addTag('Users', 'User profile, password & avatar management')
    .addTag('Categories', 'Public tour categories with tour counts')
    .addTag('Tours', 'Public tour search, multi-criteria filtering & detail')
    .addTag('Favorites', 'User tour wishlist')
    .addTag('Vouchers', 'Discount voucher validation')
    .addTag('Bookings', 'Customer tour bookings & cancellation with refund policy (QT1–QT5)')
    .addTag('Payments', 'Customer deposit/final/full payment requests & mock webhook')
    .addTag('Reviews', 'Customer tour reviews (QT6)')
    .addTag('Uploads', 'Admin tour album multi-image upload & synced disk deletion (N01)')
    .addTag('Admin - Users', 'Admin user search & lock/unlock management (A01–A02)')
    .addTag('Admin - Categories', 'Admin tour categories CRUD with QT7 check (A03)')
    .addTag('Admin - Tours', 'Admin tours CRUD with unique slug & QT7 check (A04)')
    .addTag('Admin - Schedules', 'Admin tour departure schedules CRUD & completion (A05, A11)')
    .addTag('Admin - Vouchers', 'Admin discount vouchers CRUD (A06)')
    .addTag('Admin - Bookings', 'Admin bookings listing & inspection (A07)')
    .addTag(
      'Admin - Payments',
      'Admin payment verification, rejection & refund confirmation (A08–A10)',
    )
    .addTag('Admin - Reviews', 'Admin review moderation APPROVED/HIDDEN (A12)')
    .addTag(
      'Admin - Analytics',
      'Admin revenue, deposit receivables & schedule occupancy statistics (N06)',
    )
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

  const port = configService.get<number>('PORT', 3000);
  await app.listen(port);
}
bootstrap();
