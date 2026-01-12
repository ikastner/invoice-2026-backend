import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../entities/user.entity';

@ApiTags('users')
@ApiBearerAuth('JWT-auth')
@Controller('users')
@UseGuards(RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Créer un nouvel utilisateur',
    description: 'Crée un nouvel utilisateur dans votre entreprise. Seuls les Admins peuvent créer des utilisateurs.',
  })
  @ApiResponse({
    status: 201,
    description: 'Utilisateur créé avec succès',
    schema: {
      example: {
        id: 'uuid',
        email: 'user@example.com',
        firstName: 'John',
        lastName: 'Doe',
        role: 'user',
        companyId: 'uuid',
        isActive: true,
        createdAt: '2026-01-12T00:00:00.000Z',
        updatedAt: '2026-01-12T00:00:00.000Z',
      },
    },
  })
  @ApiResponse({
    status: 409,
    description: 'Email déjà utilisé',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  @ApiResponse({
    status: 403,
    description: 'Accès refusé (Admin uniquement)',
  })
  async create(@Body() createUserDto: CreateUserDto, @Request() req) {
    const companyId = req.user.companyId;
    return this.usersService.create(createUserDto, companyId);
  }

  @Get()
  @ApiOperation({
    summary: 'Liste des utilisateurs de l\'entreprise',
    description: 'Retourne la liste de tous les utilisateurs de votre entreprise (isolation multi-tenant).',
  })
  @ApiResponse({
    status: 200,
    description: 'Liste des utilisateurs',
    schema: {
      example: [
        {
          id: 'uuid',
          email: 'admin@example.com',
          firstName: 'Admin',
          lastName: 'User',
          role: 'admin',
          companyId: 'uuid',
          isActive: true,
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
    return this.usersService.findAll(companyId);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Détails d\'un utilisateur',
    description: 'Retourne les détails d\'un utilisateur de votre entreprise.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de l\'utilisateur (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Détails de l\'utilisateur',
    schema: {
      example: {
        id: 'uuid',
        email: 'user@example.com',
        firstName: 'John',
        lastName: 'Doe',
        role: 'user',
        companyId: 'uuid',
        isActive: true,
        createdAt: '2026-01-12T00:00:00.000Z',
        updatedAt: '2026-01-12T00:00:00.000Z',
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Utilisateur non trouvé',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async findOne(@Param('id') id: string, @Request() req) {
    const companyId = req.user.companyId;
    return this.usersService.findOne(id, companyId);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Modifier un utilisateur',
    description: 'Modifie les informations d\'un utilisateur. Seuls les Admins peuvent modifier des utilisateurs.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de l\'utilisateur (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Utilisateur modifié avec succès',
  })
  @ApiResponse({
    status: 404,
    description: 'Utilisateur non trouvé',
  })
  @ApiResponse({
    status: 409,
    description: 'Email déjà utilisé',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  @ApiResponse({
    status: 403,
    description: 'Accès refusé (Admin uniquement)',
  })
  async update(
    @Param('id') id: string,
    @Body() updateUserDto: UpdateUserDto,
    @Request() req,
  ) {
    const companyId = req.user.companyId;
    return this.usersService.update(id, updateUserDto, companyId);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Supprimer un utilisateur',
    description: 'Supprime un utilisateur. Seuls les Admins peuvent supprimer des utilisateurs. Impossible de supprimer le dernier Admin de l\'entreprise.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de l\'utilisateur (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Utilisateur supprimé avec succès',
  })
  @ApiResponse({
    status: 404,
    description: 'Utilisateur non trouvé',
  })
  @ApiResponse({
    status: 403,
    description: 'Accès refusé (Admin uniquement) ou impossible de supprimer le dernier Admin',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async remove(@Param('id') id: string, @Request() req) {
    const companyId = req.user.companyId;
    await this.usersService.remove(id, companyId);
    return { message: 'User deleted successfully' };
  }
}
