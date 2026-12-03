import { Injectable } from '@nestjs/common';
import { Prisma } from '../../database/prisma.js';
import { Category } from '../../../domain/entities/categories/category.entity';
import { DatabaseService } from '../../../domain/services/database/database.service';
import { ICategoryRepository } from '../../../types/domain/interfaces/categories/category-repository.interface';

@Injectable()
export class CategoryPrismaRepository implements ICategoryRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async create(data: Prisma.ProductCategoryCreateInput): Promise<Category> {
    return (await this.databaseService.productCategory.create({
      data,
    })) as Category;
  }

  async findMany(): Promise<Category[]> {
    return (await this.databaseService.productCategory.findMany()) as Category[];
  }

  async findUnique(category_id: string): Promise<Category | null> {
    return (await this.databaseService.productCategory.findUnique({
      where: { category_id },
    })) as Category | null;
  }

  async update(
    category_id: string,
    data: Prisma.ProductCategoryUpdateInput,
  ): Promise<Category> {
    return (await this.databaseService.productCategory.update({
      where: { category_id },
      data,
    })) as Category;
  }

  async delete(category_id: string): Promise<Category> {
    return (await this.databaseService.productCategory.delete({
      where: { category_id },
    })) as Category;
  }

  async count(): Promise<number> {
    return this.databaseService.productCategory.count();
  }
}
