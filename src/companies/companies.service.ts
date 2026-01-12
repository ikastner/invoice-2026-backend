import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Company } from '../entities/company.entity';
import { UpdateCompanyDto } from './dto/update-company.dto';

@Injectable()
export class CompaniesService {
  constructor(
    @InjectRepository(Company)
    private readonly companyRepository: Repository<Company>,
  ) {}

  /**
   * Récupère une entreprise par son ID
   */
  async findOne(id: string): Promise<Company> {
    const company = await this.companyRepository.findOne({
      where: { id },
    });

    if (!company) {
      throw new NotFoundException(`Company with ID ${id} not found`);
    }

    return company;
  }

  /**
   * Met à jour les informations d'une entreprise
   */
  async update(
    id: string,
    updateCompanyDto: UpdateCompanyDto,
    logoPath?: string,
  ): Promise<Company> {
    const company = await this.findOne(id);

    // Mettre à jour les champs
    Object.assign(company, updateCompanyDto);

    // Mettre à jour le logo si fourni
    if (logoPath) {
      company.logoPath = logoPath;
    }

    return this.companyRepository.save(company);
  }

  /**
   * Met à jour uniquement le logo de l'entreprise
   */
  async updateLogo(id: string, logoPath: string): Promise<Company> {
    const company = await this.findOne(id);
    company.logoPath = logoPath;
    return this.companyRepository.save(company);
  }

  /**
   * Supprime le logo de l'entreprise
   */
  async removeLogo(id: string): Promise<Company> {
    const company = await this.findOne(id);
    company.logoPath = null;
    return this.companyRepository.save(company);
  }
}
