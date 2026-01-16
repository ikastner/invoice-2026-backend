import { NestFactory } from '@nestjs/core';
import { ValidationPipe, ConsoleLogger } from '@nestjs/common';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { requestLogMiddleware } from './utils/requestLog.middleware';
import helmet from 'helmet';
import cookieParser = require('cookie-parser');

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: process.env.NODE_ENV === 'production' 
      ? ['error', 'warn', 'log'] 
      : ['error', 'warn', 'log', 'debug', 'verbose'],
  });

  // Request logging
  app.use(requestLogMiddleware());

  // Cookie parser for CSRF protection
  app.use(cookieParser());

  // Security headers with Helmet
  app.use(helmet());

  // Enable CORS for frontend communication
  app.enableCors({
    origin: (origin, callback) => {
      const allowedOrigins = [
        'http://localhost:4200', // Dev frontend
        'http://localhost:3000', // Swagger UI
        'https://groupe05.glassworks-playground.fr', // Production
        process.env.FRONTEND_URL,
      ].filter(Boolean); // Remove undefined values
      
      // Allow requests with no origin (like mobile apps or curl requests)
      // In development, allow all origins for Swagger UI
      if (process.env.NODE_ENV === 'production') {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Not allowed by CORS'));
        }
      } else {
        // In development, allow all origins (including Swagger UI)
        callback(null, true);
      }
    },
    credentials: true,
  });

  // Global API prefix
  app.setGlobalPrefix('api');

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Swagger configuration - uniquement en développement
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Invoice-2026 API')
      .setDescription('API pour Invoice-2026 - SaaS B2B de facturation électronique conforme Factur-X')
      .setVersion('1.0')
      .addTag('auth', 'Authentification')
      .addTag('accounts', 'Gestion des comptes')
      .addTag('users', 'Gestion des utilisateurs')
      .addTag('companies', 'Gestion des entreprises')
      .addTag('clients', 'Gestion des clients')
      .addTag('articles', 'Gestion des articles')
      .addTag('invoices', 'Gestion des factures')
      .addTag('ereporting', 'E-reporting')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          name: 'JWT',
          description: 'Enter JWT token',
          in: 'header',
        },
        'JWT-auth',
      )
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });
    
    console.log(`Swagger documentation available at: http://localhost:${process.env.PORT ?? 3000}/api/docs`);
  }
  
  await app.listen(process.env.PORT ?? 3000);
  console.log(`Application is running on: http://localhost:${process.env.PORT ?? 3000}`);
}
bootstrap();
