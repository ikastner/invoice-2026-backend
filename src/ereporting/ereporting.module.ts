import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EreportingService } from './ereporting.service';
import { EreportingController } from './ereporting.controller';
import { EReportingLog } from '../entities/ereporting-log.entity';
import { Invoice } from '../entities/invoice.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([EReportingLog, Invoice]),
  ],
  providers: [EreportingService],
  controllers: [EreportingController],
  exports: [EreportingService], // Export for use in InvoicesModule
})
export class EreportingModule {}
