import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InvoicesService } from './invoices.service';
import { InvoicesController } from './invoices.controller';
import { Invoice } from '../entities/invoice.entity';
import { InvoiceLine } from '../entities/invoice-line.entity';
import { Account } from '../entities/account.entity';
import { Client } from '../entities/client.entity';
import { Article } from '../entities/article.entity';
import { InvoiceSequence } from '../entities/invoice-sequence.entity';
import { User } from '../entities/user.entity';
import { FacturXModule } from '../factur-x/factur-x.module';
import { EreportingModule } from '../ereporting/ereporting.module';
import { StorageModule } from '../storage/storage.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Invoice, InvoiceLine, Account, Client, Article, InvoiceSequence, User]),
    FacturXModule,
    EreportingModule,
    StorageModule,
  ],
  controllers: [InvoicesController],
  providers: [InvoicesService],
  exports: [InvoicesService],
})
export class InvoicesModule {}
