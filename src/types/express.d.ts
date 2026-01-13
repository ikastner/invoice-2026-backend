import type { UserRole } from '../entities/user.entity';

declare global {
  namespace Express {
    // Utilisé par Passport pour typer req.user
    interface User {
      userId: string; // UUID dans invoice-2026-backend
      email: string;
      role: UserRole;
      companyId: string; // UUID dans invoice-2026-backend
    }

    interface Request {
      csrfToken?: string;
      user?: User;
    }
  }
}

export {};
