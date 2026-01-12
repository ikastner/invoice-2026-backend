import { Module } from '@nestjs/common';
import { FacturXService } from './factur-x.service';

@Module({
  providers: [FacturXService],
  exports: [FacturXService],
})
export class FacturXModule {}
