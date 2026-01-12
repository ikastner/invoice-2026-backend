import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EReportingLog, EReportingStatus } from '../entities/ereporting-log.entity';
import { Invoice } from '../entities/invoice.entity';
import { Company } from '../entities/company.entity';
import { Client } from '../entities/client.entity';

@Injectable()
export class EreportingService {
  private readonly logger = new Logger(EreportingService.name);

  constructor(
    @InjectRepository(EReportingLog)
    private eReportingLogRepository: Repository<EReportingLog>,
  ) {}

  /**
   * Simule la déclaration e-reporting d'une facture publiée
   * Pour le MVP, on enregistre simplement les métadonnées dans la base de données
   * (pas d'appel réel à l'API gouvernementale)
   */
  async declareInvoice(invoice: Invoice): Promise<EReportingLog> {
    const company = invoice.company as Company;
    const client = invoice.client as Client;

    // Générer un ID de déclaration simulé (format: DEC-YYYY-MMDD-HHMMSS-UUID)
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const uuid = invoice.id.substring(0, 8);
    const declarationId = `DEC-${year}-${month}${day}-${hours}${minutes}${seconds}-${uuid}`;

    // Préparer les métadonnées de déclaration (format JSON)
    const metadata = {
      siretEmetteur: company.siret || '',
      siretClient: client.siret || '',
      numeroFacture: invoice.number || '',
      dateEmission: invoice.issueDate.toISOString().split('T')[0],
      dateEcheance: invoice.dueDate?.toISOString().split('T')[0] || null,
      montantHT: invoice.totalHT,
      montantTVA: invoice.totalTVA,
      montantTTC: invoice.totalTTC,
      devise: 'EUR',
    };

    // Créer l'enregistrement e-reporting
    const eReportingLog = this.eReportingLogRepository.create({
      invoiceId: invoice.id,
      companyId: invoice.companyId,
      status: EReportingStatus.DECLARED, // Pour simulation, toujours DECLARED
      declaredAt: now,
      declarationId,
      metadata: JSON.stringify(metadata),
      errorMessage: null,
    });

    const savedLog = await this.eReportingLogRepository.save(eReportingLog);

    this.logger.log(
      `E-reporting declaration simulated for invoice ${invoice.number || invoice.id}: ${declarationId}`,
    );

    return savedLog;
  }

  /**
   * Liste tous les logs e-reporting d'une entreprise (isolation multi-tenant)
   */
  async findAll(companyId: string): Promise<EReportingLog[]> {
    return this.eReportingLogRepository.find({
      where: { companyId },
      relations: ['invoice', 'invoice.client', 'invoice.account'],
      order: { declaredAt: 'DESC' },
    });
  }

  /**
   * Trouve un log e-reporting par ID (avec vérification de la Company)
   */
  async findOne(id: string, companyId: string): Promise<EReportingLog> {
    const log = await this.eReportingLogRepository.findOne({
      where: { id, companyId },
      relations: ['invoice', 'invoice.client', 'invoice.account'],
    });

    if (!log) {
      throw new NotFoundException(`EReportingLog with ID ${id} not found in your company`);
    }

    return log;
  }

  /**
   * Trouve le log e-reporting d'une facture spécifique (le plus récent)
   */
  async findByInvoiceId(invoiceId: string, companyId: string): Promise<EReportingLog | null> {
    return this.eReportingLogRepository.findOne({
      where: { invoiceId, companyId },
      relations: ['invoice', 'invoice.client', 'invoice.account'],
      order: { declaredAt: 'DESC' },
    });
  }

  /**
   * Trouve tous les logs e-reporting d'une facture spécifique (historique complet)
   * Utile pour afficher l'historique des déclarations e-reporting d'une facture
   */
  async findAllByInvoiceId(invoiceId: string, companyId: string): Promise<EReportingLog[]> {
    return this.eReportingLogRepository.find({
      where: { invoiceId, companyId },
      relations: ['invoice', 'invoice.client', 'invoice.account'],
      order: { declaredAt: 'DESC' },
    });
  }
}
