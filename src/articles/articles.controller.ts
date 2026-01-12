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
import { ArticlesService } from './articles.service';
import { CreateArticleDto } from './dto/create-article.dto';
import { UpdateArticleDto } from './dto/update-article.dto';
import { VatRate } from '../entities/article.entity';

@ApiTags('articles')
@ApiBearerAuth('JWT-auth')
@Controller('articles')
export class ArticlesController {
  constructor(private readonly articlesService: ArticlesService) {}

  @Post()
  @ApiOperation({
    summary: 'Créer un nouvel article',
    description: 'Crée un nouvel article dans le référentiel. L\'article est associé à un compte client (Account) et à votre entreprise.',
  })
  @ApiResponse({
    status: 201,
    description: 'Article créé avec succès',
    schema: {
      example: {
        id: 'uuid',
        label: 'Consultation heure',
        description: 'Consultation technique pour projets web',
        unitPriceHT: 150.0,
        unit: 'heure',
        vatRate: 20,
        accountingCode: '706000',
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
    status: 400,
    description: 'Account non trouvé dans votre entreprise ou validation échouée',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async create(@Body() createArticleDto: CreateArticleDto, @Request() req) {
    const companyId = req.user.companyId;
    return this.articlesService.create(createArticleDto, companyId);
  }

  @Get()
  @ApiOperation({
    summary: 'Liste des articles',
    description: 'Retourne la liste de tous les articles de votre entreprise. Filtrage optionnel par compte client (accountId) et taux TVA (vatRate), et recherche par libellé.',
  })
  @ApiQuery({
    name: 'accountId',
    description: 'ID du compte client (Account) pour filtrer',
    required: false,
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiQuery({
    name: 'search',
    description: 'Recherche par libellé',
    required: false,
    example: 'Consultation',
  })
  @ApiQuery({
    name: 'vatRate',
    description: 'Filtrage par taux TVA (0, 2.1, 5.5, 10, 20)',
    required: false,
    example: 20,
    type: Number,
  })
  @ApiResponse({
    status: 200,
    description: 'Liste des articles',
    schema: {
      example: [
        {
          id: 'uuid',
          label: 'Consultation heure',
          description: 'Consultation technique',
          unitPriceHT: 150.0,
          unit: 'heure',
          vatRate: 20,
          accountingCode: '706000',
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
    @Query('vatRate') vatRate: string,
    @Request() req,
  ) {
    const companyId = req.user.companyId;
    const vatRateNumber = vatRate ? parseFloat(vatRate) : undefined;
    return this.articlesService.findAll(companyId, accountId, search, vatRateNumber);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Détails d\'un article',
    description: 'Retourne les détails d\'un article de votre entreprise.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de l\'article (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Détails de l\'article',
    schema: {
      example: {
        id: 'uuid',
        label: 'Consultation heure',
        description: 'Consultation technique pour projets web',
        unitPriceHT: 150.0,
        unit: 'heure',
        vatRate: 20,
        accountingCode: '706000',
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
    description: 'Article non trouvé',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async findOne(@Param('id') id: string, @Request() req) {
    const companyId = req.user.companyId;
    return this.articlesService.findOne(id, companyId);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Modifier un article',
    description: 'Modifie les informations d\'un article.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de l\'article (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Article modifié avec succès',
  })
  @ApiResponse({
    status: 404,
    description: 'Article non trouvé',
  })
  @ApiResponse({
    status: 400,
    description: 'Account non trouvé dans votre entreprise ou validation échouée',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async update(
    @Param('id') id: string,
    @Body() updateArticleDto: UpdateArticleDto,
    @Request() req,
  ) {
    const companyId = req.user.companyId;
    return this.articlesService.update(id, updateArticleDto, companyId);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Supprimer un article',
    description: 'Supprime un article du référentiel. Impossible de supprimer un article associé à des factures.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de l\'article (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Article supprimé avec succès',
    schema: {
      example: {
        message: 'Article deleted successfully',
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Article non trouvé',
  })
  @ApiResponse({
    status: 400,
    description: 'Article associé à des factures (quand le module Invoice sera implémenté)',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async remove(@Param('id') id: string, @Request() req) {
    const companyId = req.user.companyId;
    await this.articlesService.remove(id, companyId);
    return { message: 'Article deleted successfully' };
  }
}
