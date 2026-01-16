import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Like, Between, MoreThanOrEqual, LessThanOrEqual } from 'typeorm';
import { Invoice, InvoiceStatus, PaymentStatus } from '../entities/invoice.entity';
import { InvoiceLine } from '../entities/invoice-line.entity';
import { Account } from '../entities/account.entity';
import { Client, PaymentTermsType } from '../entities/client.entity';
import { Article } from '../entities/article.entity';
import { InvoiceSequence } from '../entities/invoice-sequence.entity';
import { User } from '../entities/user.entity';
import { EReportingLog } from '../entities/ereporting-log.entity';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { UpdatePaymentStatusDto } from './dto/update-payment-status.dto';
import { SearchInvoicesDto } from './dto/search-invoices.dto';
import { FacturXService } from '../factur-x/factur-x.service';

@Injectable()
export class InvoicesService {
  constructor(
    @InjectRepository(Invoice)
    private invoiceRepository: Repository<Invoice>,
    @InjectRepository(InvoiceLine)
    private invoiceLineRepository: Repository<InvoiceLine>,
    @InjectRepository(Account)
    private accountRepository: Repository<Account>,
    @InjectRepository(Client)
    private clientRepository: Repository<Client>,
    @InjectRepository(Article)
    private articleRepository: Repository<Article>,
    private dataSource: DataSource,
    private facturXService: FacturXService,
  ) {}

  /**
   * Calcule la date d'échéance en fonction du type de conditions de paiement
   * @param issueDate Date d'émission de la facture
   * @param paymentDelay Délai de paiement en jours
   * @param paymentTermsType Type de calcul (jours simples ou fin de mois)
   * @returns Date d'échéance calculée
   */
  private calculateDueDate(
    issueDate: Date,
    paymentDelay: number,
    paymentTermsType: PaymentTermsType = PaymentTermsType.DAYS,
  ): Date {
    const dueDate = new Date(issueDate);
    dueDate.setDate(dueDate.getDate() + paymentDelay);

    if (paymentTermsType === PaymentTermsType.END_OF_MONTH) {
      // Aller au dernier jour du mois calendaire
      // setMonth(mois + 1, 0) donne le jour 0 du mois suivant = dernier jour du mois courant
      dueDate.setMonth(dueDate.getMonth() + 1, 0);
    }

    return dueDate;
  }

  /**
   * Calculer les montants d'une ligne (HT, TVA, TTC)
   */
  private calculateLineAmounts(
    quantity: number,
    unitPriceHT: number,
    vatRate: number,
  ): { amountHT: number; amountTVA: number; amountTTC: number } {
    const amountHT = Math.round(quantity * unitPriceHT * 100) / 100; // Arrondi à 2 décimales
    const amountTVA = Math.round(amountHT * (vatRate / 100) * 100) / 100;
    const amountTTC = Math.round((amountHT + amountTVA) * 100) / 100;

    return { amountHT, amountTVA, amountTTC };
  }

  /**
   * Calculer les totaux d'une facture à partir de ses lignes
   */
  private calculateTotals(lines: InvoiceLine[]): {
    totalHT: number;
    totalTVA: number;
    totalTTC: number;
  } {
    const totalHT = lines.reduce((sum, line) => sum + Number(line.amountHT), 0);
    const totalTVA = lines.reduce((sum, line) => sum + Number(line.amountTVA), 0);
    const totalTTC = lines.reduce((sum, line) => sum + Number(line.amountTTC), 0);

    return {
      totalHT: Math.round(totalHT * 100) / 100,
      totalTVA: Math.round(totalTVA * 100) / 100,
      totalTTC: Math.round(totalTTC * 100) / 100,
    };
  }

  /**
   * Créer une nouvelle facture en brouillon
   * Isolation multi-tenant : La facture est automatiquement associée à la Company de l'utilisateur
   * Vérifie que l'Account et le Client appartiennent à la Company
   */
  async create(
    createInvoiceDto: CreateInvoiceDto,
    companyId: string,
    userId: string,
  ): Promise<Invoice> {
    // Vérifier que l'Account appartient à la Company
    const account = await this.accountRepository.findOne({
      where: { id: createInvoiceDto.accountId, companyId },
    });

    if (!account) {
      throw new BadRequestException(
        `Account with ID ${createInvoiceDto.accountId} not found in your company`,
      );
    }

    // Vérifier que le Client appartient à la Company
    const client = await this.clientRepository.findOne({
      where: { id: createInvoiceDto.clientId, companyId },
    });

    if (!client) {
      throw new BadRequestException(
        `Client with ID ${createInvoiceDto.clientId} not found in your company`,
      );
    }

    // Calculer la date d'échéance à partir du délai et du type de conditions de paiement du client
    const issueDate = new Date(createInvoiceDto.issueDate);
    const dueDate = this.calculateDueDate(
      issueDate,
      client.paymentDelay || 30,
      client.paymentTermsType || PaymentTermsType.DAYS,
    );

    // Créer la facture
    const invoice = this.invoiceRepository.create({
      status: InvoiceStatus.DRAFT,
      issueDate,
      dueDate,
      accountId: createInvoiceDto.accountId,
      clientId: createInvoiceDto.clientId,
      companyId,
      createdById: userId,
      notes: createInvoiceDto.notes,
      totalHT: 0,
      totalTVA: 0,
      totalTTC: 0,
    });

    // Utiliser une transaction pour créer la facture et ses lignes
    const savedInvoice = await this.dataSource.transaction(async (manager) => {
      const invoiceRepo = manager.getRepository(Invoice);
      const lineRepo = manager.getRepository(InvoiceLine);
      const articleRepo = manager.getRepository(Article);

      const savedInvoice = await invoiceRepo.save(invoice);

      // Créer les lignes de facture
      const lines: InvoiceLine[] = [];
      for (let i = 0; i < createInvoiceDto.lines.length; i++) {
        const lineDto = createInvoiceDto.lines[i];

        // Si articleId est fourni, vérifier qu'il appartient à la Company
        if (lineDto.articleId) {
          const article = await articleRepo.findOne({
            where: { id: lineDto.articleId, companyId },
          });

          if (!article) {
            throw new BadRequestException(
              `Article with ID ${lineDto.articleId} not found in your company`,
            );
          }
        }

        // Calculer les montants de la ligne
        const { amountHT, amountTVA, amountTTC } = this.calculateLineAmounts(
          lineDto.quantity,
          lineDto.unitPriceHT,
          lineDto.vatRate,
        );

        const line = lineRepo.create({
          label: lineDto.label,
          description: lineDto.description,
          quantity: lineDto.quantity,
          unit: lineDto.unit,
          unitPriceHT: lineDto.unitPriceHT,
          vatRate: lineDto.vatRate,
          amountHT,
          amountTVA,
          amountTTC,
          lineOrder: i + 1,
          invoiceId: savedInvoice.id,
          articleId: lineDto.articleId || null,
        });

        const savedLine = await lineRepo.save(line);
        lines.push(savedLine);
      }

      // Calculer les totaux de la facture
      const { totalHT, totalTVA, totalTTC } = this.calculateTotals(lines);

      // Mettre à jour les totaux de la facture
      savedInvoice.totalHT = totalHT;
      savedInvoice.totalTVA = totalTVA;
      savedInvoice.totalTTC = totalTTC;

      await invoiceRepo.save(savedInvoice);

      return savedInvoice;
    });

    // Charger la facture avec ses relations
    return this.invoiceRepository.findOne({
      where: { id: savedInvoice.id },
      relations: ['account', 'client', 'createdBy', 'lines', 'lines.article'],
      order: { lines: { lineOrder: 'ASC' } },
    });
  }

  /**
   * Liste toutes les factures de la Company (isolation multi-tenant)
   * Recherche et filtrage multi-critères
   */
  async findAll(
    companyId: string,
    searchDto?: SearchInvoicesDto,
  ): Promise<Invoice[]> {
    const where: any = { companyId };

    // Filtre par numéro (recherche partielle)
    if (searchDto?.number) {
      where.number = Like(`%${searchDto.number}%`);
    }

    // Filtre par statut
    if (searchDto?.status) {
      where.status = searchDto.status;
    }

    // Filtre par statut de paiement
    if (searchDto?.paymentStatus) {
      where.paymentStatus = searchDto.paymentStatus;
    }

    // Filtre par accountId
    if (searchDto?.accountId) {
      where.accountId = searchDto.accountId;
    }

    // Filtre par clientId
    if (searchDto?.clientId) {
      where.clientId = searchDto.clientId;
    }

    // Filtre par date de création (période)
    if (searchDto?.dateFrom || searchDto?.dateTo) {
      if (searchDto.dateFrom && searchDto.dateTo) {
        where.createdAt = Between(new Date(searchDto.dateFrom), new Date(searchDto.dateTo));
      } else if (searchDto.dateFrom) {
        where.createdAt = MoreThanOrEqual(new Date(searchDto.dateFrom));
      } else if (searchDto.dateTo) {
        where.createdAt = LessThanOrEqual(new Date(searchDto.dateTo));
      }
    }

    // Filtre par montant TTC (min/max)
    if (searchDto?.amountMin !== undefined || searchDto?.amountMax !== undefined) {
      if (searchDto.amountMin !== undefined && searchDto.amountMax !== undefined) {
        where.totalTTC = Between(searchDto.amountMin, searchDto.amountMax);
      } else if (searchDto.amountMin !== undefined) {
        where.totalTTC = MoreThanOrEqual(searchDto.amountMin);
      } else if (searchDto.amountMax !== undefined) {
        where.totalTTC = LessThanOrEqual(searchDto.amountMax);
      }
    }

    const invoices = await this.invoiceRepository.find({
      where,
      relations: ['account', 'client', 'createdBy', 'validatedBy', 'lockedBy', 'lines', 'lines.article'],
      order: { createdAt: 'DESC' },
    });

    // Trier les lignes de chaque facture
    invoices.forEach(invoice => {
      if (invoice.lines) {
        invoice.lines.sort((a, b) => a.lineOrder - b.lineOrder);
      }
    });

    return invoices;
  }

  /**
   * Trouver une facture par ID (avec vérification de la Company)
   * Retourne la facture avec toutes ses relations et l'historique e-reporting
   */
  async findOne(id: string, companyId: string): Promise<Invoice> {
    const invoice = await this.invoiceRepository.findOne({
      where: { id, companyId },
      relations: [
        'account',
        'client',
        'createdBy',
        'validatedBy',
        'lockedBy',
        'publishedBy',
        'lines',
        'lines.article',
      ],
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID ${id} not found in your company`);
    }

    // Trier les lignes par lineOrder
    if (invoice.lines) {
      invoice.lines.sort((a, b) => a.lineOrder - b.lineOrder);
    }

    return invoice;
  }

  /**
   * Trouver une facture par ID avec historique complet (e-reporting et statuts)
   * Utilisé pour la visualisation détaillée
   */
  async findOneWithHistory(id: string, companyId: string): Promise<{
    invoice: Invoice;
    eReportingHistory: EReportingLog[];
    statusHistory: Array<{
      status: string;
      changedAt: Date;
      changedBy?: { id: string; firstName: string; lastName: string };
    }>;
  }> {
    const invoice = await this.findOne(id, companyId);

    // Nettoyage e-reporting : historique vide (module supprimé du flux Factur-X)
    const eReportingHistory: EReportingLog[] = [];

    // Construire l'historique des changements de statut
    const statusHistory: Array<{
      status: string;
      changedAt: Date;
      changedBy?: { id: string; firstName: string; lastName: string };
    }> = [];

    // Statut initial : DRAFT (création)
    if (invoice.createdAt) {
      statusHistory.push({
        status: InvoiceStatus.DRAFT,
        changedAt: invoice.createdAt,
        changedBy: invoice.createdBy
          ? { 
              id: invoice.createdBy.id, 
              firstName: invoice.createdBy.firstName,
              lastName: invoice.createdBy.lastName
            }
          : undefined,
      });
    }

    // Statut : VALIDATED (finalisation)
    if (invoice.validatedAt) {
      statusHistory.push({
        status: InvoiceStatus.VALIDATED,
        changedAt: invoice.validatedAt,
        changedBy: invoice.validatedBy
          ? { 
              id: invoice.validatedBy.id, 
              firstName: invoice.validatedBy.firstName,
              lastName: invoice.validatedBy.lastName
            }
          : undefined,
      });
    }

    // Statut : LOCKED (verrouillage)
    if (invoice.lockedAt) {
      statusHistory.push({
        status: InvoiceStatus.LOCKED,
        changedAt: invoice.lockedAt,
        changedBy: invoice.lockedBy
          ? { 
              id: invoice.lockedBy.id, 
              firstName: invoice.lockedBy.firstName,
              lastName: invoice.lockedBy.lastName
            }
          : undefined,
      });
    }

    // Statut : PUBLISHED (publication)
    if (invoice.publishedAt) {
      statusHistory.push({
        status: InvoiceStatus.PUBLISHED,
        changedAt: invoice.publishedAt,
        changedBy: invoice.publishedBy
          ? { 
              id: invoice.publishedBy.id, 
              firstName: invoice.publishedBy.firstName,
              lastName: invoice.publishedBy.lastName
            }
          : undefined,
      });
    }

    // Trier l'historique par date (du plus ancien au plus récent)
    statusHistory.sort((a, b) => a.changedAt.getTime() - b.changedAt.getTime());

    return {
      invoice,
      eReportingHistory,
      statusHistory,
    };
  }

  /**
   * Mettre à jour une facture
   * Isolation multi-tenant : Vérifie que la facture appartient à la même Company
   * Impossible de modifier une facture qui n'est pas en brouillon
   */
  async update(
    id: string,
    updateInvoiceDto: UpdateInvoiceDto,
    companyId: string,
  ): Promise<Invoice> {
    // Vérifier d'abord que la facture existe et est en brouillon (sans charger les lignes)
    const invoiceCheck = await this.invoiceRepository.findOne({
      where: { id, companyId },
    });

    if (!invoiceCheck) {
      throw new NotFoundException(`Invoice with ID ${id} not found in your company`);
    }

    // Vérifier que la facture est en brouillon
    if (invoiceCheck.status !== InvoiceStatus.DRAFT) {
      throw new ForbiddenException(
        'Cannot update invoice that is not in DRAFT status',
      );
    }

    // Utiliser une transaction pour mettre à jour la facture et ses lignes
    return this.dataSource.transaction(async (manager) => {
      const invoiceRepo = manager.getRepository(Invoice);
      const lineRepo = manager.getRepository(InvoiceLine);
      const clientRepo = manager.getRepository(Client);
      const accountRepo = manager.getRepository(Account);
      const articleRepo = manager.getRepository(Article);

      // Recharger l'invoice dans la transaction (sans les lignes pour éviter les problèmes de cascade)
      const invoice = await invoiceRepo.findOne({
        where: { id, companyId },
      });

      if (!invoice) {
        throw new NotFoundException(`Invoice with ID ${id} not found in your company`);
      }

      // Si clientId est modifié, vérifier qu'il appartient à la Company
      if (updateInvoiceDto.clientId && updateInvoiceDto.clientId !== invoice.clientId) {
        const client = await clientRepo.findOne({
          where: { id: updateInvoiceDto.clientId, companyId },
        });

        if (!client) {
          throw new BadRequestException(
            `Client with ID ${updateInvoiceDto.clientId} not found in your company`,
          );
        }

        invoice.clientId = updateInvoiceDto.clientId;
        // Recalculer la date d'échéance avec le nouveau client
        invoice.dueDate = this.calculateDueDate(
          new Date(updateInvoiceDto.issueDate || invoice.issueDate),
          client.paymentDelay || 30,
          client.paymentTermsType || PaymentTermsType.DAYS,
        );
      }

      // Si accountId est modifié, vérifier qu'il appartient à la Company
      if (updateInvoiceDto.accountId && updateInvoiceDto.accountId !== invoice.accountId) {
        const account = await accountRepo.findOne({
          where: { id: updateInvoiceDto.accountId, companyId },
        });

        if (!account) {
          throw new BadRequestException(
            `Account with ID ${updateInvoiceDto.accountId} not found in your company`,
          );
        }

        invoice.accountId = updateInvoiceDto.accountId;
      }

      // Mettre à jour les autres champs
      if (updateInvoiceDto.issueDate) {
        invoice.issueDate = new Date(updateInvoiceDto.issueDate);
        // Recalculer la date d'échéance si le client n'a pas changé
        const client = await clientRepo.findOne({ where: { id: invoice.clientId } });
        if (client) {
          invoice.dueDate = this.calculateDueDate(
            invoice.issueDate,
            client.paymentDelay || 30,
            client.paymentTermsType || PaymentTermsType.DAYS,
          );
        }
      }

      if (updateInvoiceDto.notes !== undefined) {
        invoice.notes = updateInvoiceDto.notes;
      }

      // Si les lignes sont modifiées, supprimer les anciennes et créer les nouvelles
      if (updateInvoiceDto.lines) {
        // Valider qu'il y a au moins une ligne
        if (updateInvoiceDto.lines.length === 0) {
          throw new BadRequestException(
            'Invoice must have at least one line',
          );
        }

        // Supprimer les anciennes lignes
        await lineRepo.delete({ invoiceId: invoice.id });

        // Créer les nouvelles lignes
        const lines: InvoiceLine[] = [];
        for (let i = 0; i < updateInvoiceDto.lines.length; i++) {
          const lineDto = updateInvoiceDto.lines[i];

          // Valider les champs requis de la ligne
          if (!lineDto.label || !lineDto.label.trim()) {
            throw new BadRequestException(
              `Line ${i + 1}: label is required`,
            );
          }

          if (!lineDto.unit || !lineDto.unit.trim()) {
            throw new BadRequestException(
              `Line ${i + 1}: unit is required`,
            );
          }

          if (lineDto.quantity === undefined || lineDto.quantity === null || lineDto.quantity <= 0) {
            throw new BadRequestException(
              `Line ${i + 1}: quantity must be greater than 0`,
            );
          }

          if (lineDto.unitPriceHT === undefined || lineDto.unitPriceHT === null || lineDto.unitPriceHT < 0) {
            throw new BadRequestException(
              `Line ${i + 1}: unitPriceHT must be positive`,
            );
          }

          if (lineDto.vatRate === undefined || lineDto.vatRate === null) {
            throw new BadRequestException(
              `Line ${i + 1}: vatRate is required`,
            );
          }

          // Si articleId est fourni, vérifier qu'il appartient à la Company
          if (lineDto.articleId) {
            const article = await articleRepo.findOne({
              where: { id: lineDto.articleId, companyId },
            });

            if (!article) {
              throw new BadRequestException(
                `Article with ID ${lineDto.articleId} not found in your company`,
              );
            }
          }

          // Calculer les montants de la ligne
          const { amountHT, amountTVA, amountTTC } = this.calculateLineAmounts(
            lineDto.quantity,
            lineDto.unitPriceHT,
            lineDto.vatRate,
          );

          const line = lineRepo.create({
            label: lineDto.label.trim(),
            description: lineDto.description?.trim() || null,
            quantity: lineDto.quantity,
            unit: lineDto.unit.trim(),
            unitPriceHT: lineDto.unitPriceHT,
            vatRate: lineDto.vatRate,
            amountHT,
            amountTVA,
            amountTTC,
            lineOrder: i + 1,
            invoiceId: invoice.id,
            articleId: lineDto.articleId || null,
          });

          const savedLine = await lineRepo.save(line);
          lines.push(savedLine);
        }

        // Calculer les totaux de la facture
        const { totalHT, totalTVA, totalTTC } = this.calculateTotals(lines);

        invoice.totalHT = totalHT;
        invoice.totalTVA = totalTVA;
        invoice.totalTTC = totalTTC;
      }

      // Construire l'objet de mise à jour avec tous les champs modifiés
      const updateData: Partial<Invoice> = {
        totalHT: invoice.totalHT,
        totalTVA: invoice.totalTVA,
        totalTTC: invoice.totalTTC,
      };

      // Ajouter les champs modifiés
      if (updateInvoiceDto.issueDate) {
        updateData.issueDate = invoice.issueDate;
        updateData.dueDate = invoice.dueDate;
      }
      if (updateInvoiceDto.accountId) {
        updateData.accountId = invoice.accountId;
      }
      if (updateInvoiceDto.clientId) {
        updateData.clientId = invoice.clientId;
        updateData.dueDate = invoice.dueDate;
      }
      if (updateInvoiceDto.notes !== undefined) {
        updateData.notes = invoice.notes;
      }

      // Utiliser queryBuilder pour mettre à jour sans déclencher la synchronisation des relations
      // Cela évite que TypeORM essaie de synchroniser les lignes
      const queryBuilder = invoiceRepo.createQueryBuilder()
        .update(Invoice)
        .set(updateData)
        .where('id = :id', { id: invoice.id });
      
      await queryBuilder.execute();

      // Charger la facture avec ses relations
      const updatedInvoice = await invoiceRepo.findOne({
        where: { id: invoice.id },
        relations: ['account', 'client', 'createdBy', 'lines', 'lines.article'],
      });

      // Trier les lignes par lineOrder
      if (updatedInvoice && updatedInvoice.lines) {
        updatedInvoice.lines.sort((a, b) => a.lineOrder - b.lineOrder);
      }

      return updatedInvoice;
    });
  }

  /**
   * Finalise une facture (change le statut DRAFT → VALIDATED).
   * Isolation multi-tenant : Vérifie que la facture appartient à la même Company.
   * Impossible de finaliser une facture qui n'est pas en DRAFT.
   */
  async finalize(id: string, companyId: string, userId: string): Promise<Invoice> {
    const invoice = await this.invoiceRepository.findOne({
      where: { id, companyId },
      relations: ['account', 'client', 'createdBy', 'lines', 'lines.article'],
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID ${id} not found in your company`);
    }

    // Seules les factures en brouillon peuvent être finalisées
    if (invoice.status !== InvoiceStatus.DRAFT) {
      throw new ForbiddenException(
        `Invoice with ID ${id} cannot be finalized as it is not in DRAFT status. Current status: ${invoice.status}`,
      );
    }

    // Changer le statut vers VALIDATED
    invoice.status = InvoiceStatus.VALIDATED;
    invoice.validatedAt = new Date();
    invoice.validatedById = userId;

    const savedInvoice = await this.invoiceRepository.save(invoice);

    // Charger la facture avec ses relations
    return this.invoiceRepository.findOne({
      where: { id: savedInvoice.id },
      relations: ['account', 'client', 'createdBy', 'validatedBy', 'lines', 'lines.article'],
      order: { lines: { lineOrder: 'ASC' } },
    });
  }

  /**
   * Verrouiller une facture (change le statut VALIDATED → LOCKED).
   * Isolation multi-tenant : Vérifie que la facture appartient à la même Company.
   * Impossible de verrouiller une facture qui n'est pas en VALIDATED.
   * Admin uniquement.
   */
  async lock(id: string, companyId: string, userId: string): Promise<Invoice> {
    const invoice = await this.invoiceRepository.findOne({
      where: { id, companyId },
      relations: ['account', 'client', 'createdBy', 'validatedBy', 'lines', 'lines.article'],
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID ${id} not found in your company`);
    }

    // Seules les factures validées peuvent être verrouillées
    if (invoice.status !== InvoiceStatus.VALIDATED) {
      throw new ForbiddenException(
        `Invoice with ID ${id} cannot be locked as it is not in VALIDATED status. Current status: ${invoice.status}`,
      );
    }

    // Changer le statut vers LOCKED
    invoice.status = InvoiceStatus.LOCKED;
    invoice.lockedAt = new Date();
    invoice.lockedById = userId;

    const savedInvoice = await this.invoiceRepository.save(invoice);

    // Charger la facture avec ses relations
    return this.invoiceRepository.findOne({
      where: { id: savedInvoice.id },
      relations: ['account', 'client', 'createdBy', 'validatedBy', 'lockedBy', 'lines', 'lines.article'],
      order: { lines: { lineOrder: 'ASC' } },
    });
  }

  /**
   * Publie une facture (change le statut LOCKED → PUBLISHED).
   * Génère un numéro unique FAC-YYYY-NNN (séquentiel, sans trou, par Account).
   * Isolation multi-tenant : Vérifie que la facture appartient à la même Company.
   * Impossible de publier une facture qui n'est pas en LOCKED.
   * Immuabilité : Une facture publiée ne peut plus être modifiée ni supprimée.
   */
  async publish(id: string, companyId: string, userId: string): Promise<Invoice> {
    // Utiliser une transaction pour garantir l'atomicité de la publication et de la génération du numéro
    return this.dataSource.transaction(async (manager) => {
      const invoiceRepo = manager.getRepository(Invoice);
      const sequenceRepo = manager.getRepository(InvoiceSequence);

            const invoice = await invoiceRepo.findOne({
              where: { id, companyId },
              relations: ['account', 'client', 'createdBy', 'validatedBy', 'lockedBy', 'publishedBy', 'lines', 'lines.article', 'company'], // Add company relation for PDF generation
            });

      if (!invoice) {
        throw new NotFoundException(`Invoice with ID ${id} not found in your company`);
      }

      // Seules les factures verrouillées peuvent être publiées
      if (invoice.status !== InvoiceStatus.LOCKED) {
        throw new ForbiddenException(
          `Invoice with ID ${id} cannot be published as it is not in LOCKED status. Current status: ${invoice.status}`,
        );
      }

      // Vérifier qu'un numéro n'a pas déjà été généré (sécurité)
      if (invoice.number) {
        throw new BadRequestException(
          `Invoice with ID ${id} already has a number: ${invoice.number}. It may already be published.`,
        );
      }

      // Générer le numéro unique FAC-YYYY-NNN
      const issueDate = new Date(invoice.issueDate);
      const year = issueDate.getFullYear();

      // Récupérer ou créer la séquence pour ce compte et cette année
      let sequence = await sequenceRepo.findOne({
        where: { accountId: invoice.accountId, year },
      });

      if (!sequence) {
        // Vérifier s'il existe des factures déjà publiées pour ce compte/année
        // pour initialiser la séquence au bon numéro
        const existingInvoices = await invoiceRepo
          .createQueryBuilder('invoice')
          .where('invoice.accountId = :accountId', { accountId: invoice.accountId })
          .andWhere('invoice.number LIKE :pattern', { pattern: `FAC-${year}-%` })
          .orderBy('invoice.number', 'DESC')
          .limit(1)
          .getMany();

        let startNumber = 0;
        if (existingInvoices.length > 0 && existingInvoices[0].number) {
          // Extraire le numéro de la dernière facture (FAC-YYYY-NNN -> NNN)
          const lastNumber = existingInvoices[0].number;
          const match = lastNumber.match(/FAC-\d{4}-(\d+)/);
          if (match) {
            startNumber = parseInt(match[1], 10);
          }
        }

        try {
          sequence = sequenceRepo.create({
            accountId: invoice.accountId,
            year,
            currentNumber: startNumber,
          });
          sequence = await sequenceRepo.save(sequence);
        } catch (error) {
          // Si la séquence a été créée entre-temps par une autre transaction (race condition)
          // Récupérer la séquence existante
          if (error.code === 'ER_DUP_ENTRY' || error.code === '23505') {
            sequence = await sequenceRepo.findOne({
              where: { accountId: invoice.accountId, year },
            });
            if (!sequence) {
              throw new Error('Failed to create or retrieve invoice sequence');
            }
          } else {
            throw error;
          }
        }
      }

      // Incrémenter le numéro (garantit l'unicité et la séquence sans trou)
      sequence.currentNumber += 1;
      await sequenceRepo.save(sequence);

      // Générer le numéro au format FAC-YYYY-NNN
      const invoiceNumber = `FAC-${year}-${sequence.currentNumber.toString().padStart(3, '0')}`;

      // Vérifier que toutes les relations nécessaires sont chargées pour la génération du PDF
      if (!invoice.company) {
        throw new BadRequestException(
          `Invoice with ID ${id} is missing company information. Cannot generate PDF.`,
        );
      }
      if (!invoice.account) {
        throw new BadRequestException(
          `Invoice with ID ${id} is missing account information. Cannot generate PDF.`,
        );
      }
      if (!invoice.client) {
        throw new BadRequestException(
          `Invoice with ID ${id} is missing client information. Cannot generate PDF.`,
        );
      }

      // Générer le PDF Factur-X et sauvegarder le chemin
      // Note: On assigne temporairement le numéro pour la génération du PDF
      invoice.number = invoiceNumber;
      const pdfPath = await this.facturXService.generateFacturXPDF(invoice);

      // Changer le statut vers PUBLISHED
      invoice.status = InvoiceStatus.PUBLISHED;
      // invoice.number est déjà assigné avant la génération du PDF
      invoice.publishedAt = new Date();
      invoice.publishedById = userId; // Enregistrer qui a publié
      invoice.pdfPath = pdfPath; // Save the path to the generated PDF

      const savedInvoice = await invoiceRepo.save(invoice);

      // Charger la facture avec ses relations
      return invoiceRepo.findOne({
        where: { id: savedInvoice.id },
        relations: ['account', 'client', 'createdBy', 'validatedBy', 'lockedBy', 'publishedBy', 'lines', 'lines.article', 'company'],
        order: { lines: { lineOrder: 'ASC' } },
      });
    });
  }

  /**
   * Met à jour le statut de paiement d'une facture publiée
   * Isolation multi-tenant : Vérifie que la facture appartient à la même Company
   * Seules les factures PUBLISHED peuvent avoir un statut de paiement
   * Suivi de paiement simple : met à jour le statut en base
   */
  async updatePaymentStatus(
    id: string,
    updatePaymentStatusDto: UpdatePaymentStatusDto,
    companyId: string,
  ): Promise<Invoice> {
    const invoice = await this.invoiceRepository.findOne({
      where: { id, companyId },
      relations: ['account', 'client', 'company', 'createdBy', 'validatedBy', 'lockedBy', 'lines', 'lines.article'],
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID ${id} not found in your company`);
    }

    // Seules les factures publiées peuvent avoir un statut de paiement
    if (invoice.status !== InvoiceStatus.PUBLISHED) {
      throw new ForbiddenException(
        `Cannot update payment status for invoice that is not PUBLISHED. Current status: ${invoice.status}`,
      );
    }

    // Mettre à jour le statut de paiement
    invoice.paymentStatus = updatePaymentStatusDto.paymentStatus;
    const savedInvoice = await this.invoiceRepository.save(invoice);

    // Retourner la facture mise à jour
    return this.invoiceRepository.findOne({
      where: { id: savedInvoice.id },
      relations: ['account', 'client', 'createdBy', 'validatedBy', 'lockedBy', 'lines', 'lines.article'],
      order: { lines: { lineOrder: 'ASC' } },
    });
  }

  /**
   * Supprimer une facture
   * Isolation multi-tenant : Vérifie que la facture appartient à la même Company
   * Impossible de supprimer une facture qui n'est pas en brouillon
   */
  async remove(id: string, companyId: string): Promise<void> {
    const invoice = await this.invoiceRepository.findOne({
      where: { id, companyId },
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID ${id} not found in your company`);
    }

    // Vérifier que la facture est en brouillon (immuabilité : impossible de supprimer une facture publiée)
    if (invoice.status === InvoiceStatus.PUBLISHED) {
      throw new ForbiddenException(
        'Cannot delete invoice that is PUBLISHED. Published invoices are immutable.',
      );
    }

    if (invoice.status !== InvoiceStatus.DRAFT) {
      throw new ForbiddenException(
        'Cannot delete invoice that is not in DRAFT status',
      );
    }

    await this.invoiceRepository.remove(invoice);
  }
}
