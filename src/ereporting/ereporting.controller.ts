import {
  Controller,
  Get,
  Param,
  Request,
  NotFoundException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { EreportingService } from './ereporting.service';
import { RolesGuard } from '../auth/guards/roles.guard';

@ApiTags('ereporting')
@ApiBearerAuth('JWT-auth')
@Controller('ereporting')
@UseGuards(RolesGuard) // Apply RolesGuard globally to the controller
export class EreportingController {
  constructor(private readonly eReportingService: EreportingService) {}

  @Get('logs')
  @ApiOperation({
    summary: 'Liste des déclarations e-reporting',
    description: 'Retourne la liste de toutes les déclarations e-reporting de votre entreprise (simulation pour MVP).',
  })
  @ApiResponse({
    status: 200,
    description: 'Liste des déclarations e-reporting',
    schema: {
      example: [
        {
          id: 'uuid',
          invoiceId: 'uuid',
          companyId: 'uuid',
          status: 'declared',
          declaredAt: '2026-01-12T00:00:00.000Z',
          declarationId: 'DEC-2026-0112-120000-uuid',
          metadata: '{"siretEmetteur":"12345678901234","siretClient":"98765432109876","numeroFacture":"FAC-2026-001",...}',
          errorMessage: null,
          createdAt: '2026-01-12T00:00:00.000Z',
          updatedAt: '2026-01-12T00:00:00.000Z',
        },
      ],
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async findAll(@Request() req) {
    const companyId = req.user.companyId;
    return this.eReportingService.findAll(companyId);
  }

  @Get('logs/:id')
  @ApiOperation({
    summary: 'Détails d\'une déclaration e-reporting',
    description: 'Retourne les détails d\'une déclaration e-reporting spécifique de votre entreprise.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de la déclaration e-reporting (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Détails de la déclaration e-reporting',
  })
  @ApiResponse({
    status: 404,
    description: 'Déclaration e-reporting non trouvée',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async findOne(@Param('id') id: string, @Request() req) {
    const companyId = req.user.companyId;
    return this.eReportingService.findOne(id, companyId);
  }
}
