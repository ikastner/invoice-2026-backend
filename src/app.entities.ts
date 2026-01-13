import { Account } from './entities/account.entity';
import { User } from './entities/user.entity';
import { Company } from './entities/company.entity';
import { Client } from './entities/client.entity';
import { Article } from './entities/article.entity';
import { Invoice } from './entities/invoice.entity';
import { InvoiceLine } from './entities/invoice-line.entity';
import { InvoiceSequence } from './entities/invoice-sequence.entity';
import { EReportingLog } from './entities/ereporting-log.entity';
import { Test } from './entities/test.entity';

export const APP_ENTITIES = [
  Account,
  User,
  Company,
  Client,
  Article,
  Invoice,
  InvoiceLine,
  InvoiceSequence,
  EReportingLog,
  Test
];
