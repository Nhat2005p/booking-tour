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

  app.use(helmet());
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
    .addTag('Auth', 'Authentication & account activation')
    .addTag('Users', 'User profile & admin user management')
    .addTag('Categories', 'Tour categories')
    .addTag('Tours', 'Tour catalog & search')
    .addTag('Schedules', 'Tour departure schedules')
    .addTag('Uploads', 'Tour image attachments')
    .addTag('Vouchers', 'Discount vouchers')
    .addTag('Bookings', 'Tour bookings & cancellations')
    .addTag('Payments', 'Deposits, payments, refunds & webhooks')
    .addTag('Favorites', 'User tour wishlist')
    .addTag('Reviews', 'Tour reviews & moderation')
    .addTag('Analytics', 'Revenue, debt & occupancy reports')
    .addTag('Health', 'System health checks')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  const port = configService.get<number>('PORT', 3000);
  await app.listen(port);
}
bootstrap();
