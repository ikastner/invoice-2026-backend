import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User, UserRole } from '../entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

  /**
   * Créer un nouvel utilisateur (Admin uniquement)
   * Isolation multi-tenant : L'utilisateur est automatiquement associé à la Company de l'Admin
   */
  async create(createUserDto: CreateUserDto, companyId: string): Promise<User> {
    // Vérifier si l'email existe déjà (globalement)
    const existingUser = await this.userRepository.findOne({
      where: { email: createUserDto.email },
    });

    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    // Hash du mot de passe
    const hashedPassword = await bcrypt.hash(createUserDto.password, 10);

    // Créer l'utilisateur avec la Company de l'Admin
    const user = this.userRepository.create({
      email: createUserDto.email,
      password: hashedPassword,
      firstName: createUserDto.firstName,
      lastName: createUserDto.lastName,
      role: createUserDto.role || UserRole.USER,
      companyId: companyId,
      isActive: true,
    });

    const savedUser = await this.userRepository.save(user);

    // Retourner sans le password
    const { password, ...result } = savedUser;
    return result as User;
  }

  /**
   * Liste tous les utilisateurs de la Company (isolation multi-tenant)
   */
  async findAll(companyId: string): Promise<User[]> {
    const users = await this.userRepository.find({
      where: { companyId },
      select: ['id', 'email', 'firstName', 'lastName', 'role', 'companyId', 'isActive', 'createdAt', 'updatedAt', 'lastLoginAt'],
    });

    return users;
  }

  /**
   * Trouver un utilisateur par ID (avec vérification de la Company)
   */
  async findOne(id: string, companyId: string): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { id, companyId },
      select: ['id', 'email', 'firstName', 'lastName', 'role', 'companyId', 'isActive', 'createdAt', 'updatedAt', 'lastLoginAt'],
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found in your company`);
    }

    return user;
  }

  /**
   * Mettre à jour un utilisateur (Admin uniquement)
   * Isolation multi-tenant : Vérifie que l'utilisateur appartient à la même Company
   */
  async update(
    id: string,
    updateUserDto: UpdateUserDto,
    companyId: string,
  ): Promise<User> {
    // Vérifier que l'utilisateur existe et appartient à la Company
    const user = await this.userRepository.findOne({
      where: { id, companyId },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found in your company`);
    }

    // Si l'email est modifié, vérifier qu'il n'existe pas déjà
    if (updateUserDto.email && updateUserDto.email !== user.email) {
      const existingUser = await this.userRepository.findOne({
        where: { email: updateUserDto.email },
      });

      if (existingUser) {
        throw new ConflictException('User with this email already exists');
      }
    }

    // Mettre à jour l'utilisateur
    Object.assign(user, updateUserDto);

    const updatedUser = await this.userRepository.save(user);

    // Retourner sans le password
    const { password, ...result } = updatedUser;
    return result as User;
  }

  /**
   * Supprimer un utilisateur (Admin uniquement)
   * Isolation multi-tenant : Vérifie que l'utilisateur appartient à la même Company
   */
  async remove(id: string, companyId: string): Promise<void> {
    const user = await this.userRepository.findOne({
      where: { id, companyId },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found in your company`);
    }

    // Empêcher la suppression du dernier Admin de la Company
    if (user.role === UserRole.ADMIN) {
      const adminCount = await this.userRepository.count({
        where: { companyId, role: UserRole.ADMIN },
      });

      if (adminCount === 1) {
        throw new ForbiddenException('Cannot delete the last admin user of the company');
      }
    }

    await this.userRepository.remove(user);
  }
}
