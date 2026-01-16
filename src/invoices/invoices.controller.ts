import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  Request,
  ParseEnumPipe,
  Optional,
  Res,
  NotFoundException,
} from '@nestjs/common';
import { Response } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { InvoicesService } from './invoices.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { UpdatePaymentStatusDto } from './dto/update-payment-status.dto';
import { SearchInvoicesDto } from './dto/search-invoices.dto';
import { InvoiceDetailResponseDto } from './dto/invoice-detail-response.dto';
import { InvoiceStatus } from '../entities/invoice.entity';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UseGuards, Logger } from '@nestjs/common';
import { UserRole } from '../entities/user.entity';
import { ObjectStorageService } from '../storage/object-storage.service';

@ApiTags('invoices')
@ApiBearerAuth('JWT-auth')
@Controller('invoices')
export class InvoicesController {
  private readonly logger = new Logger(InvoicesController.name);

  constructor(
    private readonly invoicesService: InvoicesService,
    private readonly objectStorage: ObjectStorageService,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Créer une nouvelle facture en brouillon',
    description: 'Crée une nouvelle facture en brouillon avec des lignes de facture. Les montants (HT, TVA, TTC) sont calculés automatiquement.',
  })
  @ApiResponse({
    status: 201,
    description: 'Facture créée avec succès',
    schema: {
      example: {
        id: 'uuid',
        status: 'draft',
        issueDate: '2026-01-12',
        dueDate: '2026-02-11',
        totalHT: 300.0,
        totalTVA: 60.0,
        totalTTC: 360.0,
        accountId: 'uuid',
        clientId: 'uuid',
        companyId: 'uuid',
        createdById: 'uuid',
        lines: [
          {
            id: 'uuid',
            label: 'Consultation technique',
            quantity: 2,
            unit: 'heure',
            unitPriceHT: 150.0,
            vatRate: 20,
            amountHT: 300.0,
            amountTVA: 60.0,
            amountTTC: 360.0,
            lineOrder: 1,
          },
        ],
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Account ou Client non trouvé dans votre entreprise ou validation échouée',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async create(@Body() createInvoiceDto: CreateInvoiceDto, @Request() req) {
    const companyId = req.user.companyId;
    const userId = req.user.id;
    return this.invoicesService.create(createInvoiceDto, companyId, userId);
  }

  @Get()
  @ApiOperation({
    summary: 'Liste et recherche des factures',
    description: 'Retourne la liste de toutes les factures de votre entreprise avec recherche et filtrage multi-critères (numéro, client, compte, statut, date, montant). Les filtres peuvent être combinés.',
  })
  @ApiResponse({
    status: 200,
    description: 'Liste des factures correspondant aux critères de recherche',
  })
  @ApiResponse({
    status: 400,
    description: 'Paramètres de recherche invalides',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async findAll(
    @Query() searchDto: SearchInvoicesDto,
    @Request() req,
  ) {
    const companyId = req.user.companyId;
    return this.invoicesService.findAll(companyId, searchDto);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Détails d\'une facture avec historique complet',
    description: 'Retourne les détails complets d\'une facture de votre entreprise, incluant toutes ses lignes, l\'historique des changements de statut, et l\'historique des déclarations e-reporting (pour les factures publiées).',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de la facture (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Détails de la facture avec historique complet',
    type: InvoiceDetailResponseDto,
    schema: {
      example: {
        invoice: {
          id: 'uuid',
          number: 'FAC-2026-001',
          status: 'published',
          issueDate: '2026-01-15',
          dueDate: '2026-02-14',
          totalHT: 1000.0,
          totalTVA: 200.0,
          totalTTC: 1200.0,
          paymentStatus: 'unpaid',
          validatedAt: '2026-01-12T10:30:00.000Z',
          lockedAt: '2026-01-12T11:00:00.000Z',
          publishedAt: '2026-01-12T12:00:00.000Z',
          account: { id: 'uuid', name: 'Compte Principal' },
          client: { id: 'uuid', name: 'Client ABC' },
          createdBy: { id: 'uuid', email: 'user@example.com' },
          validatedBy: { id: 'uuid', email: 'admin@example.com' },
          lockedBy: { id: 'uuid', email: 'admin@example.com' },
          lines: [
            {
              id: 'uuid',
              label: 'Consultation technique',
              quantity: 2,
              unit: 'heure',
              unitPriceHT: 500.0,
              vatRate: 20,
              amountHT: 1000.0,
              amountTVA: 200.0,
              amountTTC: 1200.0,
            },
          ],
        },
        eReportingHistory: [
          {
            id: 'uuid',
            status: 'declared',
            declaredAt: '2026-01-12T12:00:00.000Z',
            declarationId: 'DEC-2026-0112-120000-uuid',
            metadata: '{"siretEmetteur":"12345678901234","siretClient":"98765432109876","numeroFacture":"FAC-2026-001","montantTTC":1200.0}',
          },
        ],
        statusHistory: [
          {
            status: 'draft',
            changedAt: '2026-01-12T10:00:00.000Z',
            changedBy: { id: 'uuid', email: 'user@example.com' },
          },
          {
            status: 'validated',
            changedAt: '2026-01-12T10:30:00.000Z',
            changedBy: { id: 'uuid', email: 'admin@example.com' },
          },
          {
            status: 'locked',
            changedAt: '2026-01-12T11:00:00.000Z',
            changedBy: { id: 'uuid', email: 'admin@example.com' },
          },
          {
            status: 'published',
            changedAt: '2026-01-12T12:00:00.000Z',
            changedBy: undefined,
          },
        ],
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Facture non trouvée',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async findOne(@Param('id') id: string, @Request() req) {
    const companyId = req.user.companyId;
    return this.invoicesService.findOneWithHistory(id, companyId);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Modifier une facture en brouillon',
    description: 'Modifie une facture. Impossible de modifier une facture qui n\'est pas en brouillon (statut = DRAFT).',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de la facture (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Facture modifiée avec succès',
  })
  @ApiResponse({
    status: 404,
    description: 'Facture non trouvée',
  })
  @ApiResponse({
    status: 403,
    description: 'Impossible de modifier une facture qui n\'est pas en brouillon',
  })
  @ApiResponse({
    status: 400,
    description: 'Account, Client ou Article non trouvé dans votre entreprise ou validation échouée',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async update(
    @Param('id') id: string,
    @Body() updateInvoiceDto: UpdateInvoiceDto,
    @Request() req,
  ) {
    const companyId = req.user.companyId;
    return this.invoicesService.update(id, updateInvoiceDto, companyId);
  }

  @Patch(':id/finalize')
  @ApiOperation({
    summary: 'Finaliser une facture (DRAFT → VALIDATED)',
    description: 'Finalise une facture en brouillon en changeant son statut vers VALIDATED. Seules les factures en statut DRAFT peuvent être finalisées.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de la facture à finaliser',
    example: 'uuid',
  })
  @ApiResponse({
    status: 200,
    description: 'Facture finalisée avec succès',
    schema: {
      example: {
        id: 'uuid',
        number: null,
        status: InvoiceStatus.VALIDATED,
        issueDate: '2026-01-15',
        dueDate: '2026-02-14',
        validatedAt: '2026-01-12T10:30:00.000Z',
        validatedById: 'uuid',
        totalHT: 1000.00,
        totalTVA: 200.00,
        totalTTC: 1200.00,
      },
    },
  })
  @ApiResponse({
    status: 403,
    description: 'Facture non en statut DRAFT',
  })
  @ApiResponse({
    status: 404,
    description: 'Facture non trouvée',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async finalize(@Param('id') id: string, @Request() req) {
    const companyId = req.user.companyId;
    const userId = req.user.id;
    return this.invoicesService.finalize(id, companyId, userId);
  }

  @Patch(':id/lock')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Verrouiller une facture validée (VALIDATED → LOCKED)',
    description: 'Verrouille une facture validée en changeant son statut vers LOCKED. Seules les factures en statut VALIDATED peuvent être verrouillées. Admin uniquement.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de la facture à verrouiller',
    example: 'uuid',
  })
  @ApiResponse({
    status: 200,
    description: 'Facture verrouillée avec succès',
    schema: {
      example: {
        id: 'uuid',
        number: null,
        status: InvoiceStatus.LOCKED,
        issueDate: '2026-01-15',
        dueDate: '2026-02-14',
        validatedAt: '2026-01-12T10:30:00.000Z',
        lockedAt: '2026-01-12T11:00:00.000Z',
        lockedById: 'uuid',
        totalHT: 1000.00,
        totalTVA: 200.00,
        totalTTC: 1200.00,
      },
    },
  })
  @ApiResponse({
    status: 403,
    description: 'Facture non en statut VALIDATED ou accès refusé (Admin uniquement)',
  })
  @ApiResponse({
    status: 404,
    description: 'Facture non trouvée',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async lock(@Param('id') id: string, @Request() req) {
    const companyId = req.user.companyId;
    const userId = req.user.id;
    return this.invoicesService.lock(id, companyId, userId);
  }

  @Patch(':id/publish')
  @ApiOperation({
    summary: 'Publier une facture verrouillée (LOCKED → PUBLISHED)',
    description: 'Publie une facture verrouillée en changeant son statut vers PUBLISHED. Génère automatiquement un numéro unique FAC-YYYY-NNN. Seules les factures en statut LOCKED peuvent être publiées. Action irréversible.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de la facture à publier',
    example: 'uuid',
  })
  @ApiResponse({
    status: 200,
    description: 'Facture publiée avec succès',
    schema: {
      example: {
        id: 'uuid',
        number: 'FAC-2026-001',
        status: InvoiceStatus.PUBLISHED,
        issueDate: '2026-01-15',
        dueDate: '2026-02-14',
        publishedAt: '2026-01-12T12:00:00.000Z',
        validatedAt: '2026-01-12T10:30:00.000Z',
        lockedAt: '2026-01-12T11:00:00.000Z',
        totalHT: 1000.00,
        totalTVA: 200.00,
        totalTTC: 1200.00,
      },
    },
  })
  @ApiResponse({
    status: 403,
    description: 'Facture non en statut LOCKED',
  })
  @ApiResponse({
    status: 404,
    description: 'Facture non trouvée',
  })
  @ApiResponse({
    status: 400,
    description: 'Facture déjà publiée (numéro déjà généré)',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async publish(@Param('id') id: string, @Request() req) {
    const companyId = req.user.companyId;
    const userId = req.user.id;
    return this.invoicesService.publish(id, companyId, userId);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Supprimer une facture en brouillon',
    description: 'Supprime une facture. Impossible de supprimer une facture qui n\'est pas en brouillon (statut = DRAFT).',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de la facture (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Facture supprimée avec succès',
    schema: {
      example: {
        message: 'Invoice deleted successfully',
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Facture non trouvée',
  })
  @ApiResponse({
    status: 403,
    description: 'Impossible de supprimer une facture qui n\'est pas en brouillon',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async remove(@Param('id') id: string, @Request() req) {
    const companyId = req.user.companyId;
    await this.invoicesService.remove(id, companyId);
    return { message: 'Invoice deleted successfully' };
  }

  @Patch(':id/payment-status')
  @ApiOperation({
    summary: 'Mettre à jour le statut de paiement d\'une facture publiée',
    description: 'Met à jour le statut de paiement d\'une facture publiée. Seules les factures PUBLISHED peuvent avoir un statut de paiement.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de la facture (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Statut de paiement mis à jour avec succès',
  })
  @ApiResponse({
    status: 404,
    description: 'Facture non trouvée',
  })
  @ApiResponse({
    status: 403,
    description: 'Impossible de mettre à jour le statut de paiement d\'une facture non publiée',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async updatePaymentStatus(
    @Param('id') id: string,
    @Body() updatePaymentStatusDto: UpdatePaymentStatusDto,
    @Request() req,
  ) {
    const companyId = req.user.companyId;
    return this.invoicesService.updatePaymentStatus(id, updatePaymentStatusDto, companyId);
  }

  @Get(':id/pdf')
  @ApiOperation({
    summary: 'Télécharger le PDF Factur-X d\'une facture publiée',
    description: 'Retourne le PDF Factur-X (PDF/A-3 avec XML intégré) d\'une facture publiée. Seules les factures publiées ont un PDF généré.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de la facture (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'PDF Factur-X téléchargé avec succès',
    content: {
      'application/pdf': {
        schema: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Facture non trouvée ou PDF non disponible',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async downloadPDF(@Param('id') id: string, @Request() req, @Res() res: Response) {
    const companyId = req.user.companyId;
    const invoice = await this.invoicesService.findOne(id, companyId);

    if (!invoice.pdfPath) {
      throw new NotFoundException('PDF not available for this invoice. The invoice may not be published yet.');
    }

    try {
      // pdfPath contient maintenant la clé S3 (ex: "pdfs/invoice-123.pdf")
      // Pour la compatibilité avec les anciens PDFs stockés localement, on vérifie le format
      let fileStream: NodeJS.ReadableStream;
      
      if (invoice.pdfPath.startsWith('/uploads/')) {
        // Ancien format: chemin local (pour rétrocompatibilité pendant la migration)
        this.logger.warn(`Tentative de téléchargement depuis le système de fichiers local: ${invoice.pdfPath}`);
        const fs = await import('fs/promises');
        const path = await import('path');
        const filePath = path.join(process.cwd(), invoice.pdfPath);
        
        try {
          await fs.access(filePath);
        } catch (error) {
          throw new NotFoundException('PDF file not found on disk');
        }
        
        const { createReadStream } = await import('fs');
        fileStream = createReadStream(filePath);
      } else {
        // Nouveau format: clé S3
        fileStream = await this.objectStorage.download(invoice.pdfPath);
      }

      const fileName = `facture-${invoice.number || invoice.id}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      
      fileStream.pipe(res);
    } catch (error) {
      this.logger.error(`Erreur lors du téléchargement du PDF: ${error.message}`, error.stack);
      throw new NotFoundException('PDF file not found in storage');
    }
  }
}
