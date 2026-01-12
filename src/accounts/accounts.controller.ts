import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Request,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { AccountsService } from './accounts.service';
import { CreateAccountDto } from './dto/create-account.dto';
import { UpdateAccountDto } from './dto/update-account.dto';
import { UpdateAccountCustomizationDto } from './dto/update-account-customization.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UseGuards } from '@nestjs/common';
import { UserRole } from '../entities/user.entity';

@ApiTags('accounts')
@ApiBearerAuth('JWT-auth')
@Controller('accounts')
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Créer un nouveau compte client',
    description: 'Crée un nouveau compte client pour votre entreprise. Admin uniquement.',
  })
  @ApiResponse({
    status: 201,
    description: 'Compte créé avec succès',
  })
  @ApiResponse({
    status: 400,
    description: 'Validation échouée',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  @ApiResponse({
    status: 403,
    description: 'Admin uniquement',
  })
  async create(@Body() createAccountDto: CreateAccountDto, @Request() req) {
    const companyId = req.user.companyId;
    return this.accountsService.create(createAccountDto, companyId);
  }

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Liste des comptes clients',
    description: 'Retourne la liste de tous les comptes clients de votre entreprise. Admin uniquement.',
  })
  @ApiResponse({
    status: 200,
    description: 'Liste des comptes clients',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  @ApiResponse({
    status: 403,
    description: 'Admin uniquement',
  })
  async findAll(@Request() req) {
    const companyId = req.user.companyId;
    return this.accountsService.findAll(companyId);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Détails d\'un compte client',
    description: 'Retourne les détails d\'un compte client de votre entreprise. Admin uniquement.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID du compte client (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Détails du compte client',
  })
  @ApiResponse({
    status: 404,
    description: 'Compte non trouvé',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  @ApiResponse({
    status: 403,
    description: 'Admin uniquement',
  })
  async findOne(@Param('id') id: string, @Request() req) {
    const companyId = req.user.companyId;
    return this.accountsService.findOne(id, companyId);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Modifier un compte client',
    description: 'Modifie les informations d\'un compte client. Admin uniquement.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID du compte client (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Compte modifié avec succès',
  })
  @ApiResponse({
    status: 404,
    description: 'Compte non trouvé',
  })
  @ApiResponse({
    status: 400,
    description: 'Validation échouée ou tentative de retirer isDefault du dernier compte',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  @ApiResponse({
    status: 403,
    description: 'Admin uniquement',
  })
  async update(
    @Param('id') id: string,
    @Body() updateAccountDto: UpdateAccountDto,
    @Request() req,
  ) {
    const companyId = req.user.companyId;
    return this.accountsService.update(id, updateAccountDto, companyId);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Supprimer un compte client',
    description: 'Supprime un compte client. Impossible de supprimer le dernier compte par défaut. Admin uniquement.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID du compte client (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Compte supprimé avec succès',
  })
  @ApiResponse({
    status: 404,
    description: 'Compte non trouvé',
  })
  @ApiResponse({
    status: 400,
    description: 'Impossible de supprimer le dernier compte par défaut',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  @ApiResponse({
    status: 403,
    description: 'Admin uniquement',
  })
  async remove(@Param('id') id: string, @Request() req) {
    const companyId = req.user.companyId;
    await this.accountsService.remove(id, companyId);
    return { message: 'Account deleted successfully' };
  }

  @Get(':id/customization')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Obtenir la personnalisation d\'un compte',
    description: 'Retourne la personnalisation (logo, mentions légales) d\'un compte client. Admin uniquement.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID du compte client (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Personnalisation du compte',
    schema: {
      example: {
        id: 'uuid',
        name: 'Compte Principal',
        logoPath: '/uploads/logos/uuid.png',
        headerText: 'SARL Mon Entreprise - Capital social : 10 000 €',
        footerText: 'TVA non applicable, art. 293 B du CGI',
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Compte non trouvé',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  @ApiResponse({
    status: 403,
    description: 'Admin uniquement',
  })
  async getCustomization(@Param('id') id: string, @Request() req) {
    const companyId = req.user.companyId;
    return this.accountsService.getCustomization(id, companyId);
  }

  @Patch(':id/customization')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Mettre à jour la personnalisation d\'un compte',
    description: 'Met à jour les mentions légales (en-tête, pied de page) d\'un compte client. Admin uniquement.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID du compte client (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Personnalisation mise à jour avec succès',
  })
  @ApiResponse({
    status: 404,
    description: 'Compte non trouvé',
  })
  @ApiResponse({
    status: 400,
    description: 'Validation échouée',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  @ApiResponse({
    status: 403,
    description: 'Admin uniquement',
  })
  async updateCustomization(
    @Param('id') id: string,
    @Body() updateCustomizationDto: UpdateAccountCustomizationDto,
    @Request() req,
  ) {
    const companyId = req.user.companyId;
    return this.accountsService.updateCustomization(
      id,
      companyId,
      updateCustomizationDto,
      undefined,
    );
  }

  @Post(':id/customization/logo')
  @Roles(UserRole.ADMIN)
  @UseInterceptors(
    FileInterceptor('logo', {
      storage: diskStorage({
        destination: './uploads/logos',
        filename: (req, file, cb) => {
          // Générer un nom de fichier unique : {accountId}.{ext}
          const accountId = req.params.id;
          const ext = extname(file.originalname);
          const filename = `${accountId}${ext}`;
          cb(null, filename);
        },
      }),
      fileFilter: (req, file, cb) => {
        // Accepter uniquement PNG et JPG
        if (file.mimetype.match(/\/(png|jpeg|jpg)$/)) {
          cb(null, true);
        } else {
          cb(new BadRequestException('Only PNG and JPG images are allowed'), false);
        }
      },
      limits: {
        fileSize: 2 * 1024 * 1024, // 2MB max
      },
    }),
  )
  @ApiOperation({
    summary: 'Uploader un logo pour un compte',
    description: 'Upload un logo pour un compte client (format PNG, JPG, taille max 2MB). Admin uniquement.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        logo: {
          type: 'string',
          format: 'binary',
          description: 'Logo (PNG ou JPG, max 2MB)',
        },
      },
    },
  })
  @ApiParam({
    name: 'id',
    description: 'ID du compte client (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Logo uploadé avec succès',
    schema: {
      example: {
        id: 'uuid',
        name: 'Compte Principal',
        logoPath: '/uploads/logos/uuid.png',
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Format de fichier non supporté ou taille trop grande',
  })
  @ApiResponse({
    status: 404,
    description: 'Compte non trouvé',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  @ApiResponse({
    status: 403,
    description: 'Admin uniquement',
  })
  async uploadLogo(
    @Param('id') id: string,
    @UploadedFile() file: any,
    @Request() req,
  ) {
    if (!file) {
      throw new BadRequestException('Logo file is required');
    }

    const companyId = req.user.companyId;
    const logoPath = `/uploads/logos/${file.filename}`;

    return this.accountsService.updateCustomization(
      id,
      companyId,
      {},
      logoPath,
    );
  }
}
