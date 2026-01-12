import {
  Controller,
  Get,
  Put,
  Body,
  Param,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Delete,
  ParseUUIDPipe,
  Request,
  ForbiddenException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CompaniesService } from './companies.service';
import { UpdateCompanyDto } from './dto/update-company.dto';
import { UserRole } from '../entities/user.entity';

@ApiTags('companies')
@Controller('companies')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Get('my-company')
  @ApiOperation({ summary: 'Récupérer les informations de mon entreprise' })
  @ApiResponse({ status: 200, description: 'Informations de l\'entreprise' })
  async getMyCompany(@Request() req: any) {
    const companyId = req.user.companyId;
    return this.companiesService.findOne(companyId);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Récupérer une entreprise par ID (Admin)' })
  @ApiResponse({ status: 200, description: 'Entreprise trouvée' })
  @ApiResponse({ status: 404, description: 'Entreprise non trouvée' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: any,
  ) {
    // Vérifier que l'utilisateur appartient à cette entreprise
    if (req.user.companyId !== id) {
      throw new ForbiddenException('Vous ne pouvez accéder qu\'à votre propre entreprise');
    }
    return this.companiesService.findOne(id);
  }

  @Put('my-company')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Mettre à jour les informations de mon entreprise' })
  @ApiResponse({ status: 200, description: 'Entreprise mise à jour' })
  async updateMyCompany(
    @Request() req: any,
    @Body() updateCompanyDto: UpdateCompanyDto,
  ) {
    const companyId = req.user.companyId;
    return this.companiesService.update(companyId, updateCompanyDto);
  }

  @Put(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Mettre à jour une entreprise (Admin)' })
  @ApiResponse({ status: 200, description: 'Entreprise mise à jour' })
  @ApiResponse({ status: 404, description: 'Entreprise non trouvée' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateCompanyDto: UpdateCompanyDto,
    @Request() req: any,
  ) {
    // Vérifier que l'utilisateur appartient à cette entreprise
    if (req.user.companyId !== id) {
      throw new ForbiddenException('Vous ne pouvez modifier que votre propre entreprise');
    }
    return this.companiesService.update(id, updateCompanyDto);
  }

  @Put('my-company/logo')
  @Roles(UserRole.ADMIN)
  @UseInterceptors(
    FileInterceptor('logo', {
      storage: diskStorage({
        destination: './uploads/logos',
        filename: (req, file, callback) => {
          const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
          const ext = extname(file.originalname);
          callback(null, `company-logo-${uniqueSuffix}${ext}`);
        },
      }),
      fileFilter: (req, file, callback) => {
        if (!file.mimetype.match(/\/(jpg|jpeg|png|gif|svg\+xml|webp)$/)) {
          return callback(new Error('Seuls les fichiers image sont autorisés'), false);
        }
        callback(null, true);
      },
      limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB
      },
    }),
  )
  @ApiOperation({ summary: 'Mettre à jour le logo de mon entreprise' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        logo: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Logo mis à jour' })
  async updateMyCompanyLogo(
    @Request() req: any,
    @UploadedFile() file: any,
  ) {
    const companyId = req.user.companyId;
    const logoPath = `/uploads/logos/${file.filename}`;
    return this.companiesService.updateLogo(companyId, logoPath);
  }

  @Delete('my-company/logo')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Supprimer le logo de mon entreprise' })
  @ApiResponse({ status: 200, description: 'Logo supprimé' })
  async removeMyCompanyLogo(@Request() req: any) {
    const companyId = req.user.companyId;
    return this.companiesService.removeLogo(companyId);
  }
}
