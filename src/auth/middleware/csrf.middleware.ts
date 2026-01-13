import {
  Injectable,
  NestMiddleware,
  UnauthorizedException,
} from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import * as crypto from 'crypto';

@Injectable()
export class CsrfMiddleware implements NestMiddleware {
  private readonly CSRF_TOKEN_COOKIE_NAME = 'XSRF-TOKEN';
  private readonly CSRF_TOKEN_HEADER_NAME = 'X-XSRF-TOKEN';

  use(req: Request, res: Response, next: NextFunction) {
    // Désactiver CSRF en mode test
    if (process.env.NODE_ENV === 'test') {
      return next();
    }

    // Routes publiques qui ne nécessitent pas de protection CSRF
    const publicRoutes = ['/auth/login', '/auth/register', '/health', '/', '/api/docs'];
    const isPublicRoute = publicRoutes.some(
      (route) => req.path === route || req.path.startsWith(route),
    );

    // Seulement les méthodes mutantes nécessitent une protection CSRF
    const isMutatingMethod = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(
      req.method,
    );

    if (isPublicRoute || !isMutatingMethod) {
      // Pour les routes GET, on génère un nouveau token si nécessaire
      if (req.method === 'GET' && !req.cookies[this.CSRF_TOKEN_COOKIE_NAME]) {
        const token = this.generateToken();
        res.cookie(this.CSRF_TOKEN_COOKIE_NAME, token, {
          httpOnly: false,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'strict',
          maxAge: 24 * 60 * 60 * 1000, // 24 heures
        });
        req.csrfToken = token;
      }
      return next();
    }

    // Vérification du token CSRF pour les méthodes mutantes
    const cookieToken = req.cookies?.[this.CSRF_TOKEN_COOKIE_NAME] as string | undefined;
    const headerToken = req.headers[this.CSRF_TOKEN_HEADER_NAME.toLowerCase()] as string | undefined;

    if (!cookieToken || !headerToken) {
      throw new UnauthorizedException('CSRF token missing');
    }

    if (cookieToken !== headerToken) {
      throw new UnauthorizedException('Invalid CSRF token');
    }

    next();
  }

  private generateToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }
}
