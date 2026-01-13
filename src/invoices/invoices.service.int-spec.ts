import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module';
import { InvoicesService } from './invoices.service';
import { InvoiceStatus } from '../entities/invoice.entity';
import { AccountsService } from '../accounts/accounts.service';
import { ClientsService } from '../clients/clients.service';
import { CompaniesService } from '../companies/companies.service';
import { UsersService } from '../users/users.service';
import { Account } from '../entities/account.entity';
import { Client } from '../entities/client.entity';
import { Company, CompanyStatus } from '../entities/company.entity';
import { User, UserRole } from '../entities/user.entity';
import { FacturXService } from '../factur-x/factur-x.service';

describe('InvoicesService (Integration)', () => {
  let invoicesService: InvoicesService;
  let accountsService: AccountsService;
  let clientsService: ClientsService;
  let companiesService: CompaniesService;
  let usersService: UsersService;
  let dataSource: DataSource;
  let app: TestingModule;
  let testCompany: Company;
  let testUser: User;
  let testAccount: Account;
  let testClient: Client;

  beforeAll(async () => {
    // Mock FacturXService pour éviter les problèmes avec Puppeteer dans CI
    const mockFacturXService = {
      generateFacturXPDF: jest.fn().mockResolvedValue('/path/to/mock.pdf'),
    };

    app = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(FacturXService)
      .useValue(mockFacturXService)
      .compile();

    invoicesService = app.get<InvoicesService>(InvoicesService);
    accountsService = app.get<AccountsService>(AccountsService);
    clientsService = app.get<ClientsService>(ClientsService);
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

    // Créer un Account de test
    testAccount = await accountsService.create(
      {
        name: 'Compte Test',
        description: 'Compte de test pour les factures',
        isDefault: true,
      },
      testCompany.id,
    );

    // Créer un Client de test
    testClient = await clientsService.create(
      {
        name: 'Client Test',
        email: 'client@example.com',
        address: '456 Client Street',
        postalCode: '75002',
        city: 'Paris',
        country: 'France',
        siret: '11111111111111',
        accountId: testAccount.id,
        paymentDelay: 30,
      },
      testCompany.id,
    );
  });

  afterAll(async () => {
    await app.close();
  });

  describe('create', () => {
    it('devrait créer une facture brouillon avec des lignes et calculer les totaux', async () => {
      const createInvoiceDto = {
        issueDate: '2026-01-15',
        accountId: testAccount.id,
        clientId: testClient.id,
        lines: [
          {
            label: 'Article 1',
            description: 'Description article 1',
            quantity: 2,
            unit: 'heure',
            unitPriceHT: 50,
            vatRate: 20,
          },
          {
            label: 'Article 2',
            description: 'Description article 2',
            quantity: 1,
            unit: 'unité',
            unitPriceHT: 10,
            vatRate: 10,
          },
        ],
      };

      const invoice = await invoicesService.create(
        createInvoiceDto,
        testCompany.id,
        testUser.id,
      );

      expect(invoice).toBeDefined();
      expect(invoice.status).toEqual(InvoiceStatus.DRAFT);
      expect(invoice.accountId).toBe(testAccount.id);
      expect(invoice.clientId).toBe(testClient.id);
      expect(invoice.companyId).toBe(testCompany.id);
      expect(invoice.createdById).toBe(testUser.id);
      expect(invoice.lines).toHaveLength(2);

      // Calculs attendus:
      // Article 1: 2 * 50 = 100 HT, TVA = 100 * 0.20 = 20, TTC = 120
      // Article 2: 1 * 10 = 10 HT, TVA = 10 * 0.10 = 1, TTC = 11
      // Total HT = 110, Total TVA = 21, Total TTC = 131
      expect(Number(invoice.totalHT)).toBe(110);
      expect(Number(invoice.totalTVA)).toBe(21);
      expect(Number(invoice.totalTTC)).toBe(131);
    });

    it('devrait refuser de créer une facture avec un Account inexistant', async () => {
      const createInvoiceDto = {
        issueDate: '2026-01-15',
        accountId: '00000000-0000-0000-0000-000000000000',
        clientId: testClient.id,
        lines: [
          {
            label: 'Article',
            quantity: 1,
            unit: 'unité',
            unitPriceHT: 100,
            vatRate: 20,
          },
        ],
      };

      await expect(
        invoicesService.create(createInvoiceDto, testCompany.id, testUser.id),
      ).rejects.toThrow('Account with ID');
    });

    it('devrait refuser de créer une facture avec un Client inexistant', async () => {
      const createInvoiceDto = {
        issueDate: '2026-01-15',
        accountId: testAccount.id,
        clientId: '00000000-0000-0000-0000-000000000000',
        lines: [
          {
            label: 'Article',
            quantity: 1,
            unit: 'unité',
            unitPriceHT: 100,
            vatRate: 20,
          },
        ],
      };

      await expect(
        invoicesService.create(createInvoiceDto, testCompany.id, testUser.id),
      ).rejects.toThrow('Client with ID');
    });
  });

  describe('publish', () => {
    it('devrait publier une facture et générer un numéro', async () => {
      // Créer une facture
      const createInvoiceDto = {
        issueDate: '2026-01-15',
        accountId: testAccount.id,
        clientId: testClient.id,
        lines: [
          {
            label: 'Article 1',
            quantity: 2,
            unit: 'heure',
            unitPriceHT: 50,
            vatRate: 20,
          },
        ],
      };

      let invoice = await invoicesService.create(
        createInvoiceDto,
        testCompany.id,
        testUser.id,
      );

      // Workflow complet : DRAFT → VALIDATED → LOCKED → PUBLISHED
      invoice = await invoicesService.finalize(invoice.id, testCompany.id, testUser.id);
      invoice = await invoicesService.lock(invoice.id, testCompany.id, testUser.id);
      invoice = await invoicesService.publish(invoice.id, testCompany.id, testUser.id);

      expect(invoice.status).toEqual(InvoiceStatus.PUBLISHED);
      expect(invoice.number).toBeDefined();
      expect(invoice.number).toMatch(/^FAC-\d{4}-\d{3}$/);
      expect(invoice.publishedAt).toBeDefined();
    });

    it('devrait refuser de publier une facture déjà publiée', async () => {
      // Créer et publier une facture
      const createInvoiceDto = {
        issueDate: '2026-01-15',
        accountId: testAccount.id,
        clientId: testClient.id,
        lines: [
          {
            label: 'Article',
            quantity: 1,
            unit: 'unité',
            unitPriceHT: 100,
            vatRate: 20,
          },
        ],
      };

      let invoice = await invoicesService.create(
        createInvoiceDto,
        testCompany.id,
        testUser.id,
      );

      // Workflow complet : DRAFT → VALIDATED → LOCKED → PUBLISHED
      invoice = await invoicesService.finalize(invoice.id, testCompany.id, testUser.id);
      invoice = await invoicesService.lock(invoice.id, testCompany.id, testUser.id);
      invoice = await invoicesService.publish(invoice.id, testCompany.id, testUser.id);

      // Essayer de publier à nouveau
      await expect(
        invoicesService.publish(invoice.id, testCompany.id, testUser.id),
      ).rejects.toThrow();
    });
  });

  describe('findAll', () => {
    it('devrait retourner toutes les factures de la company', async () => {
      // Créer plusieurs factures
      const createInvoiceDto = {
        issueDate: '2026-01-15',
        accountId: testAccount.id,
        clientId: testClient.id,
        lines: [
          {
            label: 'Article',
            quantity: 1,
            unit: 'unité',
            unitPriceHT: 100,
            vatRate: 20,
          },
        ],
      };

      await invoicesService.create(createInvoiceDto, testCompany.id, testUser.id);
      await invoicesService.create(createInvoiceDto, testCompany.id, testUser.id);

      const invoices = await invoicesService.findAll(testCompany.id, {});

      expect(invoices).toHaveLength(2);
    });
  });

  describe('update', () => {
    it('devrait mettre à jour une facture brouillon', async () => {
      // Créer une facture
      const createInvoiceDto = {
        issueDate: '2026-01-15',
        accountId: testAccount.id,
        clientId: testClient.id,
        lines: [
          {
            label: 'Article',
            quantity: 1,
            unit: 'unité',
            unitPriceHT: 100,
            vatRate: 20,
          },
        ],
      };

      let invoice = await invoicesService.create(
        createInvoiceDto,
        testCompany.id,
        testUser.id,
      );

      // Mettre à jour la facture
      invoice = await invoicesService.update(
        invoice.id,
        { notes: 'Notes mises à jour' },
        testCompany.id,
      );

      expect(invoice.notes).toBe('Notes mises à jour');
    });

    it('devrait refuser de mettre à jour une facture publiée', async () => {
      // Créer et publier une facture
      const createInvoiceDto = {
        issueDate: '2026-01-15',
        accountId: testAccount.id,
        clientId: testClient.id,
        lines: [
          {
            label: 'Article',
            quantity: 1,
            unit: 'unité',
            unitPriceHT: 100,
            vatRate: 20,
          },
        ],
      };

      let invoice = await invoicesService.create(
        createInvoiceDto,
        testCompany.id,
        testUser.id,
      );

      // Workflow complet : DRAFT → VALIDATED → LOCKED → PUBLISHED
      invoice = await invoicesService.finalize(invoice.id, testCompany.id, testUser.id);
      invoice = await invoicesService.lock(invoice.id, testCompany.id, testUser.id);
      invoice = await invoicesService.publish(invoice.id, testCompany.id, testUser.id);

      // Essayer de mettre à jour
      await expect(
        invoicesService.update(invoice.id, { notes: 'Test' }, testCompany.id),
      ).rejects.toThrow();
    });
  });
});
