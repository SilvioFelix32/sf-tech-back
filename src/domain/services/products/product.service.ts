import {
  BadRequestException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, StockLevel } from '../../../infrastructure/database/prisma.js';
import { PaginatedResult } from 'prisma-pagination';
import { Product } from '../../entities/products/product.entity';
import { IProductResponse } from '../../contracts/products/product-response.contract';
import { CreateProductDto } from '../../../application/dtos/products/create-product.dto';
import { UpdateProductDto } from '../../../application/dtos/products/update-product.dto';
import { ErrorHandler } from '../../../shared/errors/error-handler';
import { IQueryPaginate } from '../../../shared/paginator/i-query-paginate';
import { CacheService } from '../cache/cache.service';
import { Logger } from '../../../shared/logger/logger.service';
import { PRODUCT_REPOSITORY } from '../../../types/domain/interfaces/products/product-repository.interface';
import type { IProductRepository } from '../../../types/domain/interfaces/products/product-repository.interface';

@Injectable()
export class ProductService {
  constructor(
    private readonly errorHandler: ErrorHandler,
    private readonly cacheService: CacheService,
    private readonly logger: Logger,
    @Inject(PRODUCT_REPOSITORY)
    private readonly productRepository: IProductRepository,
  ) {}

  async create(
    category_id: string | undefined,
    dto: CreateProductDto,
  ): Promise<string> {
    try {
      this.validateCategoryHeader(category_id);
      await this.validateCategory(category_id);

      const stock = dto.stock ?? 0;
      const stock_level = this.calculateStockLevel(stock);
      const urlBanner = dto.urlBanner ?? 'https://i.imgur.com/2HFGvvT.png';

      const data: Prisma.ProductCreateInput = {
        ...dto,
        stock,
        stock_level,
        urlBanner,
        product_category: { connect: { category_id } },
      };
      const result = await this.productRepository.create(data);

      await this.updateCache();

      this.logger.info(
        `ProductService.create() - Product ${result.product_id} created successfully`,
        { metadata: { product_id: result.product_id, category_id } },
      );
      return `Product ${result.product_id} created successfully`;
    } catch (error) {
      this.logger.error(`ProductService.create() - Error creating product`, {
        error: error instanceof Error ? error : new Error(String(error)),
      });
      throw this.validateError(error);
    }
  }

  async findAll(query: IQueryPaginate): Promise<IProductResponse> {
    const { page, limit } = query;

    const cacheKey = 'product';
    const cacheExpiryTime = 60 * 60 * 24; //24 HOURS
    const currentTime = Math.floor(Date.now() / 1000);

    try {
      const cachedData = await this.getCache(cacheKey);
      if (!cachedData || currentTime - cachedData.timestamp > cacheExpiryTime) {
        const dbData = await this.fetchAndCacheProducts(
          page,
          limit,
          cacheKey,
          cacheExpiryTime,
        );

        this.logger.info(
          `ProductService.findAll() - Products retrieved from database`,
          { metadata: { page, limit, total: dbData.meta.total } },
        );
        return {
          message: 'Products retrieved from database',
          data: dbData.data,
          meta: dbData.meta,
        };
      }

      const isCacheValid = await this.validateCacheSync(cacheKey, cachedData);
      if (!isCacheValid) {
        this.logger.info(
          `ProductService.findAll() - Cache out of sync, refreshing from database`,
          { metadata: { page, limit } },
        );
        const dbData = await this.fetchAndCacheProducts(
          page,
          limit,
          cacheKey,
          cacheExpiryTime,
        );

        return {
          message: 'Products retrieved from database (cache refreshed)',
          data: dbData.data,
          meta: dbData.meta,
        };
      }

      const paginatedCacheData = this.paginateData(
        cachedData.data,
        page,
        limit,
      );

      this.logger.info(
        `ProductService.findAll() - Products retrieved from cache`,
        { metadata: { page, limit, total: paginatedCacheData.meta.total } },
      );
      return {
        message: 'Products retrieved from cache',
        data: paginatedCacheData.data,
        meta: paginatedCacheData.meta,
      };
    } catch (error) {
      this.logger.error(
        `ProductService.findAll() - Error retrieving products`,
        {
          error: error instanceof Error ? error : new Error(String(error)),
          metadata: { page, limit },
        },
      );
      throw this.validateError(error);
    }
  }

  async search(query: string): Promise<Product[]> {
    try {
      const products = await this.productRepository.searchByTitle(query);
      this.logger.info(
        `ProductService.search() - Found ${products.length} products for query: ${query}`,
        { metadata: { query, count: products.length } },
      );
      return products;
    } catch (error) {
      this.logger.error(`ProductService.search() - Error searching products`, {
        error: error instanceof Error ? error : new Error(String(error)),
        metadata: { query },
      });
      throw this.validateError(error);
    }
  }

  async findOne(product_id: string): Promise<Product> {
    try {
      const product = await this.validateProduct(product_id);
      this.logger.info(
        `ProductService.findOne() - Product ${product_id} retrieved successfully`,
        { metadata: { product_id } },
      );
      return product;
    } catch (error) {
      this.logger.error(
        `ProductService.findOne() - Error retrieving product ${product_id}`,
        {
          error: error instanceof Error ? error : new Error(String(error)),
          metadata: { product_id },
        },
      );
      throw this.validateError(error);
    }
  }

  async update(product_id: string, dto: UpdateProductDto): Promise<string> {
    await this.validateProduct(product_id);

    try {
      const updateData: Prisma.ProductUpdateInput = { ...dto };
      if (dto.stock !== undefined) {
        updateData.stock = dto.stock;
        updateData.stock_level = this.calculateStockLevel(dto.stock);
      }

      const result = await this.productRepository.update(product_id, updateData);
      await this.updateCache();

      this.logger.info(
        `ProductService.update() - Product ${result.product_id} updated successfully`,
        { metadata: { product_id: result.product_id } },
      );
      return `Product ${result.product_id} updated successfully`;
    } catch (error) {
      this.logger.error(
        `ProductService.update() - Error updating product ${product_id}`,
        {
          error: error instanceof Error ? error : new Error(String(error)),
          metadata: { product_id },
        },
      );
      throw this.validateError(error);
    }
  }

  async remove(product_id: string): Promise<string> {
    await this.validateProduct(product_id);

    try {
      const result = await this.productRepository.delete(product_id);
      await this.updateCache();

      this.logger.info(
        `ProductService.remove() - Product ${result.product_id} deleted successfully`,
        { metadata: { product_id: result.product_id } },
      );
      return `Product ${result.product_id} deleted successfully`;
    } catch (error) {
      this.logger.error(
        `ProductService.remove() - Error deleting product ${product_id}`,
        {
          error: error instanceof Error ? error : new Error(String(error)),
          metadata: { product_id },
        },
      );
      throw this.validateError(error);
    }
  }

  private async validateProduct(product_id: string): Promise<Product> {
    const product = await this.productRepository.findUnique(product_id);

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product as Product;
  }

  private async validateCategory(category_id: string): Promise<void> {
    const categoryExists = await this.productRepository.categoryExists(category_id);
    if (!categoryExists) {
      throw new NotFoundException('Category not found');
    }
  }

  private validateCategoryHeader(category_id: string | undefined): asserts category_id is string {
    if (!category_id) {
      throw new BadRequestException(
        'A category_id must be informed to create a new product',
      );
    }
  }

  private async getCache(key: string) {
    const cachedData = await this.cacheService.getCache<
      PaginatedResult<Product> & { timestamp: number }
    >(key);
    this.logger.info(
      `ProductService.getCache() - Retrieved cache for key: ${key}`,
    );
    return cachedData;
  }

  private async setCache(
    key: string,
    data: PaginatedResult<Product> & { timestamp: number },
    ttl: number,
  ) {
    this.logger.info(
      `ProductService.setCache() - Setting cache for key: ${key}`,
      { metadata: { key, dataLength: data.data.length, ttl } },
    );
    await this.cacheService.setCache(key, data, ttl);
  }

  private async fetchAndCacheProducts(
    page: number,
    limit: number,
    cacheKey: string,
    cacheExpiryTime: number,
  ): Promise<PaginatedResult<Product>> {
    try {
      const products = await this.productRepository.findMany();
      const paginatedData: PaginatedResult<Product> = this.paginateData(
        products as Product[],
        page,
        limit,
      );

      const dataToCache = {
        ...paginatedData,
        timestamp: Math.floor(Date.now() / 1000),
      };

      await this.setCache(cacheKey, dataToCache, cacheExpiryTime);

      return paginatedData;
    } catch (error) {
      this.logger.error(
        `ProductService.fetchAndCacheProducts() - Error fetching and caching products`,
        { error: error instanceof Error ? error : new Error(String(error)) },
      );
      throw this.validateError(error);
    }
  }

  private async updateCache(): Promise<void> {
    await this.cacheService.invalidateCache('product');
    this.logger.info(
      `ProductService.updateCache() - Cache invalidated, will be refreshed on next request`,
    );
  }

  private async validateCacheSync(
    cacheKey: string,
    cachedData: PaginatedResult<Product> & { timestamp: number },
  ): Promise<boolean> {
    try {
      const dbCount = await this.productRepository.count();
      const cacheCount = cachedData.meta.total;

      if (dbCount !== cacheCount) {
        this.logger.info(
          `ProductService.validateCacheSync() - Cache mismatch detected`,
          {
            metadata: {
              cacheKey,
              dbCount,
              cacheCount,
              difference: Math.abs(dbCount - cacheCount),
            },
          },
        );
        return false;
      }

      return true;
    } catch (error) {
      this.logger.error(
        `ProductService.validateCacheSync() - Error validating cache sync`,
        {
          error: error instanceof Error ? error : new Error(String(error)),
          metadata: { cacheKey },
        },
      );
      return false;
    }
  }

  private paginateData(
    data: Product[] | undefined,
    page: number,
    limit: number,
  ): PaginatedResult<Product> {
    const safeData = data ?? [];
    const totalItems = safeData.length;
    const totalPages = totalItems ? Math.ceil(totalItems / limit) : 0;
    const offset = (page - 1) * limit;
    const paginatedData = safeData.slice(offset, offset + limit);
    const prevPage = page > 1 ? page - 1 : null;
    const nextPage = page < totalPages ? page + 1 : null;

    return {
      data: paginatedData,
      meta: {
        total: totalItems,
        lastPage: totalPages,
        currentPage: page,
        perPage: limit ?? 20,
        prev: prevPage,
        next: nextPage,
      },
    };
  }

  private calculateStockLevel(stock: number): StockLevel {
    if (stock <= 0) return StockLevel.OutOfStock;
    if (stock <= 10) return StockLevel.Low;
    if (stock <= 50) return StockLevel.Medium;
    return StockLevel.High;
  }

  private validateError(error: unknown): Error {
    if (error instanceof HttpException) {
      return error;
    }

    return this.errorHandler.handle(error);
  }
}
