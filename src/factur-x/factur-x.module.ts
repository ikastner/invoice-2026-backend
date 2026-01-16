import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FacturXService } from './factur-x.service';
import { PdfGeneratorService } from './pdf-generator.service';

@Module({
  imports: [ConfigModule],
  providers: [FacturXService, PdfGeneratorService],
  exports: [FacturXService, PdfGeneratorService],
})
export class FacturXModule {}
