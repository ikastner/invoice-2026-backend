import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { Invoice, InvoiceStatus } from './entities/invoice.entity';
import { EReportingLog, EReportingStatus } from './entities/ereporting-log.entity';

@Injectable()
export class AppService {
  constructor(
    @InjectRepository(Invoice)
    private invoiceRepository: Repository<Invoice>,
    @InjectRepository(EReportingLog)
    private eReportingLogRepository: Repository<EReportingLog>,
  ) {}

  getHello(): string {
    return 'Hello World!';
  }

  /**
   * Récupère les statistiques du dashboard pour une entreprise
   */
  async getDashboardStats(companyId: string): Promise<{
    monthlyInvoicesCount: number;
    totalRevenue: number;
    pendingInvoicesCount: number;
    eReportingErrorsCount: number;
  }> {
    // Date de début et fin du mois en cours
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    // Factures du mois (toutes les factures créées ce mois)
    const monthlyInvoicesCount = await this.invoiceRepository.count({
      where: {
        companyId,
        createdAt: Between(startOfMonth, endOfMonth),
      },
    });

    // CA Total (somme des factures publiées)
    const publishedInvoices = await this.invoiceRepository.find({
      where: {
        companyId,
        status: InvoiceStatus.PUBLISHED,
      },
      select: ['totalTTC'],
    });
    const totalRevenue = publishedInvoices.reduce((sum, invoice) => sum + Number(invoice.totalTTC), 0);

    // Factures en attente (statut DRAFT)
    const pendingInvoicesCount = await this.invoiceRepository.count({
      where: {
        companyId,
        status: InvoiceStatus.DRAFT,
      },
    });

    // Erreurs E-reporting (logs avec statut FAILED)
    const eReportingErrorsCount = await this.eReportingLogRepository.count({
      where: {
        companyId,
        status: EReportingStatus.FAILED,
      },
    });

    return {
      monthlyInvoicesCount,
      totalRevenue: Math.round(totalRevenue * 100) / 100, // Arrondi à 2 décimales
      pendingInvoicesCount,
      eReportingErrorsCount,
    };
  }
}
