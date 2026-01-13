import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, UpdateResult } from 'typeorm';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { AccountsService } from './accounts.service';
import { Account } from '../entities/account.entity';
import { CreateAccountDto } from './dto/create-account.dto';
import { UpdateAccountDto } from './dto/update-account.dto';

describe('AccountsService', () => {
  let service: AccountsService;
  let accountRepository: jest.Mocked<Repository<Account>>;

  const mockCompanyId = 'company-uuid-123';
  const mockAccountId = 'account-uuid-123';

  const mockAccount: Account = {
    id: mockAccountId,
    companyId: mockCompanyId,
    name: 'Test Account',
    description: 'Test Description',
    isDefault: true,
    bankName: null,
    iban: null,
    bic: null,
    headerText: null,
    footerText: null,
    paymentTermsText: null,
    penaltyText: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as Account;

  beforeEach(async () => {
    const mockAccountRepository = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AccountsService,
        {
          provide: getRepositoryToken(Account),
          useValue: mockAccountRepository,
        },
      ],
    }).compile();

    service = module.get<AccountsService>(AccountsService);
    accountRepository = module.get(getRepositoryToken(Account));

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create an account', async () => {
      const createAccountDto: CreateAccountDto = {
        name: 'Test Account',
        description: 'Test Description',
        isDefault: false,
      };

      accountRepository.count.mockResolvedValue(1); // Un compte par défaut existe déjà
      accountRepository.create.mockReturnValue(mockAccount);
      accountRepository.save.mockResolvedValue(mockAccount);

      const result = await service.create(createAccountDto, mockCompanyId);

      expect(accountRepository.create).toHaveBeenCalled();
      expect(accountRepository.save).toHaveBeenCalled();
      expect(result).toEqual(mockAccount);
    });

    it('should set account as default if no default exists', async () => {
      const createAccountDto: CreateAccountDto = {
        name: 'Test Account',
        description: 'Test Description',
        isDefault: false,
      };

      accountRepository.count.mockResolvedValue(0); // Aucun compte par défaut
      accountRepository.create.mockReturnValue({ ...mockAccount, isDefault: true });
      accountRepository.save.mockResolvedValue({ ...mockAccount, isDefault: true });

      const result = await service.create(createAccountDto, mockCompanyId);

      expect(result.isDefault).toBe(true);
    });

    it('should unset other default accounts when creating a new default', async () => {
      const createAccountDto: CreateAccountDto = {
        name: 'Test Account',
        description: 'Test Description',
        isDefault: true,
      };

      accountRepository.update.mockResolvedValue({ affected: 1 } as UpdateResult);
      accountRepository.create.mockReturnValue(mockAccount);
      accountRepository.save.mockResolvedValue(mockAccount);

      await service.create(createAccountDto, mockCompanyId);

      expect(accountRepository.update).toHaveBeenCalledWith(
        { companyId: mockCompanyId, isDefault: true },
        { isDefault: false },
      );
    });
  });

  describe('findAll', () => {
    it('should return all accounts for a company', async () => {
      const accounts = [mockAccount];
      accountRepository.find.mockResolvedValue(accounts);

      const result = await service.findAll(mockCompanyId);

      expect(accountRepository.find).toHaveBeenCalledWith({
        where: { companyId: mockCompanyId },
        order: { isDefault: 'DESC', createdAt: 'ASC' },
      });
      expect(result).toEqual(accounts);
    });
  });

  describe('findOne', () => {
    it('should return an account by id', async () => {
      accountRepository.findOne.mockResolvedValue(mockAccount);

      const result = await service.findOne(mockAccountId, mockCompanyId);

      expect(accountRepository.findOne).toHaveBeenCalledWith({
        where: { id: mockAccountId, companyId: mockCompanyId },
      });
      expect(result).toEqual(mockAccount);
    });

    it('should throw NotFoundException if account not found', async () => {
      accountRepository.findOne.mockResolvedValue(null);

      await expect(
        service.findOne(mockAccountId, mockCompanyId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update an account', async () => {
      const updateAccountDto: UpdateAccountDto = {
        name: 'Updated Account',
      };

      const updatedAccount = { ...mockAccount, name: 'Updated Account' };

      accountRepository.findOne
        .mockResolvedValueOnce(mockAccount)
        .mockResolvedValueOnce(updatedAccount);
      accountRepository.save.mockResolvedValue(updatedAccount);

      const result = await service.update(mockAccountId, updateAccountDto, mockCompanyId);

      expect(accountRepository.findOne).toHaveBeenCalledWith({
        where: { id: mockAccountId, companyId: mockCompanyId },
      });
      expect(accountRepository.save).toHaveBeenCalled();
      expect(result).toEqual(updatedAccount);
    });

    it('should throw NotFoundException if account not found', async () => {
      const updateAccountDto: UpdateAccountDto = {
        name: 'Updated Account',
      };

      accountRepository.findOne.mockResolvedValue(null);

      await expect(
        service.update(mockAccountId, updateAccountDto, mockCompanyId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should delete an account', async () => {
      accountRepository.findOne.mockResolvedValue(mockAccount);
      accountRepository.count.mockResolvedValue(2); // Plus d'un compte par défaut
      accountRepository.remove.mockResolvedValue(mockAccount as any);

      await service.remove(mockAccountId, mockCompanyId);

      expect(accountRepository.findOne).toHaveBeenCalledWith({
        where: { id: mockAccountId, companyId: mockCompanyId },
      });
      expect(accountRepository.remove).toHaveBeenCalledWith(mockAccount);
    });

    it('should throw NotFoundException if account not found', async () => {
      accountRepository.findOne.mockResolvedValue(null);

      await expect(
        service.remove(mockAccountId, mockCompanyId),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
