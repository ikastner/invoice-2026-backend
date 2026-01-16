import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { User, UserRole } from '../entities/user.entity';
import { Company, CompanyStatus } from '../entities/company.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  private readonly refreshSecret: string;

  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Company)
    private companyRepository: Repository<Company>,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {
    // Clé différente pour les refresh tokens
    this.refreshSecret =
      this.configService.get<string>('JWT_REFRESH_SECRET') || '';
    if (!this.refreshSecret) {
      throw new Error('JWT_REFRESH_SECRET is not set');
    }
  }

  async register(registerDto: RegisterDto) {
    // Check if user already exists
    const existingUser = await this.userRepository.findOne({
      where: { email: registerDto.email },
    });

    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(registerDto.password, 10);

    // Create company
    const company = this.companyRepository.create({
      name: registerDto.companyName,
      status: CompanyStatus.ACTIVE,
    });
    const savedCompany = await this.companyRepository.save(company);

    // Create user (first user is ADMIN)
    const user = this.userRepository.create({
      email: registerDto.email,
      password: hashedPassword,
      firstName: registerDto.firstName,
      lastName: registerDto.lastName,
      role: UserRole.ADMIN, // First user is admin
      companyId: savedCompany.id,
      isActive: true,
    });
    const savedUser = await this.userRepository.save(user);

    // Generate JWT tokens
    const payload = {
      sub: savedUser.id,
      email: savedUser.email,
      role: savedUser.role,
      companyId: savedUser.companyId,
    };
    
    // Access token : courte durée (15 min)
    const access_token = this.jwtService.sign(payload, { expiresIn: '15m' });

    // Refresh token : longue durée (7 jours), signé avec une clé différente
    const refresh_token = this.jwtService.sign(payload, {
      secret: this.refreshSecret,
      expiresIn: '7d',
    });

    return {
      access_token,
      refresh_token,
      expires_in: 900, // 15 minutes en secondes
      user: {
        id: savedUser.id,
        email: savedUser.email,
        firstName: savedUser.firstName,
        lastName: savedUser.lastName,
        role: savedUser.role,
        companyId: savedUser.companyId,
      },
    };
  }

  async login(loginDto: LoginDto) {
    // Find user
    const user = await this.userRepository.findOne({
      where: { email: loginDto.email },
      relations: ['company'],
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Check if user is active
    if (!user.isActive) {
      throw new UnauthorizedException('User account is inactive');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Update last login
    user.lastLoginAt = new Date();
    await this.userRepository.save(user);

    // Generate JWT tokens
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
    };
    
    // Access token : courte durée (15 min)
    const access_token = this.jwtService.sign(payload, { expiresIn: '15m' });

    // Refresh token : longue durée (7 jours), signé avec une clé différente
    const refresh_token = this.jwtService.sign(payload, {
      secret: this.refreshSecret,
      expiresIn: '7d',
    });

    return {
      access_token,
      refresh_token,
      expires_in: 900, // 15 minutes en secondes
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        companyId: user.companyId,
      },
    };
  }

  refreshAccessToken(refreshToken: string) {
    try {
      // Vérifier et décoder le refresh token
      const payload = this.jwtService.verify<{
        sub: string;
        email: string;
        role: string;
        companyId: string;
      }>(refreshToken, {
        secret: this.refreshSecret,
      });

      // Générer un nouveau access token
      const newPayload = {
        sub: payload.sub,
        email: payload.email,
        role: payload.role,
        companyId: payload.companyId,
      };

      const access_token = this.jwtService.sign(newPayload, {
        expiresIn: '15m',
      });

      // ROTATION : Générer un nouveau refresh token (l'ancien devient "invalide" car non réutilisable)
      const new_refresh_token = this.jwtService.sign(newPayload, {
        secret: this.refreshSecret,
        expiresIn: '7d',
      });

      return {
        access_token,
        refresh_token: new_refresh_token,
        expires_in: 900,
      };
    } catch {
      throw new UnauthorizedException('Refresh token invalide ou expiré');
    }
  }

  async validateUser(userId: string): Promise<User | null> {
    const user = await this.userRepository.findOne({
      where: { id: userId, isActive: true },
      relations: ['company'],
    });

    return user || null;
  }
}
