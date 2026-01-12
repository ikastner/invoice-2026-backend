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
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { ClientsService } from './clients.service';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';

@ApiTags('clients')
@ApiBearerAuth('JWT-auth')
@Controller('clients')
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Post()
  @ApiOperation({
    summary: 'Créer un nouveau client',
    description: 'Crée un nouveau client dans le référentiel. Le client est associé à un compte client (Account) et à votre entreprise.',
  })
  @ApiResponse({
    status: 201,
    description: 'Client créé avec succès',
    schema: {
      example: {
        id: 'uuid',
        name: 'ACME Corporation',
        address: '123 Rue de la République',
        postalCode: '75001',
        city: 'Paris',
        country: 'France',
        siret: '12345678901234',
        email: 'contact@acme.com',
        phone: '+33 1 23 45 67 89',
        paymentDelay: 30,
        paymentTerms: '30 jours net, virement bancaire',
        accountId: 'uuid',
        companyId: 'uuid',
        createdAt: '2026-01-12T00:00:00.000Z',
        updatedAt: '2026-01-12T00:00:00.000Z',
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Account non trouvé dans votre entreprise',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async create(@Body() createClientDto: CreateClientDto, @Request() req) {
    const companyId = req.user.companyId;
    return this.clientsService.create(createClientDto, companyId);
  }

  @Get()
  @ApiOperation({
    summary: 'Liste des clients',
    description: 'Retourne la liste de tous les clients de votre entreprise. Filtrage optionnel par compte client (accountId) et recherche par nom ou SIRET.',
  })
  @ApiQuery({
    name: 'accountId',
    description: 'ID du compte client (Account) pour filtrer',
    required: false,
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiQuery({
    name: 'search',
    description: 'Recherche par nom ou SIRET',
    required: false,
    example: 'ACME',
  })
  @ApiResponse({
    status: 200,
    description: 'Liste des clients',
    schema: {
      example: [
        {
          id: 'uuid',
          name: 'ACME Corporation',
          address: '123 Rue de la République',
          postalCode: '75001',
          city: 'Paris',
          country: 'France',
          siret: '12345678901234',
          email: 'contact@acme.com',
          phone: '+33 1 23 45 67 89',
          paymentDelay: 30,
          paymentTerms: '30 jours net',
          accountId: 'uuid',
          companyId: 'uuid',
          account: {
            id: 'uuid',
            name: 'Compte Principal',
            isDefault: true,
          },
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
  async findAll(
    @Query('accountId') accountId: string,
    @Query('search') search: string,
    @Request() req,
  ) {
    const companyId = req.user.companyId;
    return this.clientsService.findAll(companyId, accountId, search);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Détails d\'un client',
    description: 'Retourne les détails d\'un client de votre entreprise.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID du client (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Détails du client',
    schema: {
      example: {
        id: 'uuid',
        name: 'ACME Corporation',
        address: '123 Rue de la République',
        postalCode: '75001',
        city: 'Paris',
        country: 'France',
        siret: '12345678901234',
        email: 'contact@acme.com',
        phone: '+33 1 23 45 67 89',
        paymentDelay: 30,
        paymentTerms: '30 jours net',
        accountId: 'uuid',
        companyId: 'uuid',
        account: {
          id: 'uuid',
          name: 'Compte Principal',
          isDefault: true,
        },
        createdAt: '2026-01-12T00:00:00.000Z',
        updatedAt: '2026-01-12T00:00:00.000Z',
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Client non trouvé',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async findOne(@Param('id') id: string, @Request() req) {
    const companyId = req.user.companyId;
    return this.clientsService.findOne(id, companyId);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Modifier un client',
    description: 'Modifie les informations d\'un client.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID du client (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Client modifié avec succès',
  })
  @ApiResponse({
    status: 404,
    description: 'Client non trouvé',
  })
  @ApiResponse({
    status: 400,
    description: 'Account non trouvé dans votre entreprise',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async update(
    @Param('id') id: string,
    @Body() updateClientDto: UpdateClientDto,
    @Request() req,
  ) {
    const companyId = req.user.companyId;
    return this.clientsService.update(id, updateClientDto, companyId);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Supprimer un client',
    description: 'Supprime un client du référentiel. Impossible de supprimer un client associé à des factures.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID du client (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Client supprimé avec succès',
    schema: {
      example: {
        message: 'Client deleted successfully',
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Client non trouvé',
  })
  @ApiResponse({
    status: 400,
    description: 'Client associé à des factures (quand le module Invoice sera implémenté)',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async remove(@Param('id') id: string, @Request() req) {
    const companyId = req.user.companyId;
    await this.clientsService.remove(id, companyId);
    return { message: 'Client deleted successfully' };
  }
}
