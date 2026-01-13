import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module';
import { AccountsService } from './accounts.service';
import { CompaniesService } from '../companies/companies.service';
import { UsersService } from '../users/users.service';
import { Account } from '../entities/account.entity';
import { Company, CompanyStatus } from '../entities/company.entity';
import { User, UserRole } from '../entities/user.entity';

describe('AccountsService (Integration)', () => {
  let accountsService: AccountsService;
  let companiesService: CompaniesService;
  let usersService: UsersService;
  let dataSource: DataSource;
  let app: TestingModule;
  let testCompany: Company;
  let testUser: User;

  beforeAll(async () => {
    app = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    accountsService = app.get<AccountsService>(AccountsService);
    companiesService = app.get<CompaniesService>(CompaniesService);
    usersService = app.get<UsersService>(UsersService);
    dataSource = app.get<DataSource>(DataSource);

    await app.init();
  });

  // Nettoyer et recréer les données de test avant chaque test
  beforeEach(async () => {
    // Nettoyer les tables dans l'ordre correct (à cause des foreign keys)
    await dataSource.query('SET FOREIGN_KEY_CHECKS = 0');
    await dataSource.query('DELETE FROM invoice_lines');
    await dataSource.query('DELETE FROM invoices');
    await dataSource.query('DELETE FROM invoice_sequences');
    await dataSource.query('DELETE FROM clients');
    await dataSource.query('DELETE FROM articles');
    await dataSource.query('DELETE FROM accounts');
    await dataSource.query('DELETE FROM users');
    await dataSource.query('DELETE FROM companies');
    await dataSource.query('SET FOREIGN_KEY_CHECKS = 1');

    // Créer une Company de test
    const companyRepo = dataSource.getRepository(Company);
    testCompany = companyRepo.create({
      name: 'Test Company',
      siret: '12345678901234',
      address: '123 Test Street',
      postalCode: '75001',
      city: 'Paris',
      country: 'France',
      status: CompanyStatus.ACTIVE,
    });
    testCompany = await companyRepo.save(testCompany);

    // Créer un User de test
    testUser = await usersService.create(
      {
        email: 'test@example.com',
        password: 'TestPassword123!',
        firstName: 'Test',
        lastName: 'User',
        role: UserRole.ADMIN,
      },
      testCompany.id,
    );
  });

  afterAll(async () => {
    await app.close();
  });

  describe('create', () => {
    it('devrait créer un compte avec isDefault=true et définir les autres à false', async () => {
      // Créer un premier compte par défaut
      const account1 = await accountsService.create(
        {
          name: 'Compte 1',
          description: 'Premier compte',
          isDefault: true,
        },
        testCompany.id,
      );

      expect(account1.isDefault).toBe(true);

      // Créer un deuxième compte par défaut
      const account2 = await accountsService.create(
        {
          name: 'Compte 2',
          description: 'Deuxième compte',
          isDefault: true,
        },
        testCompany.id,
      );

      // Vérifier que le premier compte n'est plus par défaut
      const updatedAccount1 = await accountsService.findOne(
        account1.id,
        testCompany.id,
      );
      expect(updatedAccount1.isDefault).toBe(false);
      expect(account2.isDefault).toBe(true);
    });

    it('devrait créer un compte par défaut automatiquement si c\'est le premier compte', async () => {
      // Le premier compte créé devient automatiquement par défaut
      const account = await accountsService.create(
        {
          name: 'Compte Test',
          description: 'Compte de test',
          isDefault: false,
        },
        testCompany.id,
      );

      // Le service force isDefault=true si c'est le premier compte
      expect(account.isDefault).toBe(true);
    });
  });

  describe('findAll', () => {
    it('devrait retourner tous les comptes de la company', async () => {
      // Créer plusieurs comptes
      await accountsService.create(
        {
          name: 'Compte 1',
          description: 'Premier compte',
        },
        testCompany.id,
      );

      await accountsService.create(
        {
          name: 'Compte 2',
          description: 'Deuxième compte',
        },
        testCompany.id,
      );

      const accounts = await accountsService.findAll(testCompany.id);

      expect(accounts).toHaveLength(2);
    });
  });

  describe('findOne', () => {
    it('devrait retourner un compte existant', async () => {
      const account = await accountsService.create(
        {
          name: 'Compte Test',
          description: 'Compte de test',
        },
        testCompany.id,
      );

      const found = await accountsService.findOne(account.id, testCompany.id);

      expect(found).toBeDefined();
      expect(found.id).toBe(account.id);
      expect(found.name).toBe('Compte Test');
    });

    it('devrait lever une erreur si le compte n\'existe pas', async () => {
      await expect(
        accountsService.findOne(
          '00000000-0000-0000-0000-000000000000',
          testCompany.id,
        ),
      ).rejects.toThrow();
    });
  });

  describe('update', () => {
    it('devrait mettre à jour un compte', async () => {
      const account = await accountsService.create(
        {
          name: 'Compte Test',
          description: 'Compte de test',
        },
        testCompany.id,
      );

      const updated = await accountsService.update(
        account.id,
        { name: 'Compte Mis à Jour' },
        testCompany.id,
      );

      expect(updated.name).toBe('Compte Mis à Jour');
    });

    it('devrait gérer isDefault lors de la mise à jour', async () => {
      // Créer deux comptes
      const account1 = await accountsService.create(
        {
          name: 'Compte 1',
          description: 'Premier compte',
          isDefault: true,
        },
        testCompany.id,
      );

      const account2 = await accountsService.create(
        {
          name: 'Compte 2',
          description: 'Deuxième compte',
          isDefault: false,
        },
        testCompany.id,
      );

      // Mettre à jour account2 pour le rendre par défaut
      await accountsService.update(
        account2.id,
        { isDefault: true },
        testCompany.id,
      );

      // Vérifier que account1 n'est plus par défaut
      const updatedAccount1 = await accountsService.findOne(
        account1.id,
        testCompany.id,
      );
      expect(updatedAccount1.isDefault).toBe(false);

      // Vérifier que account2 est maintenant par défaut
      const updatedAccount2 = await accountsService.findOne(
        account2.id,
        testCompany.id,
      );
      expect(updatedAccount2.isDefault).toBe(true);
    });
  });

  describe('remove', () => {
    it('devrait supprimer un compte non-défaut', async () => {
      // Créer deux comptes (le premier sera par défaut)
      const account1 = await accountsService.create(
        {
          name: 'Compte 1',
          description: 'Premier compte',
        },
        testCompany.id,
      );

      const account2 = await accountsService.create(
        {
          name: 'Compte 2',
          description: 'Deuxième compte',
          isDefault: true, // Rendre account2 par défaut (account1 devient false)
        },
        testCompany.id,
      );

      // Supprimer account1 (non-défaut)
      await accountsService.remove(account1.id, testCompany.id);

      await expect(
        accountsService.findOne(account1.id, testCompany.id),
      ).rejects.toThrow();
    });

    it('devrait refuser de supprimer le dernier compte par défaut', async () => {
      // Créer un seul compte (sera par défaut)
      const account = await accountsService.create(
        {
          name: 'Compte Test',
          description: 'Compte de test',
        },
        testCompany.id,
      );

      // Essayer de supprimer le dernier compte par défaut
      await expect(
        accountsService.remove(account.id, testCompany.id),
      ).rejects.toThrow('Cannot delete the last default account');
    });
  });
});
