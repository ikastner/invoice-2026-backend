import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Account } from '../entities/account.entity';
import { CreateAccountDto } from './dto/create-account.dto';
import { UpdateAccountDto } from './dto/update-account.dto';

@Injectable()
export class AccountsService {
  constructor(
    @InjectRepository(Account)
    private accountRepository: Repository<Account>,
  ) {}

  /**
   * Créer un nouveau compte client (Admin uniquement)
   * Isolation multi-tenant : Le compte est automatiquement associé à la Company de l'Admin
   * Gestion isDefault : Si isDefault = true, tous les autres comptes de la Company passent à false
   */
  async create(createAccountDto: CreateAccountDto, companyId: string): Promise<Account> {
    // Si isDefault = true, s'assurer qu'un seul compte par défaut existe
    if (createAccountDto.isDefault) {
      await this.accountRepository.update(
        { companyId, isDefault: true },
        { isDefault: false },
      );
    } else {
      // Si aucun compte par défaut n'existe, créer celui-ci comme défaut
      const defaultCount = await this.accountRepository.count({
        where: { companyId, isDefault: true },
      });

      if (defaultCount === 0) {
        createAccountDto.isDefault = true;
      }
    }

    const account = this.accountRepository.create({
      name: createAccountDto.name,
      description: createAccountDto.description,
      isDefault: createAccountDto.isDefault || false,
      companyId: companyId,
      // Informations bancaires
      bankName: createAccountDto.bankName,
      iban: createAccountDto.iban,
      bic: createAccountDto.bic,
      // Textes personnalisables
      headerText: createAccountDto.headerText,
      footerText: createAccountDto.footerText,
      paymentTermsText: createAccountDto.paymentTermsText,
      penaltyText: createAccountDto.penaltyText,
    });

    return this.accountRepository.save(account);
  }

  /**
   * Liste tous les comptes de la Company (isolation multi-tenant)
   */
  async findAll(companyId: string): Promise<Account[]> {
    return this.accountRepository.find({
      where: { companyId },
      order: { isDefault: 'DESC', createdAt: 'ASC' }, // Compte par défaut en premier
    });
  }

  /**
   * Trouver un compte par ID (avec vérification de la Company)
   */
  async findOne(id: string, companyId: string): Promise<Account> {
    const account = await this.accountRepository.findOne({
      where: { id, companyId },
    });

    if (!account) {
      throw new NotFoundException(`Account with ID ${id} not found in your company`);
    }

    return account;
  }

  /**
   * Mettre à jour un compte (Admin uniquement)
   * Isolation multi-tenant : Vérifie que le compte appartient à la même Company
   * Gestion isDefault : Si isDefault = true, tous les autres comptes de la Company passent à false
   */
  async update(
    id: string,
    updateAccountDto: UpdateAccountDto,
    companyId: string,
  ): Promise<Account> {
    const account = await this.accountRepository.findOne({
      where: { id, companyId },
    });

    if (!account) {
      throw new NotFoundException(`Account with ID ${id} not found in your company`);
    }

    // Si on passe isDefault à true, mettre tous les autres à false
    if (updateAccountDto.isDefault === true && !account.isDefault) {
      await this.accountRepository.update(
        { companyId, isDefault: true },
        { isDefault: false },
      );
    }

    // Si on passe isDefault à false, vérifier qu'on ne supprime pas le dernier compte par défaut
    if (updateAccountDto.isDefault === false && account.isDefault) {
      const defaultCount = await this.accountRepository.count({
        where: { companyId, isDefault: true },
      });

      if (defaultCount === 1) {
        throw new BadRequestException(
          'Cannot unset the last default account. At least one account must be set as default.',
        );
      }
    }

    Object.assign(account, updateAccountDto);
    return this.accountRepository.save(account);
  }

  /**
   * Supprimer un compte (Admin uniquement)
   * Isolation multi-tenant : Vérifie que le compte appartient à la même Company
   * Protection : Impossible de supprimer le dernier compte par défaut
   */
  async remove(id: string, companyId: string): Promise<void> {
    const account = await this.accountRepository.findOne({
      where: { id, companyId },
    });

    if (!account) {
      throw new NotFoundException(`Account with ID ${id} not found in your company`);
    }

    // Empêcher la suppression du dernier compte par défaut
    if (account.isDefault) {
      const defaultCount = await this.accountRepository.count({
        where: { companyId, isDefault: true },
      });

      if (defaultCount === 1) {
        throw new BadRequestException(
          'Cannot delete the last default account. At least one account must exist.',
        );
      }
    }

    await this.accountRepository.remove(account);

    // Si le compte supprimé était par défaut, définir un autre compte comme défaut
    if (account.isDefault) {
      const firstAccount = await this.accountRepository.findOne({
        where: { companyId },
        order: { createdAt: 'ASC' },
      });

      if (firstAccount) {
        firstAccount.isDefault = true;
        await this.accountRepository.save(firstAccount);
      }
    }
  }

  /**
   * Mettre à jour la personnalisation d'un compte (logo, mentions légales, infos bancaires)
   * Isolation multi-tenant : Vérifie que le compte appartient à la Company
   */
  async updateCustomization(
    id: string,
    companyId: string,
    updateCustomizationDto: any,
    logoPath?: string,
  ): Promise<Account> {
    const account = await this.accountRepository.findOne({
      where: { id, companyId },
    });

    if (!account) {
      throw new NotFoundException(`Account with ID ${id} not found in your company`);
    }

    // Mettre à jour les champs de personnalisation
    if (updateCustomizationDto.headerText !== undefined) {
      account.headerText = updateCustomizationDto.headerText;
    }

    if (updateCustomizationDto.footerText !== undefined) {
      account.footerText = updateCustomizationDto.footerText;
    }

    // Informations bancaires
    if (updateCustomizationDto.bankName !== undefined) {
      account.bankName = updateCustomizationDto.bankName;
    }

    if (updateCustomizationDto.iban !== undefined) {
      account.iban = updateCustomizationDto.iban;
    }

    if (updateCustomizationDto.bic !== undefined) {
      account.bic = updateCustomizationDto.bic;
    }

    // Textes personnalisables
    if (updateCustomizationDto.paymentTermsText !== undefined) {
      account.paymentTermsText = updateCustomizationDto.paymentTermsText;
    }

    if (updateCustomizationDto.penaltyText !== undefined) {
      account.penaltyText = updateCustomizationDto.penaltyText;
    }

    if (logoPath) {
      account.logoPath = logoPath;
    }

    return this.accountRepository.save(account);
  }

  /**
   * Obtenir la personnalisation d'un compte
   * Isolation multi-tenant : Vérifie que le compte appartient à la Company
   */
  async getCustomization(id: string, companyId: string): Promise<Account> {
    const account = await this.accountRepository.findOne({
      where: { id, companyId },
      select: [
        'id',
        'name',
        'logoPath',
        'headerText',
        'footerText',
        'bankName',
        'iban',
        'bic',
        'paymentTermsText',
        'penaltyText',
      ],
    });

    if (!account) {
      throw new NotFoundException(`Account with ID ${id} not found in your company`);
    }

    return account;
  }
}
