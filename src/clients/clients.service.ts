import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like } from 'typeorm';
import { Client } from '../entities/client.entity';
import { Account } from '../entities/account.entity';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';

@Injectable()
export class ClientsService {
  constructor(
    @InjectRepository(Client)
    private clientRepository: Repository<Client>,
    @InjectRepository(Account)
    private accountRepository: Repository<Account>,
  ) {}

  /**
   * Créer un nouveau client
   * Isolation multi-tenant : Le client est automatiquement associé à la Company de l'utilisateur
   * Vérifie que l'Account appartient à la Company
   */
  async create(createClientDto: CreateClientDto, companyId: string): Promise<Client> {
    // Vérifier que l'Account appartient à la Company
    const account = await this.accountRepository.findOne({
      where: { id: createClientDto.accountId, companyId },
    });

    if (!account) {
      throw new BadRequestException(
        `Account with ID ${createClientDto.accountId} not found in your company`,
      );
    }

    const client = this.clientRepository.create({
      name: createClientDto.name,
      address: createClientDto.address,
      postalCode: createClientDto.postalCode,
      city: createClientDto.city,
      country: createClientDto.country,
      siret: createClientDto.siret,
      email: createClientDto.email,
      phone: createClientDto.phone,
      paymentDelay: createClientDto.paymentDelay,
      paymentTerms: createClientDto.paymentTerms,
      accountId: createClientDto.accountId,
      companyId: companyId,
    });

    return this.clientRepository.save(client);
  }

  /**
   * Liste tous les clients de la Company (isolation multi-tenant)
   * Filtrage optionnel par accountId
   * Recherche optionnelle par nom ou SIRET
   */
  async findAll(
    companyId: string,
    accountId?: string,
    search?: string,
  ): Promise<Client[]> {
    const where: any = { companyId };

    if (accountId) {
      where.accountId = accountId;
    }

    if (search) {
      // Recherche par nom ou SIRET
      return this.clientRepository.find({
        where: [
          { companyId, name: Like(`%${search}%`), ...(accountId && { accountId }) },
          { companyId, siret: Like(`%${search}%`), ...(accountId && { accountId }) },
        ],
        relations: ['account'],
        order: { name: 'ASC' },
      });
    }

    return this.clientRepository.find({
      where,
      relations: ['account'],
      order: { name: 'ASC' },
    });
  }

  /**
   * Trouver un client par ID (avec vérification de la Company)
   */
  async findOne(id: string, companyId: string): Promise<Client> {
    const client = await this.clientRepository.findOne({
      where: { id, companyId },
      relations: ['account'],
    });

    if (!client) {
      throw new NotFoundException(`Client with ID ${id} not found in your company`);
    }

    return client;
  }

  /**
   * Mettre à jour un client
   * Isolation multi-tenant : Vérifie que le client appartient à la même Company
   * Vérifie que l'Account (si modifié) appartient à la Company
   */
  async update(
    id: string,
    updateClientDto: UpdateClientDto,
    companyId: string,
  ): Promise<Client> {
    const client = await this.clientRepository.findOne({
      where: { id, companyId },
    });

    if (!client) {
      throw new NotFoundException(`Client with ID ${id} not found in your company`);
    }

    // Si l'accountId est modifié, vérifier qu'il appartient à la Company
    if (updateClientDto.accountId && updateClientDto.accountId !== client.accountId) {
      const account = await this.accountRepository.findOne({
        where: { id: updateClientDto.accountId, companyId },
      });

      if (!account) {
        throw new BadRequestException(
          `Account with ID ${updateClientDto.accountId} not found in your company`,
        );
      }
    }

    Object.assign(client, updateClientDto);
    return this.clientRepository.save(client);
  }

  /**
   * Supprimer un client
   * Isolation multi-tenant : Vérifie que le client appartient à la même Company
   * TODO: Vérifier qu'aucune facture n'est associée (quand le module Invoice sera implémenté)
   */
  async remove(id: string, companyId: string): Promise<void> {
    const client = await this.clientRepository.findOne({
      where: { id, companyId },
    });

    if (!client) {
      throw new NotFoundException(`Client with ID ${id} not found in your company`);
    }

    // TODO: Vérifier qu'aucune facture n'est associée à ce client
    // const invoiceCount = await this.invoiceRepository.count({
    //   where: { clientId: id },
    // });
    // if (invoiceCount > 0) {
    //   throw new BadRequestException(
    //     'Cannot delete client with associated invoices',
    //   );
    // }

    await this.clientRepository.remove(client);
  }
}
