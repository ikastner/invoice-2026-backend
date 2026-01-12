import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like, In } from 'typeorm';
import { Article } from '../entities/article.entity';
import { Account } from '../entities/account.entity';
import { CreateArticleDto } from './dto/create-article.dto';
import { UpdateArticleDto } from './dto/update-article.dto';

@Injectable()
export class ArticlesService {
  constructor(
    @InjectRepository(Article)
    private articleRepository: Repository<Article>,
    @InjectRepository(Account)
    private accountRepository: Repository<Account>,
  ) {}

  /**
   * Créer un nouvel article
   * Isolation multi-tenant : L'article est automatiquement associé à la Company de l'utilisateur
   * Vérifie que l'Account appartient à la Company
   */
  async create(createArticleDto: CreateArticleDto, companyId: string): Promise<Article> {
    // Vérifier que l'Account appartient à la Company
    const account = await this.accountRepository.findOne({
      where: { id: createArticleDto.accountId, companyId },
    });

    if (!account) {
      throw new BadRequestException(
        `Account with ID ${createArticleDto.accountId} not found in your company`,
      );
    }

    const article = this.articleRepository.create({
      label: createArticleDto.label,
      description: createArticleDto.description,
      unitPriceHT: createArticleDto.unitPriceHT,
      unit: createArticleDto.unit,
      vatRate: createArticleDto.vatRate,
      accountingCode: createArticleDto.accountingCode,
      accountId: createArticleDto.accountId,
      companyId: companyId,
    });

    return this.articleRepository.save(article);
  }

  /**
   * Liste tous les articles de la Company (isolation multi-tenant)
   * Filtrage optionnel par accountId
   * Recherche optionnelle par libellé ou code TVA
   */
  async findAll(
    companyId: string,
    accountId?: string,
    search?: string,
    vatRate?: number,
  ): Promise<Article[]> {
    const where: any = { companyId };

    if (accountId) {
      where.accountId = accountId;
    }

    if (vatRate !== undefined) {
      where.vatRate = vatRate;
    }

    if (search) {
      // Recherche par libellé
      return this.articleRepository.find({
        where: {
          companyId,
          label: Like(`%${search}%`),
          ...(accountId && { accountId }),
          ...(vatRate !== undefined && { vatRate }),
        },
        relations: ['account'],
        order: { label: 'ASC' },
      });
    }

    return this.articleRepository.find({
      where,
      relations: ['account'],
      order: { label: 'ASC' },
    });
  }

  /**
   * Trouver un article par ID (avec vérification de la Company)
   */
  async findOne(id: string, companyId: string): Promise<Article> {
    const article = await this.articleRepository.findOne({
      where: { id, companyId },
      relations: ['account'],
    });

    if (!article) {
      throw new NotFoundException(`Article with ID ${id} not found in your company`);
    }

    return article;
  }

  /**
   * Mettre à jour un article
   * Isolation multi-tenant : Vérifie que l'article appartient à la même Company
   * Vérifie que l'Account (si modifié) appartient à la Company
   */
  async update(
    id: string,
    updateArticleDto: UpdateArticleDto,
    companyId: string,
  ): Promise<Article> {
    const article = await this.articleRepository.findOne({
      where: { id, companyId },
    });

    if (!article) {
      throw new NotFoundException(`Article with ID ${id} not found in your company`);
    }

    // Si l'accountId est modifié, vérifier qu'il appartient à la Company
    if (updateArticleDto.accountId && updateArticleDto.accountId !== article.accountId) {
      const account = await this.accountRepository.findOne({
        where: { id: updateArticleDto.accountId, companyId },
      });

      if (!account) {
        throw new BadRequestException(
          `Account with ID ${updateArticleDto.accountId} not found in your company`,
        );
      }
    }

    Object.assign(article, updateArticleDto);
    return this.articleRepository.save(article);
  }

  /**
   * Supprimer un article
   * Isolation multi-tenant : Vérifie que l'article appartient à la même Company
   * TODO: Vérifier qu'aucune facture n'est associée (quand le module Invoice sera implémenté)
   */
  async remove(id: string, companyId: string): Promise<void> {
    const article = await this.articleRepository.findOne({
      where: { id, companyId },
    });

    if (!article) {
      throw new NotFoundException(`Article with ID ${id} not found in your company`);
    }

    // TODO: Vérifier qu'aucune facture n'est associée à cet article
    // const invoiceCount = await this.invoiceRepository.count({
    //   where: { invoiceLines: { articleId: id } },
    // });
    // if (invoiceCount > 0) {
    //   throw new BadRequestException(
    //     'Cannot delete article with associated invoices',
    //   );
    // }

    await this.articleRepository.remove(article);
  }
}
