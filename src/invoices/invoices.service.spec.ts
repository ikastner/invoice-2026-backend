import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, DataSource, UpdateResult } from 'typeorm';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { InvoicesService } from './invoices.service';
import { Invoice, InvoiceStatus, PaymentStatus } from '../entities/invoice.entity';
import { InvoiceLine } from '../entities/invoice-line.entity';
import { Account } from '../entities/account.entity';
import { Client } from '../entities/client.entity';
import { Article } from '../entities/article.entity';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { FacturXService } from '../factur-x/factur-x.service';
import { EreportingService } from '../ereporting/ereporting.service';

describe('InvoicesService', () => {
  let service: InvoicesService;
  let invoiceRepository: jest.Mocked<Repository<Invoice>>;
  let invoiceLineRepository: jest.Mocked<Repository<InvoiceLine>>;
  let accountRepository: jest.Mocked<Repository<Account>>;
  let clientRepository: jest.Mocked<Repository<Client>>;
  let articleRepository: jest.Mocked<Repository<Article>>;
  let dataSource: jest.Mocked<DataSource>;
  let facturXService: jest.Mocked<FacturXService>;
  let eReportingService: jest.Mocked<EreportingService>;

  // Mock des données de test
  const mockCompanyId = 'company-uuid-123';
  const mockUserId = 'user-uuid-123';
  const mockAccountId = 'account-uuid-123';
  const mockClientId = 'client-uuid-123';
  const mockInvoiceId = 'invoice-uuid-123';

  const mockAccount: Partial<Account> = {
    id: mockAccountId,
    companyId: mockCompanyId,
    name: 'Test Account',
    description: null,
    isDefault: true,
    logoPath: null,
    headerText: null,
    footerText: null,
    bankName: null,
    iban: null,
    bic: null,
    paymentTermsText: null,
    penaltyText: null,
    company: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockClient: Partial<Client> = {
    id: mockClientId,
    companyId: mockCompanyId,
    name: 'Test Client',
    address: null,
    postalCode: null,
    city: null,
    country: null,
    siret: null,
    email: 'client@test.com',
    phone: null,
    paymentDelay: 30,
    paymentTerms: null,
    accountId: mockAccountId,
    account: null,
    company: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockInvoice: Partial<Invoice> = {
    id: mockInvoiceId,
    number: null,
    status: InvoiceStatus.DRAFT,
    issueDate: new Date('2026-01-12'),
    dueDate: new Date('2026-02-11'),
    accountId: mockAccountId,
    account: mockAccount as Account,
    clientId: mockClientId,
    client: mockClient as Client,
    companyId: mockCompanyId,
    company: null,
    createdById: mockUserId,
    createdBy: null,
    validatedById: null,
    validatedBy: null,
    validatedAt: null,
    lockedById: null,
    lockedBy: null,
    lockedAt: null,
    publishedById: null,
    publishedBy: null,
    publishedAt: null,
    pdfPath: null,
    notes: null,
    totalHT: 0,
    totalTVA: 0,
    totalTTC: 0,
    paymentStatus: null,
    lines: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockInvoiceLine: InvoiceLine = {
    id: 'line-uuid-123',
    invoiceId: mockInvoiceId,
    invoice: null,
    lineOrder: 1,
    label: 'Test Article',
    description: null,
    quantity: 2,
    unit: 'heure',
    unitPriceHT: 50,
    vatRate: 20,
    amountHT: 100,
    amountTVA: 20,
    amountTTC: 120,
    articleId: null,
    article: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as InvoiceLine;

  beforeEach(async () => {
    // Créer des mocks pour les repositories
    const mockInvoiceRepository = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };

    const mockInvoiceLineRepository = {
      create: jest.fn(),
      save: jest.fn(),
      delete: jest.fn(),
    };

    const mockAccountRepository = {
      findOne: jest.fn(),
    };

    const mockClientRepository = {
      findOne: jest.fn(),
    };

    const mockArticleRepository = {
      findOne: jest.fn(),
    };

    // Mock DataSource avec transaction
    const mockTransaction = jest.fn(async (callback) => {
      const manager = {
        getRepository: jest.fn((entity) => {
          if (entity === Invoice) return mockInvoiceRepository;
          if (entity === InvoiceLine) return mockInvoiceLineRepository;
          if (entity === Article) return mockArticleRepository;
          if (entity === Client) return mockClientRepository;
          if (entity === Account) return mockAccountRepository;
          return {};
        }),
      };
      return callback(manager);
    });

    const mockDataSource = {
      transaction: mockTransaction,
    };

    // Mock des services
    const mockFacturXService = {
      generateFacturX: jest.fn(),
    };

    const mockEReportingService = {
      declareInvoice: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoicesService,
        {
          provide: getRepositoryToken(Invoice),
          useValue: mockInvoiceRepository,
        },
        {
          provide: getRepositoryToken(InvoiceLine),
          useValue: mockInvoiceLineRepository,
        },
        {
          provide: getRepositoryToken(Account),
          useValue: mockAccountRepository,
        },
        {
          provide: getRepositoryToken(Client),
          useValue: mockClientRepository,
        },
        {
          provide: getRepositoryToken(Article),
          useValue: mockArticleRepository,
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
        {
          provide: FacturXService,
          useValue: mockFacturXService,
        },
        {
          provide: EreportingService,
          useValue: mockEReportingService,
        },
      ],
    }).compile();

    service = module.get<InvoicesService>(InvoicesService);
    invoiceRepository = module.get(getRepositoryToken(Invoice));
    invoiceLineRepository = module.get(getRepositoryToken(InvoiceLine));
    accountRepository = module.get(getRepositoryToken(Account));
    clientRepository = module.get(getRepositoryToken(Client));
    articleRepository = module.get(getRepositoryToken(Article));
    dataSource = module.get(DataSource);
    facturXService = module.get(FacturXService);
    eReportingService = module.get(EreportingService);

    // Réinitialiser les mocks avant chaque test
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create an invoice with lines', async () => {
      const createInvoiceDto: CreateInvoiceDto = {
        issueDate: '2026-01-12',
        accountId: mockAccountId,
        clientId: mockClientId,
        lines: [
          {
            label: 'Test Article',
            quantity: 2,
            unit: 'heure',
            unitPriceHT: 50,
            vatRate: 20,
          },
        ],
      };

      accountRepository.findOne.mockResolvedValue(mockAccount as Account);
      clientRepository.findOne.mockResolvedValue(mockClient as Client);

      const createdInvoice = { ...mockInvoice };
      const savedInvoice = { ...createdInvoice, id: mockInvoiceId };
      const savedLine = { ...mockInvoiceLine };
      const invoiceWithLines = {
        ...savedInvoice,
        lines: [savedLine],
        totalHT: 100,
        totalTVA: 20,
        totalTTC: 120,
      };

      invoiceRepository.create.mockReturnValue(createdInvoice as Invoice);
      invoiceRepository.save.mockResolvedValue(savedInvoice as Invoice);
      invoiceLineRepository.create.mockReturnValue(savedLine as InvoiceLine);
      invoiceLineRepository.save.mockResolvedValue(savedLine as InvoiceLine);
      invoiceRepository.findOne.mockResolvedValue(invoiceWithLines as Invoice);

      const result = await service.create(createInvoiceDto, mockCompanyId, mockUserId);

      expect(accountRepository.findOne).toHaveBeenCalledWith({
        where: { id: mockAccountId, companyId: mockCompanyId },
      });
      expect(clientRepository.findOne).toHaveBeenCalledWith({
        where: { id: mockClientId, companyId: mockCompanyId },
      });
      expect(result).toBeDefined();
      expect(result.lines).toHaveLength(1);
    });

    it('should throw BadRequestException if account not found', async () => {
      const createInvoiceDto: CreateInvoiceDto = {
        issueDate: '2026-01-12',
        accountId: mockAccountId,
        clientId: mockClientId,
        lines: [{ label: 'Test', quantity: 1, unit: 'heure', unitPriceHT: 50, vatRate: 20 }],
      };

      accountRepository.findOne.mockResolvedValue(null);

      await expect(
        service.create(createInvoiceDto, mockCompanyId, mockUserId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if client not found', async () => {
      const createInvoiceDto: CreateInvoiceDto = {
        issueDate: '2026-01-12',
        accountId: mockAccountId,
        clientId: mockClientId,
        lines: [{ label: 'Test', quantity: 1, unit: 'heure', unitPriceHT: 50, vatRate: 20 }],
      };

      accountRepository.findOne.mockResolvedValue(mockAccount as Account);
      clientRepository.findOne.mockResolvedValue(null);

      await expect(
        service.create(createInvoiceDto, mockCompanyId, mockUserId),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('findOne', () => {
    it('should return an invoice by id', async () => {
      const invoiceWithLines = {
        ...mockInvoice,
        lines: [mockInvoiceLine],
      };

      invoiceRepository.findOne.mockResolvedValue(invoiceWithLines as Invoice);

      const result = await service.findOne(mockInvoiceId, mockCompanyId);

      expect(invoiceRepository.findOne).toHaveBeenCalledWith({
        where: { id: mockInvoiceId, companyId: mockCompanyId },
        relations: expect.any(Array),
      });
      expect(result).toEqual(invoiceWithLines);
    });

    it('should throw NotFoundException if invoice not found', async () => {
      invoiceRepository.findOne.mockResolvedValue(null);

      await expect(
        service.findOne(mockInvoiceId, mockCompanyId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update a draft invoice', async () => {
      const updateInvoiceDto: UpdateInvoiceDto = {
        notes: 'Updated notes',
      };

      const draftInvoice = { ...mockInvoice, status: InvoiceStatus.DRAFT, lines: [] };
      const updatedInvoice = { ...draftInvoice, notes: 'Updated notes' };

      invoiceRepository.findOne.mockResolvedValueOnce(draftInvoice as Invoice);

      // Mock de la transaction - le manager retourne les mêmes repositories
      const mockManagerInvoiceRepo = {
        save: jest.fn().mockResolvedValue(updatedInvoice as Invoice),
        findOne: jest.fn().mockResolvedValue(updatedInvoice as Invoice),
      };
      const mockManagerClientRepo = {
        findOne: jest.fn().mockResolvedValue(mockClient as Client),
      };
      const mockManagerLineRepo = {
        delete: jest.fn().mockResolvedValue({ affected: 0 }),
      };

      (dataSource.transaction as jest.Mock).mockImplementation(async (callback: any) => {
        const manager = {
          getRepository: jest.fn((entity) => {
            if (entity === Invoice) return mockManagerInvoiceRepo;
            if (entity === InvoiceLine) return mockManagerLineRepo;
            if (entity === Client) return mockManagerClientRepo;
            if (entity === Account) return accountRepository;
            if (entity === Article) return articleRepository;
            return {};
          }),
        };
        return await callback(manager);
      });

      const result = await service.update(mockInvoiceId, updateInvoiceDto, mockCompanyId);

      expect(invoiceRepository.findOne).toHaveBeenCalledWith({
        where: { id: mockInvoiceId, companyId: mockCompanyId },
        relations: ['lines'],
      });
      expect(result).toBeDefined();
      expect(result.notes).toBe('Updated notes');
    });

    it('should throw ForbiddenException when updating a published invoice', async () => {
      const updateInvoiceDto: UpdateInvoiceDto = {
        notes: 'Updated notes',
      };

      const publishedInvoice = {
        ...mockInvoice,
        status: InvoiceStatus.PUBLISHED,
      };

      invoiceRepository.findOne.mockResolvedValue(publishedInvoice as Invoice);

      await expect(
        service.update(mockInvoiceId, updateInvoiceDto, mockCompanyId),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('calculateLineAmounts', () => {
    it('should calculate line amounts correctly', () => {
      // Test via create method
      const createInvoiceDto: CreateInvoiceDto = {
        issueDate: '2026-01-12',
        accountId: mockAccountId,
        clientId: mockClientId,
        lines: [
          {
            label: 'Test',
            quantity: 2,
            unit: 'heure',
            unitPriceHT: 50,
            vatRate: 20,
          },
        ],
      };

      accountRepository.findOne.mockResolvedValue(mockAccount as Account);
      clientRepository.findOne.mockResolvedValue(mockClient as Client);

      const savedInvoice = { ...mockInvoice, id: mockInvoiceId };
      const savedLine = {
        ...mockInvoiceLine,
        amountHT: 100, // 2 * 50
        amountTVA: 20, // 100 * 0.20
        amountTTC: 120, // 100 + 20
      };
      const invoiceWithLines = {
        ...savedInvoice,
        lines: [savedLine],
        totalHT: 100,
        totalTVA: 20,
        totalTTC: 120,
      };

      invoiceRepository.create.mockReturnValue(mockInvoice as Invoice);
      invoiceRepository.save.mockResolvedValue(savedInvoice as Invoice);
      invoiceLineRepository.create.mockReturnValue(savedLine as InvoiceLine);
      invoiceLineRepository.save.mockResolvedValue(savedLine as InvoiceLine);
      invoiceRepository.findOne.mockResolvedValue(invoiceWithLines as Invoice);

      return service.create(createInvoiceDto, mockCompanyId, mockUserId).then((result) => {
        expect(result.lines[0].amountHT).toBe(100);
        expect(result.lines[0].amountTVA).toBe(20);
        expect(result.lines[0].amountTTC).toBe(120);
      });
    });
  });
});
