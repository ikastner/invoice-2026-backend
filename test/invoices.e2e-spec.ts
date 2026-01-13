import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import cookieParser = require('cookie-parser');
import { AppModule } from '../src/app.module';
import { DataSource } from 'typeorm';
import { AccountsService } from '../src/accounts/accounts.service';
import { ClientsService } from '../src/clients/clients.service';
import { CompaniesService } from '../src/companies/companies.service';
import { UsersService } from '../src/users/users.service';
import { Account } from '../src/entities/account.entity';
import { Client } from '../src/entities/client.entity';
import { Company, CompanyStatus } from '../src/entities/company.entity';
import { User, UserRole } from '../src/entities/user.entity';
import { FacturXService } from '../src/factur-x/factur-x.service';

describe('InvoicesController (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let accountsService: AccountsService;
  let clientsService: ClientsService;
  let companiesService: CompaniesService;
  let usersService: UsersService;
  let accessToken: string;
  let testCompany: Company;
  let testUser: User;
  let testAccount: Account;
  let testClient: Client;

  beforeAll(async () => {
    // Mock FacturXService pour éviter les problèmes avec Puppeteer dans CI
    const mockFacturXService = {
      generateFacturXPDF: jest.fn().mockResolvedValue('/path/to/mock.pdf'),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(FacturXService)
      .useValue(mockFacturXService)
      .compile();

    app = moduleFixture.createNestApplication();

    // Configurer cookie-parser (nécessaire pour le middleware CSRF)
    app.use(cookieParser());

    // Configurer la validation comme dans main.ts
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: {
          enableImplicitConversion: true,
        },
      }),
    );

    dataSource = moduleFixture.get<DataSource>(DataSource);
    accountsService = moduleFixture.get<AccountsService>(AccountsService);
    clientsService = moduleFixture.get<ClientsService>(ClientsService);
    companiesService = moduleFixture.get<CompaniesService>(CompaniesService);
    usersService = moduleFixture.get<UsersService>(UsersService);

    await app.init();

    // Nettoyer les tables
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
      name: 'Test Company E2E',
      siret: '12345678901234',
      address: '123 Test Street',
      postalCode: '75001',
      city: 'Paris',
      country: 'France',
      status: CompanyStatus.ACTIVE,
    });
    testCompany = await companyRepo.save(testCompany);

    // Créer un utilisateur de test
    testUser = await usersService.create(
      {
        email: 'test-e2e@example.com',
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
        name: 'Compte Test E2E',
        description: 'Compte de test pour E2E',
        isDefault: true,
      },
      testCompany.id,
    );

    // Créer un Client de test
    testClient = await clientsService.create(
      {
        name: 'Client Test E2E',
        email: 'client-e2e@example.com',
        address: '456 Client Street',
        postalCode: '75002',
        city: 'Paris',
        country: 'France',
        accountId: testAccount.id,
        paymentDelay: 30,
      },
      testCompany.id,
    );

    // Se connecter pour obtenir le token JWT
    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'test-e2e@example.com',
        password: 'TestPassword123!',
      })
      .expect(200);

    accessToken = loginResponse.body.access_token;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /invoices', () => {
    it('devrait créer une facture et retourner 201', async () => {
      const response = await request(app.getHttpServer())
        .post('/invoices')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          issueDate: '2026-01-15',
          accountId: testAccount.id,
          clientId: testClient.id,
          lines: [
            {
              label: 'Article E2E 1',
              description: 'Description article E2E',
              quantity: 2,
              unit: 'heure',
              unitPriceHT: 50,
              vatRate: 20,
            },
          ],
        })
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.status).toBe('draft');
      expect(response.body.lines).toHaveLength(1);
      expect(Number(response.body.totalHT)).toBe(100); // 2 * 50
      expect(Number(response.body.totalTVA)).toBe(20); // 100 * 0.20
      expect(Number(response.body.totalTTC)).toBe(120); // 100 + 20
    });

    it('devrait créer une facture avec plusieurs lignes', async () => {
      const response = await request(app.getHttpServer())
        .post('/invoices')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          issueDate: '2026-01-15',
          accountId: testAccount.id,
          clientId: testClient.id,
          lines: [
            {
              label: 'Article E2E 1',
              quantity: 2,
              unit: 'heure',
              unitPriceHT: 50,
              vatRate: 20,
            },
            {
              label: 'Article E2E 2',
              quantity: 1,
              unit: 'unité',
              unitPriceHT: 30,
              vatRate: 10,
            },
          ],
        })
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.clientId).toBe(testClient.id);
      expect(response.body.lines).toHaveLength(2);
      expect(Number(response.body.totalHT)).toBe(130); // (2 * 50) + (1 * 30)
      expect(Number(response.body.totalTVA)).toBe(23); // (100 * 0.20) + (30 * 0.10)
      expect(Number(response.body.totalTTC)).toBe(153); // 130 + 23
    });

    it('devrait retourner 401 sans token', async () => {
      await request(app.getHttpServer())
        .post('/invoices')
        .send({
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
        })
        .expect(401);
    });

    it('devrait retourner 400 avec des données invalides', async () => {
      await request(app.getHttpServer())
        .post('/invoices')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          // Manque issueDate, accountId, clientId, lines
        })
        .expect(400);
    });
  });

  describe('GET /invoices', () => {
    it('devrait retourner la liste des factures', async () => {
      // Créer quelques factures
      await request(app.getHttpServer())
        .post('/invoices')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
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
        })
        .expect(201);

      const response = await request(app.getHttpServer())
        .get('/invoices')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThanOrEqual(1);
    });

    it('devrait retourner 401 sans token', async () => {
      await request(app.getHttpServer()).get('/invoices').expect(401);
    });
  });

  describe('GET /invoices/:id', () => {
    it('devrait retourner une facture par ID', async () => {
      // Créer une facture
      const createResponse = await request(app.getHttpServer())
        .post('/invoices')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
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
        })
        .expect(201);

      const invoiceId = createResponse.body.id;

      // Récupérer la facture
      const response = await request(app.getHttpServer())
        .get(`/invoices/${invoiceId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      // La réponse contient { invoice: {...} }
      expect(response.body.invoice.id).toBe(invoiceId);
      expect(response.body.invoice).toHaveProperty('account');
      expect(response.body.invoice).toHaveProperty('client');
      expect(response.body.invoice).toHaveProperty('lines');
    });

    it('devrait retourner 404 pour une facture inexistante', async () => {
      await request(app.getHttpServer())
        .get('/invoices/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(404);
    });
  });

  describe('PATCH /invoices/:id', () => {
    it('devrait modifier une facture brouillon', async () => {
      // Créer une facture
      const createResponse = await request(app.getHttpServer())
        .post('/invoices')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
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
        })
        .expect(201);

      const invoiceId = createResponse.body.id;

      // Modifier la facture
      const response = await request(app.getHttpServer())
        .patch(`/invoices/${invoiceId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          notes: 'Notes mises à jour',
        })
        .expect(200);

      expect(response.body.notes).toBe('Notes mises à jour');
    });

    it('devrait refuser de modifier une facture publiée', async () => {
      // Créer une facture
      const createResponse = await request(app.getHttpServer())
        .post('/invoices')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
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
        })
        .expect(201);

      const invoiceId = createResponse.body.id;

      // Finaliser, verrouiller et publier la facture
      await request(app.getHttpServer())
        .patch(`/invoices/${invoiceId}/finalize`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})
        .expect(200);

      await request(app.getHttpServer())
        .patch(`/invoices/${invoiceId}/lock`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})
        .expect(200);

      await request(app.getHttpServer())
        .patch(`/invoices/${invoiceId}/publish`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})
        .expect(200);

      // Essayer de modifier
      await request(app.getHttpServer())
        .patch(`/invoices/${invoiceId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          notes: 'Test',
        })
        .expect(403);
    });
  });

  describe('PATCH /invoices/:id/finalize', () => {
    it('devrait finaliser une facture brouillon', async () => {
      // Créer une facture
      const createResponse = await request(app.getHttpServer())
        .post('/invoices')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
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
        })
        .expect(201);

      const invoiceId = createResponse.body.id;

      // Finaliser la facture
      const response = await request(app.getHttpServer())
        .patch(`/invoices/${invoiceId}/finalize`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})
        .expect(200);

      expect(response.body.status).toBe('validated');
      expect(response.body.validatedAt).toBeDefined();
    });
  });

  describe('PATCH /invoices/:id/lock', () => {
    it('devrait verrouiller une facture validée', async () => {
      // Créer et finaliser une facture
      const createResponse = await request(app.getHttpServer())
        .post('/invoices')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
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
        })
        .expect(201);

      const invoiceId = createResponse.body.id;

      await request(app.getHttpServer())
        .patch(`/invoices/${invoiceId}/finalize`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})
        .expect(200);

      // Verrouiller la facture
      const response = await request(app.getHttpServer())
        .patch(`/invoices/${invoiceId}/lock`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})
        .expect(200);

      expect(response.body.status).toBe('locked');
      expect(response.body.lockedAt).toBeDefined();
    });
  });

  describe('PATCH /invoices/:id/publish', () => {
    it('devrait publier une facture verrouillée et générer un numéro', async () => {
      // Créer une facture complète
      const createResponse = await request(app.getHttpServer())
        .post('/invoices')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          issueDate: '2026-01-15',
          accountId: testAccount.id,
          clientId: testClient.id,
          lines: [
            {
              label: 'Article Publish',
              quantity: 2,
              unit: 'heure',
              unitPriceHT: 100,
              vatRate: 20,
            },
          ],
        })
        .expect(201);

      const invoiceId = createResponse.body.id;

      // Finaliser et verrouiller
      await request(app.getHttpServer())
        .patch(`/invoices/${invoiceId}/finalize`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})
        .expect(200);

      await request(app.getHttpServer())
        .patch(`/invoices/${invoiceId}/lock`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})
        .expect(200);

      // Publier la facture
      const response = await request(app.getHttpServer())
        .patch(`/invoices/${invoiceId}/publish`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})
        .expect(200);

      expect(response.body.status).toBe('published');
      expect(response.body.number).toBeDefined();
      expect(response.body.number).toMatch(/^FAC-\d{4}-\d{3}$/);
      expect(response.body.publishedAt).toBeDefined();
      expect(Number(response.body.totalHT)).toBe(200); // 2 * 100
      expect(Number(response.body.totalTVA)).toBe(40); // 200 * 0.20
      expect(Number(response.body.totalTTC)).toBe(240); // 200 + 40
    });

    it('devrait refuser de publier une facture déjà publiée', async () => {
      // Créer une facture
      const createResponse = await request(app.getHttpServer())
        .post('/invoices')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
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
        })
        .expect(201);

      const invoiceId = createResponse.body.id;

      // Finaliser, verrouiller et publier
      await request(app.getHttpServer())
        .patch(`/invoices/${invoiceId}/finalize`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})
        .expect(200);

      await request(app.getHttpServer())
        .patch(`/invoices/${invoiceId}/lock`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})
        .expect(200);

      await request(app.getHttpServer())
        .patch(`/invoices/${invoiceId}/publish`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})
        .expect(200);

      // Essayer de publier à nouveau (devrait retourner 400 car déjà publiée)
      await request(app.getHttpServer())
        .patch(`/invoices/${invoiceId}/publish`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})
        .expect(403); // Forbidden car la facture est déjà publiée
    });
  });

  describe('DELETE /invoices/:id', () => {
    it('devrait supprimer une facture brouillon', async () => {
      // Créer une facture
      const createResponse = await request(app.getHttpServer())
        .post('/invoices')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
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
        })
        .expect(201);

      const invoiceId = createResponse.body.id;

      // Supprimer la facture
      await request(app.getHttpServer())
        .delete(`/invoices/${invoiceId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      // Vérifier qu'elle n'existe plus
      await request(app.getHttpServer())
        .get(`/invoices/${invoiceId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(404);
    });
  });
});
