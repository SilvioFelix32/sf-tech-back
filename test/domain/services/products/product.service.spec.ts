import { Test, TestingModule } from '@nestjs/testing';
import { ProductService } from '../../../../src/domain/services/products/product.service';
import {
  NotFoundException,
  InternalServerErrorException,
  BadRequestException,
} from '@nestjs/common';
import { Product, ProductCategory, StockLevel } from '@prisma/client';
import { TestData } from '../../../helpers/test-data';
import { CreateProductDto } from '../../../../src/application/dtos/products/create-product.dto';
import { UpdateProductDto } from '../../../../src/application/dtos/products/update-product.dto';
import { IProductResponse } from '../../../../src/domain/contracts/products/product-response.contract';
import { ErrorHandler } from '../../../../src/shared/errors/error-handler';
import { CacheService } from '../../../../src/domain/services/cache/cache.service';
import { Logger } from '../../../../src/shared/logger/logger.service';
import { PRODUCT_REPOSITORY } from '../../../../src/types/domain/interfaces/products/product-repository.interface';

const mockProductRepository = {
  create: jest.fn(),
  findMany: jest.fn(),
  searchByTitle: jest.fn(),
  findUnique: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  count: jest.fn(),
  categoryExists: jest.fn(),
};

const mockCacheService = {
  getCache: jest.fn(),
  setCache: jest.fn(),
  invalidateCache: jest.fn(),
};

const dbData = {
  data: [
    {
      category_id: TestData.uuid(),
      product_id: TestData.uuid(),
      title: 'Test Product',
    },
  ] as unknown as Product[],
};

const dbDataResponse = {
  data: [
    {
      category_id: TestData.uuid(),
      product_id: TestData.uuid(),
      title: 'Test Product',
    },
  ],
  meta: {
    currentPage: 1,
    lastPage: 1,
    next: null,
    perPage: 10,
    prev: null,
    total: 1,
  },
  message: 'Products retrieved from database',
} as IProductResponse;

const cachedDataResponse = {
  ...dbDataResponse,
  message: 'Products retrieved from cache',
} as IProductResponse;

const mockErrorHandler = {
  handle: jest.fn(),
};

const mockLogger = {
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
  log: jest.fn(),
};

describe('ProductService', () => {
  let service: ProductService;
  let productRepository: typeof mockProductRepository;
  let cacheService: CacheService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductService,
        { provide: PRODUCT_REPOSITORY, useValue: mockProductRepository },
        { provide: CacheService, useValue: mockCacheService },
        { provide: ErrorHandler, useValue: mockErrorHandler },
        { provide: Logger, useValue: mockLogger },
      ],
    }).compile();

    service = module.get<ProductService>(ProductService);
    productRepository = module.get(PRODUCT_REPOSITORY);
    cacheService = module.get<CacheService>(CacheService);
    jest.clearAllMocks();
  });

  it('Should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const createProductDto = {
      category_id: TestData.uuid(),
      title: 'Test Product',
    } as CreateProductDto;

    const result = {
      product_id: TestData.uuid(),
      ...createProductDto,
    } as Product;

    it('Should create a product', async () => {
      jest.spyOn(productRepository, 'categoryExists').mockResolvedValue(true);
      jest.spyOn(productRepository, 'create').mockResolvedValue(result);
      jest
        .spyOn(cacheService, 'invalidateCache')
        .mockResolvedValue(undefined);

      expect(
        await service.create(
          createProductDto.category_id as string,
          createProductDto,
        ),
      ).toEqual(`Product ${result.product_id} created successfully`);
      expect(cacheService.invalidateCache).toHaveBeenCalledWith('product');
    });

    it('Should throw an error if product creation fails', async () => {
      jest.spyOn(productRepository, 'categoryExists').mockResolvedValue(true);
      jest.spyOn(productRepository, 'create').mockRejectedValue(new Error());

      mockErrorHandler.handle.mockImplementation((error) => {
        return error instanceof Error ? error : new Error(String(error));
      });

      await expect(
        service.create(
          createProductDto.category_id as string,
          createProductDto,
        ),
      ).rejects.toThrow();
    });

    it('Should calculate stock_level from stock on create (OutOfStock, Low, Medium, High)', async () => {
      const category_id = TestData.uuid();
      jest.spyOn(productRepository, 'categoryExists').mockResolvedValue(true);

      const createCalls: { stock: number; stock_level: StockLevel }[] = [];
      jest.spyOn(productRepository, 'create').mockImplementation((args: any) => {
        createCalls.push({
          stock: args.stock,
          stock_level: args.stock_level,
        });
        return Promise.resolve({ product_id: TestData.uuid(), ...args } as Product);
      });
      jest.spyOn(cacheService, 'invalidateCache').mockResolvedValue(undefined);

      await service.create(category_id, {
        category_id,
        title: 'Product',
        price: 100,
        stock: 0,
      } as CreateProductDto);
      expect(createCalls[0]?.stock_level).toBe(StockLevel.OutOfStock);

      await service.create(category_id, {
        category_id,
        title: 'Product',
        price: 100,
        stock: 5,
      } as CreateProductDto);
      expect(createCalls[1]?.stock_level).toBe(StockLevel.Low);

      await service.create(category_id, {
        category_id,
        title: 'Product',
        price: 100,
        stock: 30,
      } as CreateProductDto);
      expect(createCalls[2]?.stock_level).toBe(StockLevel.Medium);

      await service.create(category_id, {
        category_id,
        title: 'Product',
        price: 100,
        stock: 100,
      } as CreateProductDto);
      expect(createCalls[3]?.stock_level).toBe(StockLevel.High);
    });

    it('Should throw an NotFoundException if product there is no category_id', async () => {
      jest.spyOn(productRepository, 'categoryExists').mockResolvedValue(false);
      mockErrorHandler.handle.mockImplementation((error) => {
        return new NotFoundException(error);
      });

      await expect(
        service.create(createProductDto.category_id, createProductDto),
      ).rejects.toThrow(NotFoundException);
      expect(productRepository.categoryExists).toHaveBeenCalledTimes(1);
    });

    it('Should throw BadRequestException if category_id header is missing', async () => {
      await expect(service.create(undefined, createProductDto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('findAll', () => {
    it('Should return products from cache if available and synchronized', async () => {
      const cachedDataWithTimestamp = {
        ...cachedDataResponse,
        timestamp: Math.floor(Date.now() / 1000),
      };
      jest
        .spyOn(cacheService, 'getCache')
        .mockResolvedValue(cachedDataWithTimestamp);
      jest.spyOn(productRepository, 'count').mockResolvedValue(1);

      const result = await service.findAll({ page: 1, limit: 10 });

      expect(result.message).toBe('Products retrieved from cache');
      expect(cacheService.getCache).toHaveBeenCalledWith('product');
      expect(productRepository.count).toHaveBeenCalled();
    });

    it('Should return products from database if cache is out of sync', async () => {
      const cachedDataWithTimestamp = {
        ...cachedDataResponse,
        timestamp: Math.floor(Date.now() / 1000),
      };
      jest
        .spyOn(cacheService, 'getCache')
        .mockResolvedValue(cachedDataWithTimestamp);
      jest.spyOn(productRepository, 'count').mockResolvedValue(5);
      jest
        .spyOn(productRepository, 'findMany')
        .mockResolvedValue(dbDataResponse.data as Product[]);
      jest.spyOn(cacheService, 'setCache').mockResolvedValue('Created');

      const result = await service.findAll({ page: 1, limit: 10 });

      expect(result.message).toBe(
        'Products retrieved from database (cache refreshed)',
      );
      expect(productRepository.count).toHaveBeenCalled();
      expect(productRepository.findMany).toHaveBeenCalled();
    });

    it('Should return products from database if cache is not available', async () => {
      jest.spyOn(cacheService, 'getCache').mockResolvedValue(null);
      jest
        .spyOn(productRepository, 'findMany')
        .mockResolvedValue(dbDataResponse.data as Product[]);
      jest.spyOn(cacheService, 'setCache').mockResolvedValue('Created');

      const result = await service.findAll({ page: 1, limit: 10 });

      expect(result).toEqual(dbDataResponse);
      expect(cacheService.getCache).toHaveBeenCalledWith('product');
    });

    it('Should throw an internal server error if database query fails', async () => {
      jest.spyOn(cacheService, 'getCache').mockResolvedValue(null);
      mockErrorHandler.handle.mockImplementation((error) => {
        return new InternalServerErrorException(error);
      });
      jest.spyOn(productRepository, 'findMany').mockRejectedValue(
        new InternalServerErrorException('Error retrieving products'),
      );

      await expect(service.findAll({ page: 1, limit: 10 })).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  describe('search', () => {
    it('Should search products by title', async () => {
      const result = [{ product_id: '1', title: 'Test Product' }] as Product[];

      jest.spyOn(productRepository, 'searchByTitle').mockResolvedValue(result);

      expect(await service.search('Test')).toEqual(result);
    });

    it('Should throw an error if search fails', async () => {
      mockErrorHandler.handle.mockImplementation((error) => {
        return new NotFoundException(error);
      });
      jest
        .spyOn(productRepository, 'searchByTitle')
        .mockRejectedValue(new NotFoundException('No products found'));

      await expect(service.search('Test')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findOne', () => {
    it('Should find a product by id', async () => {
      const result = { product_id: '1', title: 'Test Product' } as Product;

      jest.spyOn(productRepository, 'findUnique').mockResolvedValue(result);

      expect(await service.findOne('1')).toEqual(result);
    });

    it('Should throw an error if product is not found', async () => {
      mockErrorHandler.handle.mockImplementation((error) => {
        return new NotFoundException(error);
      });
      jest.spyOn(productRepository, 'findUnique').mockResolvedValue(null);

      await expect(service.findOne('1')).rejects.toThrow(NotFoundException);
    });

    it('Should throw an InternalServerErrorException', async () => {
      mockErrorHandler.handle.mockImplementation((error) => {
        return new InternalServerErrorException(error);
      });
      jest.spyOn(productRepository, 'findUnique').mockRejectedValue(
        new InternalServerErrorException('Error finding product'),
      );

      await expect(service.findOne('1')).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  describe('update', () => {
    it('Should update a product', async () => {
      const updateProductDto: UpdateProductDto = { title: 'Updated Product' };
      const result = { product_id: '1', ...updateProductDto } as Product;

      jest.spyOn(productRepository, 'findUnique').mockResolvedValue(result);
      jest.spyOn(productRepository, 'update').mockResolvedValue(result);

      expect(await service.update('1', updateProductDto)).toEqual(
        `Product ${result.product_id} updated successfully`,
      );
    });

    it('Should update a product and invalidate cache', async () => {
      const updateProductDto: UpdateProductDto = { title: 'Updated Product' };
      const result = { product_id: '1', ...updateProductDto } as Product;

      jest.spyOn(productRepository, 'findUnique').mockResolvedValue(result);
      jest.spyOn(productRepository, 'update').mockResolvedValue(result);
      jest
        .spyOn(cacheService, 'invalidateCache')
        .mockResolvedValue(undefined);

      await service.update('1', updateProductDto);

      expect(cacheService.invalidateCache).toHaveBeenCalledWith('product');
    });

    it('Should handle empty data correctly in fetchAndCacheProducts', async () => {
      jest.spyOn(productRepository, 'findMany').mockResolvedValue([]);

      const setCacheSpy = jest
        .spyOn(cacheService, 'setCache')
        .mockResolvedValue('Created');

      const result = await (service as any).fetchAndCacheProducts(
        1,
        10,
        'product',
        86400,
      );

      expect(result.data).toEqual([]);
      expect(result.meta.total).toBe(0);
      expect(result.meta.lastPage).toBe(0);
      expect(result.meta.currentPage).toBe(1);
      expect(result.meta.prev).toBeNull();
      expect(result.meta.next).toBeNull();

      expect(setCacheSpy).toHaveBeenCalledWith(
        'product',
        expect.objectContaining({
          data: [],
          meta: {
            total: 0,
            lastPage: 0,
            currentPage: 1,
            perPage: 10,
            prev: null,
            next: null,
          },
        }),
        86400,
      );
    });

    it('Should handle null data correctly inside fetchAndCacheProducts', async () => {
      jest.spyOn(productRepository, 'findMany').mockResolvedValue(null as any);

      const result = await (service as any).fetchAndCacheProducts(
        1,
        10,
        'product',
        86400,
      );

      expect(result.data).toEqual([]);
      expect(result.meta.total).toBe(0);
    });

    it('Should use default perPage value if limit is not provided inside paginateData', async () => {
      jest.spyOn(productRepository, 'findMany').mockResolvedValue([]);

      const result = await (service as any).fetchAndCacheProducts(
        1,
        undefined as any,
        'product',
        86400,
      );

      expect(result.meta.perPage).toBe(20);
    });

    it('Should set prevPage to page - 1 when page > 1', async () => {
      const products = Array.from({ length: 50 }, (_, i) => ({
        product_id: `${i + 1}`,
        title: `Product ${i + 1}`,
      })) as Product[];

      jest.spyOn(productRepository, 'findMany').mockResolvedValue(products);

      const result = await (service as any).fetchAndCacheProducts(
        2,
        10,
        'product',
        86400,
      );

      expect(result.meta.prev).toBe(1); // page = 2, prevPage = 1
    });

    it('Should set prevPage to null when page <= 1', async () => {
      const products = Array.from({ length: 50 }, (_, i) => ({
        product_id: `${i + 1}`,
        title: `Product ${i + 1}`,
      })) as Product[];

      jest.spyOn(productRepository, 'findMany').mockResolvedValue(products);

      const result = await (service as any).fetchAndCacheProducts(
        1,
        10,
        'product',
        86400,
      );

      expect(result.meta.prev).toBeNull(); // page = 1, prevPage = null
    });

    it('Should set nextPage to page + 1 when page < totalPages', async () => {
      const products = Array.from({ length: 50 }, (_, i) => ({
        product_id: `${i + 1}`,
        title: `Product ${i + 1}`,
      })) as Product[];

      jest.spyOn(productRepository, 'findMany').mockResolvedValue(products);

      const result = await (service as any).fetchAndCacheProducts(
        2,
        10,
        'product',
        86400,
      );

      expect(result.meta.next).toBe(3); // page = 2, nextPage = 3
    });

    it('Should throw an error if product update fails', async () => {
      const updateProductDto: UpdateProductDto = { title: 'Updated Product' };
      mockErrorHandler.handle.mockImplementation((error) => {
        return new InternalServerErrorException(error);
      });
      jest.spyOn(productRepository, 'update').mockRejectedValue(
        new InternalServerErrorException('Error updating product'),
      );

      await expect(service.update('1', updateProductDto)).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  describe('remove', () => {
    it('Should delete a product and invalidate cache', async () => {
      const result = { product_id: '1', title: 'Test Product' } as Product;
      jest.spyOn(productRepository, 'findUnique').mockResolvedValue(result);
      jest.spyOn(productRepository, 'delete').mockResolvedValue(result);
      jest
        .spyOn(cacheService, 'invalidateCache')
        .mockResolvedValue(undefined);

      expect(await service.remove('1')).toEqual(
        `Product ${result.product_id} deleted successfully`,
      );
      expect(cacheService.invalidateCache).toHaveBeenCalledWith('product');
    });

    it('Should throw an error if product deletion fails', async () => {
      mockErrorHandler.handle.mockImplementation((error) => {
        return new InternalServerErrorException(error);
      });
      jest.spyOn(productRepository, 'delete').mockRejectedValue(
        new InternalServerErrorException('Error deleting product'),
      );

      await expect(service.remove('1')).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });
});
