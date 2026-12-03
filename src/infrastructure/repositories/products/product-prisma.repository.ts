import { Injectable } from '@nestjs/common';
import { Prisma } from '../../database/prisma.js';
import { Product } from '../../../domain/entities/products/product.entity';
import { DatabaseService } from '../../../domain/services/database/database.service';
import { IProductRepository } from '../../../types/domain/interfaces/products/product-repository.interface';

@Injectable()
export class ProductPrismaRepository implements IProductRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async create(data: Prisma.ProductCreateInput): Promise<Product> {
    return (await this.databaseService.product.create({ data })) as Product;
  }

  async findMany(): Promise<Product[]> {
    return (await this.databaseService.product.findMany()) as Product[];
  }

  async searchByTitle(query: string): Promise<Product[]> {
    return (await this.databaseService.product.findMany({
      where: {
        title: {
          contains: query,
          mode: 'insensitive',
        },
      },
    })) as Product[];
  }

  async findUnique(product_id: string): Promise<Product | null> {
    return (await this.databaseService.product.findUnique({
      where: { product_id },
    })) as Product | null;
  }

  async update(
    product_id: string,
    data: Prisma.ProductUpdateInput,
  ): Promise<Product> {
    return (await this.databaseService.product.update({
      where: { product_id },
      data,
    })) as Product;
  }

  async delete(product_id: string): Promise<Product> {
    return (await this.databaseService.product.delete({
      where: { product_id },
    })) as Product;
  }

  async count(): Promise<number> {
    return this.databaseService.product.count();
  }

  async categoryExists(category_id: string): Promise<boolean> {
    const category = await this.databaseService.productCategory.findUnique({
      where: { category_id },
    });
    return Boolean(category);
  }
}
