import { Controller, Get, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AppService } from './app.service';
import { Public } from './auth/decorators/public.decorator';

@ApiTags('app')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Hello World', description: 'Route de test basique' })
  getHello(): string {
    return this.appService.getHello();
  }

  @Public()
  @Get('info')
  @ApiOperation({ 
    summary: 'Informations de l\'API',
    description: 'Retourne les informations de l\'API (nom, version, statut, timestamp)'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Informations de l\'API',
    schema: {
      example: {
        name: 'Invoice-2026 API',
        version: '1.0.0',
        status: 'running',
        timestamp: '2026-01-12T00:00:00.000Z'
      }
    }
  })
  getInfo() {
    return {
      name: 'Invoice-2026 API',
      version: '1.0.0',
      status: 'running',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('profile')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ 
    summary: 'Profil utilisateur',
    description: 'Retourne les informations de l\'utilisateur connecté (nécessite JWT)'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Profil utilisateur',
    schema: {
      example: {
        id: 'uuid',
        email: 'user@example.com',
        firstName: 'John',
        lastName: 'Doe',
        role: 'admin',
        companyId: 'uuid'
      }
    }
  })
  @ApiResponse({ 
    status: 401, 
    description: 'Non authentifié',
  })
  getProfile(@Request() req) {
    return req.user;
  }

  @Get('dashboard/stats')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ 
    summary: 'Statistiques du dashboard',
    description: 'Retourne les statistiques du dashboard (factures du mois, CA total, en attente, erreurs e-reporting)'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Statistiques du dashboard',
    schema: {
      example: {
        monthlyInvoicesCount: 15,
        totalRevenue: 12500.50,
        pendingInvoicesCount: 3,
        eReportingErrorsCount: 0
      }
    }
  })
  @ApiResponse({ 
    status: 401, 
    description: 'Non authentifié',
  })
  async getDashboardStats(@Request() req) {
    const companyId = req.user.companyId;
    return this.appService.getDashboardStats(companyId);
  }
}
