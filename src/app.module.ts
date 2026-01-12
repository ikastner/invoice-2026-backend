import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_GUARD } from '@nestjs/core';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { AccountsModule } from './accounts/accounts.module';
import { ClientsModule } from './clients/clients.module';
import { ArticlesModule } from './articles/articles.module';
import { InvoicesModule } from './invoices/invoices.module';
import databaseConfig from './config/database.config';
import jwtConfig from './config/jwt.config';
import { Company } from './entities/company.entity';
import { User } from './entities/user.entity';
import { Account } from './entities/account.entity';
import { Client } from './entities/client.entity';
import { Article } from './entities/article.entity';
import { Invoice } from './entities/invoice.entity';
import { InvoiceLine } from './entities/invoice-line.entity';
import { InvoiceSequence } from './entities/invoice-sequence.entity';
import { EReportingLog } from './entities/ereporting-log.entity';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { EreportingModule } from './ereporting/ereporting.module';
import { CompaniesModule } from './companies/companies.module';

@Module({
  imports: [
    // Configuration module
    ConfigModule.forRoot({
      isGlobal: true,
      load: [databaseConfig, jwtConfig],
      envFilePath: ['.env.local', '.env'],
    }),
    // Serve static files (logos)
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'uploads'),
      serveRoot: '/uploads',
    }),
    // TypeORM module
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        ...configService.get('database'),
      }),
    }),
    // Entities
    TypeOrmModule.forFeature([Company, User, Account, Client, Article, Invoice, InvoiceLine, InvoiceSequence, EReportingLog]),
    // App module needs Invoice and EReportingLog repositories
    // Auth module
    AuthModule,
    // Users module
    UsersModule,
    // Accounts module
    AccountsModule,
    // Clients module
    ClientsModule,
    // Articles module
    ArticlesModule,
    // Invoices module
    InvoicesModule,
    EreportingModule,
    // Companies module
    CompaniesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule {}
