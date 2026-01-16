import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FacturXService } from './factur-x.service';
import { PdfGeneratorService } from './pdf-generator.service';
import { StorageModule } from '../storage/storage.module';

@Module({
  imports: [ConfigModule, StorageModule],
  providers: [FacturXService, PdfGeneratorService],
  exports: [FacturXService, PdfGeneratorService],
})
export class FacturXModule {}
